import { playbackModeOf, needsProxyOf } from "@/lib/links";
import type { InspectionResult, LinkRow, LibraryStats } from "@/lib/types";

export interface LinkDto {
  id: string;
  displayName: string;
  originalUrl: string;
  posterUrl: string | null;
  logoUrl: string | null;
  backgroundUrl: string | null;
  releaseInfo: string | null;
  host: string;
  status: LinkRow["status"];
  statusDetail: string | null;
  httpStatus: number | null;
  inspectedAt: string | null;
  size: number | null;
  mime: string | null;
  rangeSupported: boolean | null;
  authRequired: boolean | null;
  filename: string | null;
  finalHost: string | null;
  hasHeaders: boolean;
  headerCount: number;
  proxyEnabled: boolean;
  exposeHeaders: boolean;
  playbackMode: ReturnType<typeof playbackModeOf>;
  needsProxy: boolean;
  transcodeStatus: LinkRow["transcodeStatus"] | null;
  transcodeReady: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * The public JSON shape of a link.
 *
 * Deliberately absent: encryptedHeaders, header values, normalizedUrlHash,
 * libraryId. Headers are never returned by any config API route.
 */
export function linkToDto(link: LinkRow): LinkDto {
  return {
    id: link.id,
    displayName: link.displayName,
    originalUrl: link.originalUrl,
    posterUrl: link.posterUrl ?? null,
    logoUrl: link.logoUrl ?? null,
    backgroundUrl: link.backgroundUrl ?? null,
    releaseInfo: link.releaseYear ? String(link.releaseYear) : null,
    host: link.host,
    status: link.status,
    statusDetail: link.statusDetail,
    httpStatus: link.httpStatus,
    inspectedAt: link.inspectedAt ? link.inspectedAt.toISOString() : null,
    size: link.size,
    mime: link.mime,
    rangeSupported: link.rangeSupported,
    authRequired: link.authRequired,
    filename: link.filename,
    finalHost: link.finalHost,
    hasHeaders: link.headerCount > 0,
    headerCount: link.headerCount,
    proxyEnabled: link.proxyEnabled,
    exposeHeaders: link.exposeHeaders,
    playbackMode: playbackModeOf(link),
    needsProxy: needsProxyOf(link),
    transcodeStatus: link.transcodeStatus ?? null,
    transcodeReady: link.transcodeStatus === "ready" && Boolean(link.transcodePlaybackUrl),
    createdAt: link.createdAt.toISOString(),
    updatedAt: link.updatedAt.toISOString(),
  };
}

export function statsToDto(stats: LibraryStats): LibraryStats {
  return stats;
}

export interface InspectionDto {
  status: InspectionResult["status"];
  statusDetail: string;
  httpStatus: number | null;
  finalHost: string | null;
  mime: string | null;
  size: number | null;
  rangeSupported: boolean | null;
  authRequired: boolean;
  filename: string | null;
  redirects: number;
  checkedWithHeaders: boolean;
  checkedAt: string;
}

export function inspectionToDto(result: InspectionResult): InspectionDto {
  return {
    status: result.status,
    statusDetail: result.statusDetail,
    httpStatus: result.httpStatus,
    finalHost: result.finalHost,
    mime: result.mime,
    size: result.size,
    rangeSupported: result.rangeSupported,
    authRequired: result.authRequired,
    filename: result.filename,
    redirects: result.redirects,
    checkedWithHeaders: result.checkedWithHeaders,
    checkedAt: result.checkedAt.toISOString(),
  };
}
