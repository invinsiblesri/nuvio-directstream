"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, Link2, Play, ShieldCheck } from "lucide-react";
import { nuvioMovieUrl } from "@/lib/nuvio-links";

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
}

function messageFrom(body: ApiErrorBody | null, fallback: string): string {
  if (!body?.error) return fallback;
  const details = body.error.diagnostics?.filter(Boolean).join(" ");
  return [body.error.message ?? fallback, details].filter(Boolean).join(" ");
}

export function AddonConfigureForm({ token }: { token: string }) {
  const [url, setUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nuvioUrl, setNuvioUrl] = useState<string | null>(null);
  const [addedName, setAddedName] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNuvioUrl(null);
    setAddedName(null);

    const trimmed = url.trim();
    if (!trimmed) {
      setError("Paste a direct media URL first.");
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(trimmed);
    } catch {
      setError("That does not look like a valid URL.");
      return;
    }

    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      setError("Only http and https URLs are supported.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/links", {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ url: trimmed }),
      });

      const body = (await response.json().catch(() => null)) as
        | ({ link?: AddedLink } & ApiErrorBody)
        | null;

      if (!response.ok || !body?.link?.id) {
        if (response.status === 409) {
          throw new Error(
            messageFrom(body, "That URL is already in your Direct Links library.") +
              " Remove or re-add it from the Nuvio DirectStream dashboard, then press Play here.",
          );
        }
        throw new Error(messageFrom(body, `Could not add the link (HTTP ${response.status}).`));
      }

      const target = nuvioMovieUrl(body.link.id);
      setNuvioUrl(target);
      setAddedName(body.link.displayName ?? body.link.name ?? null);
      window.location.href = target;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden px-4 py-10 sm:px-6">
      <div className="pointer-events-none absolute inset-0 bg-grid-faint opacity-45" aria-hidden="true" />
      <div className="pointer-events-none absolute left-1/2 top-24 h-72 w-72 -translate-x-1/2 rounded-full bg-electric-500/15 blur-[110px]" aria-hidden="true" />

      <section className="relative mx-auto w-full max-w-3xl">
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
            <h2 className="text-2xl font-semibold tracking-tight text-mist-100">
              Paste a direct media link
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-mist-400">
              Paste an HTTP or HTTPS media URL you own or are authorized to use. Press{" "}
              <span className="font-semibold text-mist-200">Play</span> and Nuvio DirectStream will
              save it to your Direct Links library and return you to Nuvio.
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <label htmlFor="nuvio-direct-url" className="block text-sm font-medium text-mist-100">
              Direct media URL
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
                disabled={submitting}
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl border border-electric-400/40 bg-electric-500 px-5 text-sm font-semibold text-ink-950 shadow-blue-glow transition hover:bg-electric-400 active:bg-electric-500 disabled:cursor-not-allowed disabled:opacity-55"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                {submitting ? "Adding…" : "Play"}
              </button>
            </div>
            <p className="text-xs leading-5 text-mist-500">
              Supported sources are checked by the server. Nothing is downloaded or rehosted.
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
                    Added{addedName ? `: ${addedName}` : ""}. Returning to Nuvio…
                  </p>
                  <p className="mt-1 text-xs leading-5 text-mist-400">
                    If Nuvio did not open, use the button below. Nuvio may still need a stream source,
                    codec compatibility, or playback to start inside the app.
                  </p>
                  <a
                    href={nuvioUrl}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-electric-400/35 bg-electric-500/10 px-3 py-2 text-xs font-semibold text-electric-100 transition hover:bg-electric-500/20"
                  >
                    Open in Nuvio
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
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
          <span>Direct playback by default</span>
        </div>
      </section>
    </main>
  );
}
