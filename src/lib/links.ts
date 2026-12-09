import { randomUUID } from "node:crypto";
import {
  BlockedUrlError,
  DuplicateLinkError,
  HeaderDecryptionError,
  ValidationError,
} from "@/lib/errors";
import { headersAad, decryptHeaders, encryptHeaders } from "@/lib/crypto/headers";
import { sanitizeRequestHeaders } from "@/lib/headers-policy";
import { inspectUrl } from "@/lib/inspect";
import { hostForLog, logInfo, logWarn } from "@/lib/logger";
import type { Repository } from "@/lib/repository/interface";
import { parseReleaseName, shortenReleaseName } from "@/lib/release-name";
import { findTmdbMovieMetadata } from "@/lib/tmdb";
import { ensureCloudflareTranscode } from "@/lib/transcode";
import type {
  AddLinkInput,
  InspectionResult,
  LinkRow,
  UpdateLinkInput,
} from "@/lib/types";
import {
  deriveDisplayName,
  normalizeUrlForHash,
  parseMediaUrl,
  sanitizeDisplayName,
} from "@/lib/url";

export function playbackModeOf(link: Pick<LinkRow, "headerCount" | "proxyEnabled" | "exposeHeaders">) {
  if (link.headerCount === 0) return "direct" as const;
  if (link.proxyEnabled) return "proxy" as const;
  if (link.exposeHeaders) return "player_headers" as const;
  return "inspect_only" as const;
}

export function needsProxyOf(link: Pick<LinkRow, "headerCount" | "proxyEnabled" | "exposeHeaders">) {
  return link.headerCount > 0 && !link.proxyEnabled && !link.exposeHeaders;
}

function decryptLinkHeaders(link: LinkRow): Record<string, string> {
  if (!link.encryptedHeaders) return {};
  return decryptHeaders(link.encryptedHeaders, headersAad(link.id));
}

export async function addLink(
  repository: Repository,
  libraryId: string,
  input: AddLinkInput,
): Promise<LinkRow> {
  const { url, hash } = normalizeUrlForHash(input.url);

  const duplicate = await repository.findLinkByUrlHash(libraryId, hash);
  if (duplicate) throw new DuplicateLinkError();

  const headers = sanitizeRequestHeaders(input.headers);
  const headerCount = Object.keys(headers).length;

  if (input.exposeHeaders && headerCount === 0) {
    throw new ValidationError("Add at least one request header before enabling player headers.");
  }
  if (input.proxyEnabled && input.exposeHeaders) {
    throw new ValidationError(
      "Choose one playback mode: the compatibility proxy or sending headers to the player.",
    );
  }

  const id = randomUUID();
  const encryptedHeaders = headerCount
    ? encryptHeaders(headers, headersAad(id))
    : null;

  // Security: the guard runs before inspection. A private/loopback URL is
  // rejected here, before any bytes are written to the database.
  const inspection = await inspectUrl({ url: url.toString(), headers });

  const rawDisplayName = sanitizeDisplayName(
    input.displayName || deriveDisplayName(url, inspection.filename),
  );
  const fallbackName = sanitizeDisplayName(shortenReleaseName(rawDisplayName));
  const release = parseReleaseName(rawDisplayName);
  const tmdb = await findTmdbMovieMetadata(rawDisplayName);

  const displayName = sanitizeDisplayName(tmdb?.name ?? fallbackName);

  const row = await repository.createLink({
    id,
    libraryId,
    originalUrl: url.toString(),
    normalizedUrlHash: hash,
    displayName: displayName || "Untitled link",
    host: url.host,
    status: inspection.status,
    statusDetail: inspection.statusDetail,
    httpStatus: inspection.httpStatus,
    inspectedAt: inspection.checkedAt,
    size: inspection.size,
    mime: inspection.mime,
    rangeSupported: inspection.rangeSupported,
    authRequired: inspection.authRequired,
    filename: inspection.filename,
    finalHost: inspection.finalHost,
    encryptedHeaders,
    headerCount,
    proxyEnabled: Boolean(input.proxyEnabled),
    exposeHeaders: Boolean(input.exposeHeaders),
    posterUrl: tmdb?.posterUrl ?? null,
    logoUrl: tmdb?.logoUrl ?? null,
    backgroundUrl: tmdb?.backgroundUrl ?? null,
    releaseYear: tmdb?.year ?? release.year,
  });

  logInfo("link.added", {
    host: hostForLog(url.toString()),
    status: row.status,
    headers: headerCount,
    proxy: row.proxyEnabled,
  });

  return ensureCloudflareTranscode(repository, row);
}

export async function addOrReuseLink(
  repository: Repository,
  libraryId: string,
  input: AddLinkInput,
): Promise<{ link: LinkRow; reused: boolean }> {
  const { hash } = normalizeUrlForHash(input.url);
  const existing = await repository.findLinkByUrlHash(libraryId, hash);
  if (existing) return { link: await ensureCloudflareTranscode(repository, existing), reused: true };

  try {
    const link = await addLink(repository, libraryId, input);
    return { link, reused: false };
  } catch (error) {
    if (!(error instanceof DuplicateLinkError)) throw error;
    const raced = await repository.findLinkByUrlHash(libraryId, hash);
    if (raced) return { link: raced, reused: true };
    throw error;
  }
}

