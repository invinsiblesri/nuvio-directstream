"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CircleSlash,
  Film,
  Link2,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  TriangleAlert,
  X,
} from "lucide-react";
import type { LinkStatus } from "@/lib/types";
import { api, ApiClientError, type InstallUrls, type LinkDto, type LinksResponse } from "@/lib/client/api";
import { useLibrary } from "@/components/library-provider";
import {
  Badge,
  Button,
  ButtonLink,
  EmptyState,
  Input,
  PlaybackBadge,
  Select,
  Skeleton,
  StatusPill,
} from "@/components/ui";
import { InstallPanel } from "@/components/install-panel";
import { formatBytes, formatRelativeTime } from "@/lib/format";

const STATUS_OPTIONS: Array<{ value: LinkStatus | ""; label: string }> = [
  { value: "", label: "All statuses" },
  { value: "ready", label: "Ready" },
  { value: "possibly_compatible", label: "Possibly compatible" },
  { value: "auth_required", label: "Auth required" },
  { value: "unsupported", label: "Unsupported" },
  { value: "expired", label: "Expired" },
  { value: "unreachable", label: "Unreachable" },
  { value: "unknown", label: "Unknown" },
];

export default function DashboardPage() {
  const router = useRouter();
  const { data: library, reload: reloadLibrary } = useLibrary();

  const [links, setLinks] = useState<LinkDto[]>([]);
  const [pagination, setPagination] = useState<LinksResponse["pagination"] | null>(null);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [status, setStatus] = useState<LinkStatus | "">("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [install, setInstall] = useState<InstallUrls | null>(null);
  const [installError, setInstallError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(1);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    api
      .listLinks({ page, limit: 20, status, q: debouncedQuery })
      .then((response) => {
        if (!active) return;
        setLinks(response.links);
        setPagination(response.pagination);
      })
      .catch((caught) => {
        if (!active) return;
        const apiError =
          caught instanceof ApiClientError
            ? caught
            : new ApiClientError("unknown", "Could not load links.", 0);
        setError(apiError);
        if (apiError.status === 401) router.replace("/configure?reason=session");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, status, debouncedQuery, refreshKey, router]);

  useEffect(() => {
    let active = true;
    api
      .getInstall()
      .then((response) => {
        if (active) setInstall({ installUrl: response.installUrl, deepLink: response.deepLink });
      })
      .catch((caught) => {
        if (active) {
          setInstallError(
            caught instanceof ApiClientError ? caught.message : "Could not load the install URL.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = library?.library.stats;
  const filtersActive = Boolean(debouncedQuery) || Boolean(status);

  const statCards = useMemo(
    () => [
      {
        label: "Total links",
        value: stats?.total ?? 0,
        detail: "in this library",
        icon: Film,
        tone: "text-electric-200 border-electric-400/20 bg-electric-500/[0.07]",
      },
      {
        label: "Ready",
        value: stats?.ready ?? 0,
        detail: "declared media type",
        icon: ShieldCheck,
        tone: "text-emerald-200 border-emerald-400/20 bg-emerald-400/[0.07]",
      },
      {
        label: "Needs attention",
        value: stats?.needsAttention ?? 0,
        detail: "check the status",
        icon: TriangleAlert,
        tone: "text-amber-200 border-amber-300/20 bg-amber-300/[0.07]",
      },
      {
        label: "With headers",
        value: stats?.withHeaders ?? 0,
        detail: `${stats?.proxied ?? 0} proxied`,
        icon: SlidersHorizontal,
        tone: "text-mist-200 border-white/10 bg-white/[0.04]",
      },
    ],
    [stats],
  );

  const refresh = useCallback(() => {
    setRefreshKey((value) => value + 1);
    void reloadLibrary();
  }, [reloadLibrary]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-electric-300">
            Library
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-mist-100 sm:text-3xl">
            Direct Links
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-mist-400">
            Everything Nuvio can see in this install. Statuses describe what the origin returned, not
            a promise that every device can decode it.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="secondary" size="md" icon={RefreshCw} onClick={refresh} disabled={loading}>
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {statCards.map((card) => (
          <div key={card.label} className="glass-soft rounded-2xl p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-mist-500">
                  {card.label}
                </p>
                <p className="mt-1.5 text-2xl font-semibold tracking-tight text-mist-100">
                  {loading && !stats ? <Skeleton className="h-8 w-12" /> : card.value}
                </p>
                <p className="mt-0.5 text-[11px] text-mist-500">{card.detail}</p>
              </div>
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${card.tone}`}>
                <card.icon className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
          </div>
        ))}
      </div>

      <section className="glass rounded-3xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-xl border border-electric-400/25 bg-electric-500/10 text-electric-200">
              <Link2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-mist-100">Install in Nuvio</h2>
              <p className="text-[11px] text-mist-500">Token-scoped manifest · secret URL</p>
            </div>
          </div>
          <Badge tone="neutral">Once per client</Badge>
        </div>
        <div className="mt-4">
          {install ? (
            <InstallPanel installUrl={install.installUrl} deepLink={install.deepLink} compact />
          ) : installError ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300/20 bg-amber-300/[0.05] px-4 py-3">
              <p className="text-xs text-amber-100/80">{installError}</p>
              <Button
                variant="ghost"
                size="sm"
                icon={RefreshCw}
                onClick={() => {
                  setInstallError(null);
                  api
                    .getInstall()
                    .then((response) =>
                      setInstall({ installUrl: response.installUrl, deepLink: response.deepLink }),
                    )
                    .catch(() => setInstallError("Still unavailable. Reload the page."));
                }}
              >
                Retry
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          )}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mist-500"
              aria-hidden="true"
            />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, host, or URL…"
              aria-label="Search links"
              className="pl-9 pr-9"
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-mist-500 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1 sm:w-52">
              <Select
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value as LinkStatus | "");
                  setPage(1);
                }}
                aria-label="Filter by status"
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value || "all"} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
            {filtersActive ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setStatus("");
                  setPage(1);
                }}
              >
                Clear
              </Button>
            ) : null}
          </div>
        </div>

        {loading && links.length === 0 ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-[92px] rounded-2xl" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-3xl border border-ember-500/25 bg-ember-500/[0.06] p-6">
            <div className="flex items-center gap-2 text-rose-100">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              <h2 className="text-base font-semibold">The links could not load</h2>
            </div>
            <p className="mt-2 text-sm text-mist-300">{error.message}</p>
            {error.diagnostics.length ? (
              <ul className="mt-3 space-y-1.5 rounded-xl border border-white/10 bg-ink-950/35 p-3 text-xs leading-5 text-mist-400">
                {error.diagnostics.map((line) => (
                  <li key={line}>→ {line}</li>
                ))}
              </ul>
            ) : null}
            <Button variant="secondary" icon={RefreshCw} className="mt-4" onClick={refresh}>
              Try again
            </Button>
          </div>
        ) : links.length === 0 ? (
          filtersActive ? (
            <EmptyState
              icon={Search}
              title="No links match those filters"
              description="Try a different search or status. Your saved links are still there."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setQuery("");
                    setStatus("");
                    setPage(1);
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={CircleSlash}
              title="Your catalog is empty"
              description="Add the first direct media URL and it will appear in Nuvio as soon as it is saved."
              action={
                <ButtonLink href="/dashboard/links/new" icon={Plus}>
                  Add your first link
                </ButtonLink>
              }
            />
          )
        ) : (
          <>
            <ul className="space-y-2">
              {links.map((link) => (
                <li key={link.id}>
                  <LinkRow link={link} />
                </li>
              ))}
            </ul>

            {pagination && pagination.totalPages > 1 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-mist-500">
                  Page {pagination.page} of {pagination.totalPages} · {pagination.total} links
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={ChevronLeft}
                    disabled={page <= 1 || loading}
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page >= pagination.totalPages || loading}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    Next
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}

const POSTER_INDEX = [1, 2, 3, 4, 5, 6];

function posterFor(id: string): string {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
  }
  return `/brand/posters/poster-${POSTER_INDEX[hash % POSTER_INDEX.length]}.jpg`;
}

function LinkRow({ link }: { link: LinkDto }) {
  return (
    <Link
      href={`/dashboard/links/${link.id}`}
      className="group flex min-w-0 items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-2.5 transition hover:border-white/[0.16] hover:bg-white/[0.05] sm:gap-4 sm:p-3"
    >
      <div
        className="relative h-[74px] w-[54px] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-ink-800 sm:h-[84px] sm:w-[60px]"
        style={{
          backgroundImage: `url(${posterFor(link.id)})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
        aria-hidden="true"
      >
        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-950/85 to-transparent px-1 pb-1 pt-4 text-center font-mono text-[8px] text-white/70">
          {link.mime?.split("/")[1]?.slice(0, 6) ?? "media"}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="min-w-0 max-w-full truncate text-sm font-semibold text-mist-100 group-hover:text-white">
            {link.displayName}
          </h3>
          <StatusPill status={link.status} />
          <PlaybackBadge mode={link.playbackMode} />
        </div>
        <p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-mist-500">
          <span className="max-w-full truncate font-mono">{link.host}</span>
          <span aria-hidden="true">·</span>
          <span>{link.mime ?? "unknown type"}</span>
          <span aria-hidden="true">·</span>
          <span>{link.size !== null ? formatBytes(link.size) : "size unknown"}</span>
        </p>
        <p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-mist-500">
          <span>Inspected {formatRelativeTime(link.inspectedAt)}</span>
          {link.headerCount > 0 ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-mist-400">
                {link.headerCount} header{link.headerCount === 1 ? "" : "s"}
              </span>
            </>
          ) : null}
          {link.needsProxy ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-amber-200/90">
                <TriangleAlert className="h-3 w-3" aria-hidden="true" />
                Needs proxy
              </span>
            </>
          ) : null}
        </p>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <span className="hidden text-[10px] font-medium uppercase tracking-[0.14em] text-mist-500 sm:block">
          {link.status === "ready" ? "Ready" : "Review"}
        </span>
        <span className="grid h-8 w-8 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-mist-400 transition group-hover:border-electric-400/30 group-hover:text-electric-200">
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
