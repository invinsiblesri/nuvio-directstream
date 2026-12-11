"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  ClipboardPaste,
  FlaskConical,
  Link2,
  Save,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { api, ApiClientError, type TestInspection } from "@/lib/client/api";
import type { PlaybackMode } from "@/lib/types";
import { Banner, Button, Field, Input, SectionHeading } from "@/components/ui";
import { useToast } from "@/components/toast";
import { HeadersEditor, newHeaderRow, rowsToHeaders, type HeaderRow } from "@/components/headers-editor";
import { nuvioLinkFor } from "@/lib/nuvio-links";
import {
  InspectionSummary,
  ModeNote,
  PlaybackModePicker,
  flagsForMode,
} from "@/components/playback";

export function LinkComposer() {
  const router = useRouter();
  const toast = useToast();

  const [url, setUrl] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [rows, setRows] = useState<HeaderRow[]>([newHeaderRow()]);
  const [mode, setMode] = useState<PlaybackMode>("direct");
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [inspection, setInspection] = useState<TestInspection | null>(null);
  const [error, setError] = useState<ApiClientError | string | null>(null);

  const parsed = useMemo(() => rowsToHeaders(rows), [rows]);
  const headerCount = Object.keys(parsed.headers).length;

  function updateRows(next: HeaderRow[]) {
    const nextCount = Object.keys(rowsToHeaders(next).headers).length;
    setRows(next);
    setInspection(null);
    if (nextCount > 0 && mode === "direct") setMode("proxy");
    if (nextCount === 0 && mode !== "direct") setMode("direct");
  }

  function guardUrl(): boolean {
    const trimmed = url.trim();
    if (!trimmed) {
      setError("Paste the direct media URL first.");
      return false;
    }
    try {
      const parsedUrl = new URL(trimmed);
      if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        setError("Only http and https URLs are supported.");
        return false;
      }
    } catch {
      setError("That does not look like a valid URL.");
      return false;
    }
    if (parsed.error) {
      setError(parsed.error);
      return false;
    }
    return true;
  }

  async function pasteFromClipboard() {
    if (!navigator.clipboard?.readText) {
      toast.error("Clipboard unavailable", "Paste the URL with Ctrl+V instead.");
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        toast.info("Clipboard is empty", "Copy a direct media URL first.");
        return;
      }
      setUrl(text.trim());
      setInspection(null);
      setError(null);
    } catch {
      toast.error("Clipboard blocked", "Your browser blocked clipboard access. Paste with Ctrl+V.");
    }
  }

  async function testConnection() {
    if (!guardUrl()) return;
    setTesting(true);
    setError(null);
    setInspection(null);
    try {
      const result = await api.testLink({
        url: url.trim(),
        headers: headerCount > 0 ? parsed.headers : undefined,
      });
      setInspection(result.inspection);
      if (result.inspection.status === "ready") {
        toast.success("The origin answered with video", "Inspection passed. Save it when you are ready.");
      } else {
        toast.info("Inspection finished", "Read the status carefully before saving.");
      }
    } catch (caught) {
      const apiError =
        caught instanceof ApiClientError ? caught : new ApiClientError("unknown", "Test failed.", 0);
      setError(apiError);
      toast.error("Could not test that URL", apiError.message);
    } finally {
      setTesting(false);
    }
  }

  async function save() {
    if (saving || !guardUrl()) return;
    setSaving(true);
    setError(null);
    const flags = flagsForMode(mode);
    let leaving = false;
    try {
      const result = await api.createLink({
        url: url.trim(),
        displayName: displayName.trim() || undefined,
        headers: headerCount > 0 ? parsed.headers : undefined,
        proxyEnabled: flags.proxyEnabled,
        exposeHeaders: flags.exposeHeaders,
        reuseExisting: true,
      });
      if (result.reused) {
        toast.info("Already in your library", "Opening the existing DirectStream source in Nuvio…");
        window.location.assign(nuvioLinkFor(result.link));
        try {
          window.close();
        } catch {
          // Browsers may block closing tabs not opened by JavaScript.
        }
        leaving = true;
      } else {
        toast.success("Link saved", "It is now part of your Nuvio catalog.");
        router.push(`/dashboard/links/${result.link.id}`);
      }
    } catch (caught) {
      const apiError =
        caught instanceof ApiClientError ? caught : new ApiClientError("unknown", "Could not save.", 0);
      setError(apiError);
      toast.error("The link was not saved", apiError.message);
      if (apiError.status === 401) router.push("/configure?reason=session");
    } finally {
      if (!leaving) setSaving(false);
    }
  }

  return (
    <div className="animate-fade-in">
      <SectionHeading
        eyebrow="New link"
        title="Add a direct media link"
        description="Paste a URL you own or are authorized to use. DirectStream inspects it first, then adds it to your Nuvio catalog."
        action={
          <Button variant="ghost" onClick={() => router.push("/dashboard")}>
            Back to library
          </Button>
        }
      />

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 space-y-6">
          <section className="glass rounded-3xl p-5 sm:p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-mist-100">
              <span className="grid h-7 w-7 place-items-center rounded-lg border border-electric-400/25 bg-electric-500/10 text-electric-200">
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              Source
            </div>

            <div className="mt-4 space-y-4">
              <Field
                label="Direct media URL"
                htmlFor="link-url"
                hint="A single file (MP4, WebM, MKV, …) or a direct stream URL. Web pages and HLS manifests are classified honestly, not promised to work."
              >
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="link-url"
                    value={url}
                    onChange={(event) => {
                      setUrl(event.target.value);
                      setInspection(null);
                    }}
                    placeholder="https://cdn.example.com/movies/my-film.mp4"
                    autoComplete="off"
                    spellCheck={false}
                    inputMode="url"
                    className="font-mono text-[13px]"
                  />
                  <Button
                    variant="secondary"
                    icon={ClipboardPaste}
                    onClick={() => void pasteFromClipboard()}
                    className="shrink-0"
                  >
                    Paste
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setUrl("");
                      setInspection(null);
                      setError(null);
                    }}
                    disabled={!url && !inspection}
                    className="shrink-0"
                  >
                    Clear
                  </Button>
                </div>
              </Field>

              <Field
                label="Display name"
                htmlFor="link-name"
                hint="Optional. Defaults to the filename or a readable version of the URL."
              >
                <Input
                  id="link-name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="My Film (2026)"
                  maxLength={200}
                  autoComplete="off"
                />
              </Field>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  icon={FlaskConical}
                  onClick={() => void testConnection()}
                  loading={testing}
                >
                  {testing ? "Testing…" : "Test connection"}
                </Button>
                <span className="text-xs text-mist-500">
                  One HEAD request, plus a tiny ranged GET only when needed.
                </span>
              </div>

              {inspection ? <InspectionSummary inspection={inspection} /> : null}
            </div>
          </section>

          <section className="glass rounded-3xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-mist-100">
                <span className="grid h-7 w-7 place-items-center rounded-lg border border-white/10 bg-white/[0.05] text-mist-300">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                Access
              </div>
              <span className="text-xs text-mist-500">Encrypted at rest</span>
            </div>

            <div className="mt-4">
              <HeadersEditor
                rows={rows}
                onChange={updateRows}
                note="Only send headers this origin requires. Values are encrypted with AES-256-GCM and never returned by the config API."
              />
            </div>
          </section>

          <section className="glass rounded-3xl p-5 sm:p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-mist-100">
              <span className="grid h-7 w-7 place-items-center rounded-lg border border-white/10 bg-white/[0.05] text-mist-300">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              Playback mode
            </div>
            <div className="mt-4 space-y-3">
              <PlaybackModePicker value={mode} onChange={setMode} headerCount={headerCount} />
              <ModeNote mode={mode} headerCount={headerCount} />
            </div>
          </section>

          {error ? <ErrorPanel error={error} /> : null}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
            <Button variant="ghost" onClick={() => router.push("/dashboard")} disabled={saving}>
              Cancel
            </Button>
            <Button
              icon={saving ? undefined : Save}
              loading={saving}
              onClick={() => void save()}
              size="lg"
            >
              {saving ? "Saving link…" : "Save link"}
              {!saving ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
            </Button>
          </div>
        </div>

        <aside aria-label="URL guidance" className="min-w-0 space-y-4">
          <div className="glass-soft rounded-3xl p-5">
            <h2 className="text-sm font-semibold text-mist-100">A good direct URL</h2>
            <ul className="mt-3 space-y-2.5 text-xs leading-5 text-mist-400">
              <li className="flex gap-2">
                <span className="text-electric-300">01</span>
                Points straight at the media bytes, not an HTML player page.
              </li>
              <li className="flex gap-2">
                <span className="text-electric-300">02</span>
                Stays valid long enough to watch. Signed URLs expire.
              </li>
              <li className="flex gap-2">
                <span className="text-electric-300">03</span>
                Uses HTTPS when possible. Redirects are followed and re-validated.
              </li>
              <li className="flex gap-2">
                <span className="text-electric-300">04</span>
                Is yours, public domain, or explicitly authorized.
              </li>
            </ul>
          </div>

          <Banner tone="warning" title="What inspection cannot tell you">
            DirectStream checks the HTTP response, not the codecs inside the file. Audio tracks,
            subtitles, and DRM remain unverified until your player tries them.
          </Banner>

          <div className="rounded-3xl border border-white/[0.07] bg-white/[0.02] p-5 text-xs leading-5 text-mist-500">
            <p className="font-semibold text-mist-300">Private addresses are blocked</p>
            <p className="mt-1.5">
              Loopback, LAN, link-local, and cloud metadata addresses are rejected before any request
              is made. This is an SSRF guard, not an allow-list of media hosts.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function ErrorPanel({ error }: { error: ApiClientError | string }) {
  if (typeof error === "string") {
    return (
      <div className="flex items-start gap-2 rounded-2xl border border-ember-500/30 bg-ember-500/[0.08] p-4 text-sm text-rose-100">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-ember-500/30 bg-ember-500/[0.08] p-4">
      <div className="flex items-start gap-2 text-sm text-rose-100">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-semibold">{error.message}</p>
          {error.code === "duplicate_link" ? (
            <p className="mt-1 text-xs leading-5 text-rose-100/70">
              Open the existing entry in your library instead of adding it twice.
            </p>
          ) : null}
        </div>
      </div>
      {error.diagnostics.length ? (
        <ul className="mt-3 space-y-1.5 rounded-xl border border-white/10 bg-ink-950/35 p-3 text-xs leading-5 text-rose-100/75">
          {error.diagnostics.map((line) => (
            <li key={line} className="flex gap-2">
              <span className="text-ember-300">→</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
