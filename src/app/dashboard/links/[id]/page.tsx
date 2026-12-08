"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileVideo2,
  HardDrive,
  Link2,
  RefreshCw,
  Server,
  ShieldCheck,
  TriangleAlert,
  Wifi,
} from "lucide-react";
import { api, ApiClientError, type LinkDto } from "@/lib/client/api";
import { Badge, Banner, Button, CopyButton, PlaybackBadge, Skeleton, StatusPill } from "@/components/ui";
import { LinkSettings } from "@/components/link-settings";
import { formatBytes, formatDateUtc, formatRelativeTime, STATUS_LABELS } from "@/lib/format";
import { useLibrary } from "@/components/library-provider";

const POSTER_INDEX = [1, 2, 3, 4, 5, 6];

function posterFor(id: string): string {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
  }
  return `/brand/posters/poster-${POSTER_INDEX[hash % POSTER_INDEX.length]}.jpg`;
}

export default function LinkDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { reload: reloadLibrary } = useLibrary();

  const [link, setLink] = useState<LinkDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiClientError | null>(null);

  const id = params?.id;

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const response = await api.getLink(id);
      setLink(response.link);
    } catch (caught) {
      const apiError =
        caught instanceof ApiClientError
          ? caught
          : new ApiClientError("unknown", "Could not load the link.", 0);
      setError(apiError);
      if (apiError.status === 401) router.replace("/configure?reason=session");
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !link) {
    return (
      <div className="space-y-5" role="status" aria-label="Loading link">
        <Skeleton className="h-4 w-32" />
        <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
          <Skeleton className="aspect-[2/3] w-full max-w-[260px] rounded-3xl" />
          <div className="space-y-3">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !link) {
    const notFound = error?.status === 404;
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-mist-300">
          {notFound ? (
            <TriangleAlert className="h-6 w-6" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          )}
        </span>
        <h1 className="mt-4 text-xl font-semibold text-mist-100">
          {notFound ? "That link does not exist" : "The link could not load"}
        </h1>
        <p className="mt-2 text-sm leading-6 text-mist-400">
          {notFound
            ? "It may have been deleted, or it belongs to a different library token."
            : error?.message}
        </p>
        {error?.diagnostics.length ? (
          <ul className="mx-auto mt-3 max-w-md space-y-1.5 rounded-xl border border-white/10 bg-ink-950/35 p-3 text-left text-xs leading-5 text-mist-400">
            {error.diagnostics.map((line) => (
              <li key={line}>→ {line}</li>
            ))}
          </ul>
        ) : null}
        <div className="mt-5 flex justify-center gap-2">
          <Button variant="secondary" icon={ArrowLeft} onClick={() => router.push("/dashboard")}>
            Back to library
          </Button>
          <Button icon={RefreshCw} onClick={() => void load()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const onUpdated = (next: LinkDto) => {
    setLink(next);
    void reloadLibrary();
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-mist-400 transition hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to library
        </Link>
        <div className="flex items-center gap-2">
          <Badge tone="neutral" className="hidden sm:inline-flex">
            <span className="font-mono text-[10px]">{link.id.slice(0, 8)}</span>
          </Badge>
          <Button
            variant="ghost"
            size="sm"
            icon={ExternalLink}
            onClick={() => window.open(link.originalUrl, "_blank", "noopener,noreferrer")}
          >
            Open source
          </Button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)] xl:gap-6">
        <aside className="min-w-0">
          <div
            className="relative mx-auto aspect-[2/3] w-full max-w-[240px] overflow-hidden rounded-3xl border border-white/12 bg-ink-800 shadow-glass lg:mx-0"
            style={{
              backgroundImage: `url(${posterFor(link.id)})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-ink-950/90 via-ink-950/10 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-3">
              <StatusPill status={link.status} />
              <p className="mt-1.5 truncate text-[11px] text-mist-300">{link.mime ?? "Unknown media type"}</p>
              <p className="text-[11px] text-mist-400">
                {link.size !== null ? formatBytes(link.size) : "Size unknown"}
              </p>
            </div>
          </div>

          <div className="mt-3 hidden rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3 lg:block">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-mist-500">
              Catalog ID
            </p>
            <p className="mt-1 break-all font-mono text-[10px] leading-4 text-mist-400">
              directstream:{link.id}
            </p>
            <CopyButton
              value={`directstream:${link.id}`}
              label="Copy ID"
              size="sm"
              variant="ghost"
              className="mt-1.5 -ml-2 px-2"
            />
          </div>
        </aside>

        <div className="min-w-0 space-y-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <PlaybackBadge mode={link.playbackMode} />
              {link.needsProxy ? (
                <Badge tone="red">
                  <TriangleAlert className="h-3 w-3" aria-hidden="true" />
                  Needs proxy
                </Badge>
              ) : null}
              {link.headerCount > 0 ? (
                <Badge tone="blue">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  {link.headerCount} encrypted header{link.headerCount === 1 ? "" : "s"}
                </Badge>
              ) : null}
            </div>
            <h1 className="mt-2 min-w-0 break-words text-2xl font-semibold tracking-tight text-mist-100 sm:text-3xl">
              {link.displayName}
            </h1>
            <div className="mt-2 flex min-w-0 items-start gap-2 rounded-xl border border-white/[0.06] bg-ink-950/35 px-3 py-2">
              <Link2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mist-500" aria-hidden="true" />
              <p className="min-w-0 break-all font-mono text-[11px] leading-5 text-mist-300">
                {link.originalUrl}
              </p>
              <CopyButton value={link.originalUrl} label="" copiedLabel="" variant="ghost" size="sm" className="shrink-0 px-2" />
            </div>
          </div>

          <div
            className={`rounded-2xl border p-4 ${
              link.status === "ready"
                ? "border-emerald-400/25 bg-emerald-400/[0.06]"
                : link.status === "possibly_compatible"
                  ? "border-amber-300/25 bg-amber-300/[0.06]"
                  : "border-white/10 bg-white/[0.03]"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-2.5">
                {link.status === "ready" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-200" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-mist-100">{STATUS_LABELS[link.status]}</p>
                  <p className="mt-0.5 text-xs leading-5 text-mist-300">
                    {link.statusDetail ?? "No inspection detail was recorded."}
                  </p>
                </div>
              </div>
              <span className="text-[11px] text-mist-500">
                {link.inspectedAt ? `Checked ${formatRelativeTime(link.inspectedAt)}` : "Never inspected"}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/[0.07] pt-3 sm:grid-cols-4">
              <Fact icon={Wifi} label="HTTP" value={link.httpStatus ? String(link.httpStatus) : "—"} />
              <Fact icon={FileVideo2} label="Type" value={link.mime ?? "Unknown"} mono />
              <Fact
                icon={HardDrive}
                label="Size"
                value={link.size !== null ? formatBytes(link.size) : "Unknown"}
              />
              <Fact
                icon={Server}
                label="Range"
                value={
                  link.rangeSupported === null
                    ? "Unknown"
                    : link.rangeSupported
                      ? "Supported"
                      : "Not advertised"
                }
              />
              <Fact icon={Link2} label="Host" value={link.host} mono />
              <Fact icon={Server} label="Final host" value={link.finalHost ?? "—"} mono />
              <Fact icon={CalendarClock} label="Added" value={formatDateUtc(link.createdAt)} />
              <Fact icon={CalendarClock} label="Updated" value={formatDateUtc(link.updatedAt)} />
            </div>
          </div>

          {link.needsProxy ? (
            <Banner tone="warning" title="This link will not play yet">
              It has saved request headers but neither the compatibility proxy nor player headers are
              enabled. Choose a playback mode below before trying it in Nuvio.
            </Banner>
          ) : null}

          {link.authRequired ? (
            <Banner tone="warning" title="The origin asked for authentication">
              The saved headers may be missing, expired, or rejected. Replace them below and inspect
              again.
            </Banner>
          ) : null}

          <LinkSettings link={link} onUpdated={onUpdated} />
        </div>
      </div>
    </div>
  );
}

function Fact({
  icon: Icon,
  label,
  value,
  mono,
}: {
  icon: typeof Wifi;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-start gap-2">
      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mist-500" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-mist-500">{label}</p>
        <p
          className={`mt-0.5 truncate text-xs text-mist-200 ${mono ? "font-mono text-[11px]" : ""}`}
          title={value}
        >
          {value}
        </p>
      </div>
    </div>
  );
}