export async function inspectSavedLink(
  repository: Repository,
  link: LinkRow,
): Promise<LinkRow> {
  let headers: Record<string, string>;
  try {
    headers = decryptLinkHeaders(link);
  } catch (error) {
    if (error instanceof HeaderDecryptionError) throw error;
    throw new HeaderDecryptionError();
  }

  let inspection: InspectionResult;
  try {
    inspection = await inspectUrl({ url: link.originalUrl, headers });
  } catch (error) {
    if (error instanceof BlockedUrlError) {
      logWarn("link.blocked_on_reinspect", {
        host: hostForLog(link.originalUrl),
        reason: error.message,
      });
      inspection = {
        status: "unreachable",
        statusDetail: "The URL now resolves to a blocked private or reserved address.",
        httpStatus: null,
        finalHost: null,
        mime: null,
        size: null,
        rangeSupported: null,
        authRequired: false,
        filename: null,
        redirects: 0,
        checkedWithHeaders: Object.keys(headers).length > 0,
        checkedAt: new Date(),
      };
    } else {
      throw error;
    }
  }

  const tmdb = await findTmdbMovieMetadata(link.displayName);
  const release = parseReleaseName(link.displayName);
  const cleanedName = sanitizeDisplayName(
    tmdb?.name ?? shortenReleaseName(link.displayName),
  );
  const updated = await repository.updateLink(link.libraryId, link.id, {
    displayName: cleanedName || link.displayName,
    ...(tmdb?.posterUrl ? { posterUrl: tmdb.posterUrl } : {}),
    ...(tmdb?.logoUrl ? { logoUrl: tmdb.logoUrl } : {}),
    ...(tmdb?.backgroundUrl ? { backgroundUrl: tmdb.backgroundUrl } : {}),
    releaseYear: tmdb?.year ?? release.year ?? link.releaseYear ?? null,
    status: inspection.status,
    statusDetail: inspection.statusDetail,
    httpStatus: inspection.httpStatus,
    inspectedAt: inspection.checkedAt,
    size: inspection.size,
    mime: inspection.mime,
    rangeSupported: inspection.rangeSupported,
    authRequired: inspection.authRequired,
    filename: inspection.filename,
    finalHost: inspection.finalHost,
  });

  if (!updated) throw new ValidationError("The link no longer exists.");
  return ensureCloudflareTranscode(repository, updated);
}

export async function updateSavedLink(
  repository: Repository,
  libraryId: string,
  id: string,
  input: UpdateLinkInput,
): Promise<LinkRow | null> {
  const existing = await repository.getLink(libraryId, id);
  if (!existing) return null;

  const patch: Parameters<Repository["updateLink"]>[2] = {};
  let headersChanged = false;
  let urlChanged = false;

  if (input.url !== undefined) {
    const { url, hash } = normalizeUrlForHash(input.url);
    if (hash !== existing.normalizedUrlHash) {
      const duplicate = await repository.findLinkByUrlHash(libraryId, hash);
      if (duplicate && duplicate.id !== existing.id) throw new DuplicateLinkError();
      patch.originalUrl = url.toString();
      patch.normalizedUrlHash = hash;
      patch.host = url.host;
      urlChanged = true;
    }
  }

  if (input.displayName !== undefined) {
    const name = sanitizeDisplayName(input.displayName);
    if (!name) throw new ValidationError("The display name cannot be empty.");
    patch.displayName = name;
  }

  let headerCount = existing.headerCount;

  if (input.headers !== undefined) {
    headersChanged = true;
    if (input.headers === null) {
      patch.encryptedHeaders = null;
      patch.headerCount = 0;
      patch.exposeHeaders = false;
      headerCount = 0;
    } else {
      const headers = sanitizeRequestHeaders(input.headers);
      headerCount = Object.keys(headers).length;
      patch.encryptedHeaders = headerCount
        ? encryptHeaders(headers, headersAad(existing.id))
        : null;
      patch.headerCount = headerCount;
      if (headerCount === 0) patch.exposeHeaders = false;
    }
  }

  if (input.proxyEnabled !== undefined) patch.proxyEnabled = input.proxyEnabled;
  if (input.exposeHeaders !== undefined) patch.exposeHeaders = input.exposeHeaders;

  if (input.proxyEnabled === true && input.exposeHeaders === true) {
    throw new ValidationError(
      "Choose one playback mode: the compatibility proxy or sending headers to the player.",
    );
  }

  // Enabling the proxy makes exposing headers pointless, and exposing headers
  // makes the proxy pointless. If the user turns one on, turn the other off.
  if (input.proxyEnabled === true) patch.exposeHeaders = false;
  if (input.exposeHeaders === true) patch.proxyEnabled = false;

  const finalExpose =
    patch.exposeHeaders !== undefined ? patch.exposeHeaders : existing.exposeHeaders;

  if (finalExpose && headerCount === 0) {
    throw new ValidationError("Add at least one request header before enabling player headers.");
  }

  if (headersChanged || urlChanged) {
    patch.transcodeProvider = null;
    patch.transcodeVideoId = null;
    patch.transcodeStatus = null;
    patch.transcodePlaybackUrl = null;
    patch.transcodeError = null;
    patch.transcodeUpdatedAt = null;
  }

  const updated = await repository.updateLink(libraryId, id, patch);
  if (!updated) return null;

  if (headersChanged || urlChanged) {
    return inspectSavedLink(repository, updated);
  }

  return updated;
}

export async function deleteSavedLink(
  repository: Repository,
  libraryId: string,
  id: string,
): Promise<boolean> {
  return repository.deleteLink(libraryId, id);
}

export function parseLinkId(value: string): string | null {
  const cleaned = value.endsWith(".json") ? value.slice(0, -5) : value;
  const decoded = (() => {
    try {
      return decodeURIComponent(cleaned);
    } catch {
      return cleaned;
    }
  })();
  if (!decoded.startsWith("directstream:")) return null;
  const id = decoded.slice("directstream:".length);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return null;
  }
  return id;
}

export function directStreamId(linkId: string): string {
  return `directstream:${linkId}`;
}

export function parsedUrlForDisplay(raw: string): URL {
  return parseMediaUrl(raw);
}
