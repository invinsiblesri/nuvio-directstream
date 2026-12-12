"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, Link2, Play, ShieldCheck, Sparkles, X } from "lucide-react";
import { nuvioLinkFor, nuvioReturnUrl, savedLinkIsZip } from "@/lib/nuvio-links";
import { isPublicSharedToken, PUBLIC_SHARED_MANIFEST_URL } from "@/lib/public-shared";

export type AddonTargetType = "movie" | "series";

export interface AddonConfigureTarget {
  type: AddonTargetType;
  id: string;
  title?: string;
}

interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    diagnostics?: string[];
  };
}

interface AddedLink {
  id: string;
  displayName?: string;
  name?: string;
  originalUrl?: string;
  filename?: string | null;
  mime?: string | null;
  posterUrl?: string | null;
  logoUrl?: string | null;
  backgroundUrl?: string | null;
  releaseInfo?: string | null;
  releaseYear?: number | null;
}

function attemptCloseTab(): void {
  try {
    window.close();
  } catch {
    // Browsers may block closing tabs not opened by JavaScript.
  }
}

function launchNuvio(returnUrl: string): void {
  // Reuse this tab; never create another browser tab. Browser security may
  // still prevent window.close(), so callers provide reopen + manual close.
  window.location.assign(returnUrl);
  attemptCloseTab();
  window.setTimeout(attemptCloseTab, 300);
  window.setTimeout(attemptCloseTab, 1_200);
}

function generatedTitleLogoUrl(linkId: string, name: string): string {
  const query = new URLSearchParams({ name: name.slice(0, 120) });
  return `/title-logo/${encodeURIComponent(linkId)}?${query.toString()}`;
}

function messageFrom(body: ApiErrorBody | null, fallback: string): string {
  if (!body?.error) return fallback;
  const details = body.error.diagnostics?.filter(Boolean).join(" ");
  return [body.error.message ?? fallback, details].filter(Boolean).join(" ");
}

function nuvioManifestUrl(value: string): string {
  if (/^nuvio:\/\//i.test(value)) return value;
  return value.replace(/^https?:\/\//i, "nuvio://");
}

function validateUrl(raw: string): string | null {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(raw);
  } catch {
    return "That does not look like a valid URL.";
  }
  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    return "Only http and https URLs are supported.";
  }
  return null;
}

