"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  CircleSlash,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { LinkSort, LinkStatus } from "@/lib/types";
import {
  api,
  ApiClientError,
  type LinkDto,
  type LinksResponse,
} from "@/lib/client/api";
import { useLibrary } from "@/components/library-provider";
import { Button, ButtonLink, EmptyState, Input, Select, Skeleton } from "@/components/ui";
import { LinkRow } from "@/components/link-row";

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

const SORT_OPTIONS: Array<{ value: LinkSort; label: string }> = [
  { value: "recent", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name", label: "Name A–Z" },
];

export default function LibraryPage() {
  const router = useRouter();
  const { data: library, reload: reloadLibrary } = useLibrary();

  const [links, setLinks] = useState<LinkDto[]>([]);
  const [pagination, setPagination] = useState<LinksResponse["pagination"] | null>(null);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [status, setStatus] = useState<LinkStatus | "">("");
  const [sort, setSort] = useState<LinkSort>("recent");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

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
      .listLinks({ page, limit: 20, status, q: debouncedQuery, sort })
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
  }, [page, status, sort, debouncedQuery, refreshKey, router]);

  const filtersActive = Boolean(debouncedQuery) || Boolean(status) || sort !== "recent";

  const refresh = useCallback(() => {
    setRefreshKey((value) => value + 1);
    void reloadLibrary();
  }, [reloadLibrary]);

  const total = library?.library.stats.total ?? pagination?.total ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-electric-300">
            My Library
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-mist-100 sm:text-3xl">
            {total} {total === 1 ? "saved link" : "saved links"}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-mist-400">
            Search, sort, and open any saved link. Statuses describe what the origin returned, not a
            promise that every device can decode it.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button variant="secondary" size="md" icon={RefreshCw} onClick={refresh} disabled={loading}>
            Refresh
          </Button>
          <ButtonLink href="/dashboard/links/new" icon={Plus}>
            Add link
          </ButtonLink>
        </div>
      </div>

      <section className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
          <div className="relative min-w-0">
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
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <div className="min-w-0 sm:w-44">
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
            <div className="min-w-0 sm:w-40">
              <Select
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value as LinkSort);
                  setPage(1);
                }}
                aria-label="Sort links"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="flex items-center sm:justify-end">
            {filtersActive ? (
              <Button
                variant="ghost"
                size="sm"
                icon={SlidersHorizontal}
                onClick={() => {
                  setQuery("");
                  setStatus("");
                  setSort("recent");
                  setPage(1);
                }}
              >
                Reset
              </Button>
            ) : (
              <span className="hidden text-[11px] text-mist-500 sm:block">
                {pagination ? `Page ${pagination.page} of ${Math.max(pagination.totalPages, 1)}` : ""}
              </span>
            )}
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
              description="Try a different search, status, or sort order. Your saved links are still there."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setQuery("");
                    setStatus("");
                    setSort("recent");
                    setPage(1);
                  }}
                >
                  Reset filters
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
