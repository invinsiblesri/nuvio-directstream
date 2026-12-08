"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Copy,
  Eye,
  FlaskConical,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { PlaybackMode } from "@/lib/types";
import type { LinkDto } from "@/lib/client/api";
import { api, ApiClientError } from "@/lib/client/api";
import { Button, ConfirmDialog, Field, Input, Toggle } from "@/components/ui";
import { useToast } from "@/components/toast";
import { HeadersEditor, newHeaderRow, rowsToHeaders, type HeaderRow } from "@/components/headers-editor";
import {
  ModeNote,
  PlaybackModePicker,
  flagsForMode,
  modeFromFlags,
} from "@/components/playback";
import { ErrorPanel } from "@/components/link-composer";

export function LinkSettings({
  link,
  onUpdated,
}: {
  link: LinkDto;
  onUpdated: (link: LinkDto) => void;
}) {
  const router = useRouter();
  const toast = useToast();

  const [displayName, setDisplayName] = useState(link.displayName);
  const [sourceUrl, setSourceUrl] = useState(link.originalUrl);
  const [mode, setMode] = useState<PlaybackMode>(modeFromFlags(link));
  const [replaceHeaders, setReplaceHeaders] = useState(false);
  const [rows, setRows] = useState<HeaderRow[]>([newHeaderRow()]);
  const [saving, setSaving] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<ApiClientError | string | null>(null);

  const parsed = useMemo(() => rowsToHeaders(rows), [rows]);
  const newHeaderCount = Object.keys(parsed.headers).length;
  const effectiveHeaderCount = replaceHeaders ? newHeaderCount : link.headerCount;

  useEffect(() => {
    setDisplayName(link.displayName);
    setSourceUrl(link.originalUrl);
    setMode(modeFromFlags(link));
    setReplaceHeaders(false);
    setRows([newHeaderRow()]);
  }, [link]);

  async function save() {
    if (!displayName.trim()) {
      setError("The display name cannot be empty.");
      return;
    }
    const trimmedUrl = sourceUrl.trim();
    if (!trimmedUrl) {
      setError("The source URL cannot be empty.");
      return;
    }
    try {
      const parsedUrl = new URL(trimmedUrl);
      if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        setError("Only http and https URLs are supported.");
        return;
      }
    } catch {
      setError("That does not look like a valid URL.");
      return;
    }
    if (replaceHeaders && parsed.error) {
      setError(parsed.error);
      return;
    }

    setSaving(true);
    setError(null);

    const flags = flagsForMode(mode);
    try {
      const result = await api.updateLink(link.id, {
        displayName: displayName.trim(),
        ...(trimmedUrl !== link.originalUrl ? { url: trimmedUrl } : {}),
        proxyEnabled: flags.proxyEnabled,
        exposeHeaders: flags.exposeHeaders,
        ...(replaceHeaders ? { headers: parsed.headers } : {}),
      });
      onUpdated(result.link);
      toast.success("Changes saved");
    } catch (caught) {
      const apiError =
        caught instanceof ApiClientError
          ? caught
          : new ApiClientError("unknown", "Could not save changes.", 0);
      setError(apiError);
      toast.error("Changes were not saved", apiError.message);
    } finally {
      setSaving(false);
    }
  }

  async function removeHeaders() {
    setSaving(true);
    setError(null);
    try {
      const result = await api.updateLink(link.id, {
        headers: null,
        proxyEnabled: false,
        exposeHeaders: false,
      });
      onUpdated(result.link);
      toast.success("Saved headers removed", "The link now plays directly.");
    } catch (caught) {
      const apiError =
        caught instanceof ApiClientError
          ? caught
          : new ApiClientError("unknown", "Could not remove headers.", 0);
      setError(apiError);
    } finally {
      setSaving(false);
    }
  }

  async function reinspect() {
    setInspecting(true);
    setError(null);
    try {
      const result = await api.inspectLink(link.id);
      onUpdated(result.link);
      toast.success("Link inspected again", result.link.statusDetail ?? undefined);
    } catch (caught) {
      const apiError =
        caught instanceof ApiClientError
          ? caught
          : new ApiClientError("unknown", "Inspection failed.", 0);
      setError(apiError);
      toast.error("Inspection failed", apiError.message);
    } finally {
      setInspecting(false);
    }
  }

  async function remove() {
    setDeleting(true);
    try {
      await api.deleteLink(link.id);
      toast.success("Link deleted", "It was removed from the Nuvio catalog.");
      router.replace("/dashboard");
    } catch (caught) {
      const apiError =
        caught instanceof ApiClientError
          ? caught
          : new ApiClientError("unknown", "Could not delete the link.", 0);
      setError(apiError);
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="glass rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-mist-100">Playback setup</h2>
          <Button
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            loading={inspecting}
            onClick={() => void reinspect()}
          >
            Inspect again
          </Button>
        </div>

        <div className="mt-4 space-y-4">
          <Field
            label="Source URL"
            htmlFor="edit-url"
            hint="Changing the URL re-inspects it. Duplicate URLs are rejected inside this library."
          >
            <Input
              id="edit-url"
              value={sourceUrl}
              onChange={(event) => setSourceUrl(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              inputMode="url"
              className="font-mono text-xs"
            />
          </Field>

          <Field label="Display name" htmlFor="edit-name" hint="Shown in the Nuvio catalog and player.">
            <Input
              id="edit-name"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              maxLength={200}
              autoComplete="off"
            />
          </Field>

          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-mist-400">
              Playback mode
            </p>
            <div className="mt-2">
              <PlaybackModePicker
                value={mode}
                onChange={setMode}
                headerCount={effectiveHeaderCount}
              />
            </div>
            <div className="mt-3">
              <ModeNote mode={mode} headerCount={effectiveHeaderCount} />
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
            <Toggle
              checked={replaceHeaders}
              onChange={(value) => {
                setReplaceHeaders(value);
                if (!value) setRows([newHeaderRow()]);
              }}
              label="Replace saved request headers"
              description={
                link.headerCount > 0
                  ? `${link.headerCount} header ${link.headerCount === 1 ? "value is" : "values are"} currently saved. Values are never shown again.`
                  : "No headers are saved on this link yet."
              }
            />

            {replaceHeaders ? (
              <div className="mt-4">
                <HeadersEditor
                  rows={rows}
                  onChange={setRows}
                  label="New request headers"
                  note="Saving replaces the old set. Leave every row blank to remove all headers."
                />
              </div>
            ) : null}

            {link.headerCount > 0 && !replaceHeaders ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                <p className="flex items-center gap-1.5 text-xs text-mist-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-300/80" aria-hidden="true" />
                  Stored encrypted; decryptable only by this server.
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={Trash2}
                  onClick={() => void removeHeaders()}
                  disabled={saving}
                  className="text-mist-400 hover:text-rose-200"
                >
                  Remove saved headers
                </Button>
              </div>
            ) : null}
          </div>

          {error ? <ErrorPanel error={error} /> : null}

          <div className="flex justify-end">
            <Button icon={Save} loading={saving} onClick={() => void save()}>
              Save changes
            </Button>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-ember-500/20 bg-ember-500/[0.04] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-base font-semibold text-rose-100">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              Danger zone
            </h2>
            <p className="mt-1 max-w-xl text-xs leading-5 text-rose-100/60">
              Deleting removes the link from the catalog and from Nuvio. It does not touch the file on
              the origin server.
            </p>
          </div>
          <Button
            variant="danger"
            icon={Trash2}
            onClick={() => setConfirmDelete(true)}
            disabled={deleting}
          >
            Delete link
          </Button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this link?"
        description={`“${link.displayName}” will be removed from your library and from every Nuvio client using this install URL. This cannot be undone.`}
        confirmLabel="Delete link"
        loading={deleting}
        onConfirm={() => void remove()}
        onClose={() => setConfirmDelete(false)}
      />
    </div>
  );
}

export function QuickActions({ link }: { link: LinkDto }) {
  const toast = useToast();

  async function copyText(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Clipboard unavailable", "Your browser blocked clipboard access.");
    }
  }

  async function copyPlaybackUrl() {
    if (link.playbackMode === "inspect_only") {
      toast.info("No playback URL", "This link is set to inspect only.");
      return;
    }
    if (link.playbackMode !== "proxy") {
      await copyText(link.originalUrl, "Playback URL");
      return;
    }
    try {
      const { installUrl } = await api.getInstall();
      const base = installUrl.replace(/\/manifest\.json$/, "");
      await copyText(`${base}/play/${link.id}`, "Playback URL");
    } catch {
      toast.error("Could not build the playback URL", "Reload the page and try again.");
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="secondary"
        icon={Eye}
        onClick={() => window.open(link.originalUrl, "_blank", "noopener,noreferrer")}
      >
        Open source
      </Button>
      <Button variant="ghost" icon={Copy} onClick={() => void copyText(link.originalUrl, "Original URL")}>
        Copy URL
      </Button>
      <Button
        variant="ghost"
        icon={FlaskConical}
        onClick={() => void copyPlaybackUrl()}
        disabled={link.playbackMode === "inspect_only"}
      >
        Copy playback URL
      </Button>
    </div>
  );
}