export function AddonConfigureForm({
  token,
  target,
}: {
  token: string;
  target?: AddonConfigureTarget;
}) {
  const [url, setUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nuvioUrl, setNuvioUrl] = useState<string | null>(null);
  const [addedName, setAddedName] = useState<string | null>(null);
  const [addedPosterUrl, setAddedPosterUrl] = useState<string | null>(null);
  const [addedLogoUrl, setAddedLogoUrl] = useState<string | null>(null);
  const [addedLinkId, setAddedLinkId] = useState<string | null>(null);
  const [addedIsZip, setAddedIsZip] = useState(false);
  const launchLock = useRef(false);

  const title = target?.title || target?.id || null;
  const kind = target?.type === "series" ? "series / episode" : "movie";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (launchLock.current || submitting || nuvioUrl) return;

    setError(null);
    setAddedName(null);
    setAddedPosterUrl(null);
    setAddedLogoUrl(null);
    setAddedLinkId(null);
    setAddedIsZip(false);

    const trimmed = url.trim();
    if (!trimmed) {
      setError("Enter a direct media URL first.");
      return;
    }

    const urlError = validateUrl(trimmed);
    if (urlError) {
      setError(urlError);
      return;
    }

    launchLock.current = true;
    setSubmitting(true);
    let launched = false;

    try {
      let returnUrl: string;

      if (target) {
        const response = await fetch("/api/title-streams", {
          method: "POST",
          headers: {
            authorization: `Bearer ${token}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            type: target.type,
            id: target.id,
            url: trimmed,
          }),
        });

        const body = (await response.json().catch(() => null)) as ApiErrorBody | null;
        if (!response.ok) {
          throw new Error(messageFrom(body, `Could not add the stream (HTTP ${response.status}).`));
        }

        returnUrl = nuvioReturnUrl(target.type, target.id);
        setAddedName(title);
      } else {
        const response = await fetch("/api/links", {
          method: "POST",
          headers: {
            authorization: `Bearer ${token}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({ url: trimmed, reuseExisting: true }),
        });

        const body = (await response.json().catch(() => null)) as
          | ({ link?: AddedLink; reused?: boolean } & ApiErrorBody)
          | null;

        if (!response.ok || !body?.link?.id) {
          throw new Error(messageFrom(body, `Could not add the link (HTTP ${response.status}).`));
        }

        const addedLink = body.link;
        returnUrl = nuvioLinkFor(addedLink);
        setAddedName(addedLink.displayName ?? addedLink.name ?? null);
        setAddedPosterUrl(addedLink.posterUrl ?? null);
        setAddedLogoUrl(addedLink.logoUrl ?? null);
        setAddedLinkId(addedLink.id);
        setAddedIsZip(savedLinkIsZip(addedLink));
      }

      setNuvioUrl(returnUrl);
      launchNuvio(returnUrl);
      launched = true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Try again.");
      setNuvioUrl(null);
    } finally {
      if (!launched) {
        launchLock.current = false;
        setSubmitting(false);
      }
    }
  }

  if (isPublicSharedToken(token)) {
    return (
      <main className="relative min-h-screen overflow-hidden px-4 py-10 sm:px-6">
        <section className="glass relative mx-auto max-w-3xl rounded-3xl p-6 shadow-glass sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-electric-300">Shared public addon</p>
          <h1 className="mt-3 text-3xl font-semibold text-mist-100">Read-only DirectStream</h1>
          <p className="mt-3 leading-6 text-mist-400">
            This shared catalog contains only owner-curated authorized sources. It can’t add, attach,
            paste, scrape, edit, remove, inspect, test, inject, or rotate sources; it can’t reveal
            saved headers. Create your own private generated library for personal additions.
          </p>
          <p className="mt-3 text-sm leading-6 text-mist-400">
            Shared sources are limited to original supported output + individually complete per-episode
            `.zip`; unsupported packs, DRM, separate audio/video, remux/transcode + unauthorized
            scraping aren’t accepted. Owner-curation uses separate private `PUBLIC_SHARED_ADMIN_TOKEN`,
            never shared `public`.
          </p>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <a
              href={nuvioManifestUrl(PUBLIC_SHARED_MANIFEST_URL)}
              target="_self"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-electric-400/40 bg-electric-500 px-5 text-sm font-semibold text-ink-950 transition hover:bg-electric-400"
            >
              Open in Nuvio <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <Link
              href="/"
              target="_self"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/12 px-5 text-sm font-semibold text-mist-100 transition hover:bg-white/5"
            >
              Create a private library
            </Link>
          </div>

          <pre className="mt-5 overflow-x-auto rounded-xl border border-white/10 bg-ink-950/60 p-4 text-sm text-mist-100">
            <code>{PUBLIC_SHARED_MANIFEST_URL}</code>
          </pre>
          <p className="mt-3 text-xs leading-5 text-mist-500">
            If Nuvio can’t open `nuvio://`, use the HTTPS manifest URL above or create a private
            token-scoped `/[token]/manifest.json`; no token-less `/manifest.json`. Actual rendered
            output, codec/audio/subtitle + provider permission still must work. No rendered claim.
          </p>
        </section>
      </main>
    );
  }

  const addedLogoSrc =
    addedLogoUrl ||
    (addedIsZip && addedLinkId
      ? generatedTitleLogoUrl(addedLinkId, addedName ?? "DirectStream")
      : null);

  return (
    <main className="relative min-h-screen overflow-hidden px-4 py-10 sm:px-6">
      <div className="pointer-events-none absolute inset-0 bg-grid-faint opacity-45" aria-hidden="true" />
      <div className="pointer-events-none absolute left-1/2 top-24 h-72 w-72 -translate-x-1/2 rounded-full bg-electric-500/15 blur-[110px]" aria-hidden="true" />

      <section className="relative mx-auto w-full max-w-4xl">
        <div className="mb-8 flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-electric-400/30 bg-electric-500/10 text-electric-300">
            <Play className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-electric-300">
              Nuvio DirectStream
            </p>
            <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-mist-100 sm:text-2xl">
              Add &amp; play
            </h1>
          </div>
        </div>

        <div className="glass rounded-3xl p-5 shadow-glass sm:p-8">
          <div className="mb-6">
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-electric-300">
              {target ? `Add a stream to this ${kind}` : "Direct Links"}
            </p>
            <h2 className="mt-2 break-words text-2xl font-semibold tracking-tight text-mist-100">
              {title ? `Add your link for ${title}` : "Paste a direct media link"}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-mist-400">
              Paste an HTTP or HTTPS URL you own or are authorized to use. Press{" "}
              <span className="font-semibold text-mist-200">Play</span>; Nuvio streams it in small
              buffers. Nothing is downloaded in full or rehosted. Return to Nuvio and press Play
              there if it does not start automatically.
            </p>
          </div>

          <div className="mb-5 grid grid-cols-1 gap-2 sm:grid-cols-3" aria-label="Add and play steps">
            {[
              ["1", "Paste URL", "Authorized media or episode pack"],
              ["2", "Play", "Validate + open in Nuvio"],
              ["3", "Watch", "Poster, logo, episodes + streaming"],
            ].map(([number, label, detail]) => (
              <div key={number} className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-electric-200">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-electric-500/15">{number}</span>
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {label}
                </div>
                <p className="mt-1.5 text-[11px] leading-4 text-mist-500">{detail}</p>
              </div>
            ))}
          </div>

          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <label htmlFor="nuvio-direct-url" className="block text-sm font-medium text-mist-100">
              Enter URL
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mist-500" aria-hidden="true" />
                <input
                  id="nuvio-direct-url"
                  type="url"
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder="https://cdn.example.com/movies/my-film.mp4"
                  autoComplete="off"
                  spellCheck={false}
                  disabled={submitting}
                  className="h-12 w-full rounded-xl border border-white/12 bg-ink-950/55 px-4 pl-9 text-sm text-mist-100 outline-none transition placeholder:text-mist-500 focus:border-electric-400/60 focus:ring-2 focus:ring-electric-500/20 disabled:opacity-55"
                />
              </div>
              <button
                type="submit"
                disabled={submitting || nuvioUrl !== null}
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl border border-electric-400/40 bg-electric-500 px-5 text-sm font-semibold text-ink-950 shadow-blue-glow transition hover:bg-electric-400 active:bg-electric-500 disabled:cursor-not-allowed disabled:opacity-55"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                {nuvioUrl ? "Opened in Nuvio" : submitting ? "Opening Nuvio…" : "Play"}
              </button>
            </div>
            <p className="text-xs leading-5 text-mist-500">
              Only a tiny inspection range is read. Direct playback uses your original URL unless you
              separately enable the streaming compatibility proxy; it never rehosts the full file.
            </p>
          </form>

          {error ? (
            <div role="alert" className="mt-5 rounded-2xl border border-ember-500/35 bg-ember-500/10 p-4 text-sm leading-6 text-rose-100">
              {error}
            </div>
          ) : null}

          {nuvioUrl ? (
            <div className="mt-5 rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.06] p-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-mist-100">
                    Stream ready{addedName ? `: ${addedName}` : ""}. Returning to Nuvio…
                  </p>
                  {addedPosterUrl || addedLogoSrc ? (
                    <div className="mt-3 grid gap-3 rounded-xl border border-white/10 bg-black/20 p-3 sm:grid-cols-[96px_1fr] sm:items-center">
                      {addedPosterUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={addedPosterUrl}
                          alt={`${addedName ?? "Selected title"} poster`}
                          className="h-36 w-24 rounded-lg object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : null}
                      {addedLogoSrc ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={addedLogoSrc}
                          alt={`${addedName ?? "Selected title"} logo`}
                          className="max-h-24 w-full max-w-[240px] object-contain"
                          referrerPolicy="no-referrer"
                        />
                      ) : null}
                    </div>
                  ) : null}
                  <p className="mt-1 text-xs leading-5 text-mist-400">
                    Nuvio should list the DirectStream source. Choose it and press Play if Nuvio
                    did not start automatically. Codec and source compatibility are still checked by
                    Nuvio.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <a
                      href={nuvioUrl}
                      target="_self"
                      onClick={(event) => {
                        event.preventDefault();
                        launchNuvio(nuvioUrl);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-electric-400/35 bg-electric-500/10 px-3 py-2 text-xs font-semibold text-electric-100 transition hover:bg-electric-500/20"
                    >
                      Open in Nuvio
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={attemptCloseTab}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 px-3 py-2 text-xs font-semibold text-mist-200 transition hover:bg-white/[0.06]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Close tab
                    </button>
                  </div>
                  <p className="mt-2 text-[11px] leading-4 text-mist-500">
                    No duplicate tabs are opened. If your browser blocks `window.close`, close this
                    tab manually; an external `nuvio://` app may also ask permission.
                  </p>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-xs text-mist-500">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Token-scoped private library
          </span>
          <span aria-hidden="true">·</span>
          <span>Streaming, not rehosting</span>
        </div>
      </section>
    </main>
  );
}
