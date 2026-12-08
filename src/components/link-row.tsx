"use client";

import Link from "next/link";
import { ArrowRight, TriangleAlert } from "lucide-react";
import type { LinkDto } from "@/lib/client/api";
import { PlaybackBadge, StatusPill } from "@/components/ui";
import { formatBytes, formatRelativeTime } from "@/lib/format";

const POSTER_INDEX = [1, 2, 3, 4, 5, 6];

function posterFor(id: string): string {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
  }
  return `/brand/posters/poster-${POSTER_INDEX[hash % POSTER_INDEX.length]}.jpg`;
}

export function LinkRow({ link }: { link: LinkDto }) {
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
