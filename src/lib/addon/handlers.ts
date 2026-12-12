import {
  AppError,
  DatabaseNotConfiguredError,
  HeaderDecryptionError,
  RateLimitError,
  isAppError,
} from "@/lib/errors";
import { CATALOG_ID, PAGE_SIZE } from "@/lib/constants";
import { hashToken, safeEqualHex } from "@/lib/token";
import { headersAad, decryptHeaders } from "@/lib/crypto/headers";
import type { Repository } from "@/lib/repository/interface";
import type { LinkRow } from "@/lib/types";
import { parseLinkId } from "@/lib/links";
import { findTmdbMovieMetadata } from "@/lib/tmdb";
// Original-source only: no external transcoding provider is called.
import type { AddonStream } from "@/lib/addon/builders";
import {
  buildCatalog,
  buildManifest,
  buildMeta,
  buildSeriesPlaylistCatalog,
  buildSeriesPlaylistMeta,
  buildStream,
  buildTitleAddInStream,
  DIRECTSTREAM_PLAYLIST_ID,
  parsePlaylistEpisode,
} from "@/lib/addon/builders";
import {
  buildZipSeriesCatalog,
  buildZipSeriesMeta,
  DIRECTSTREAM_ZIP_CATALOG_ID,
  isZipLink,
  parseZipSeriesEpisode,
  parseZipSeriesId,
  zipSavedHeaders,
  zipSeriesName,
} from "@/lib/addon/zip-series";
import { scanZipVideoEntries, ZipFormatError, ZipRangeUnsupportedError } from "@/lib/zip-video";
import { playbackModeOf } from "@/lib/links";
import { isPublicSharedToken, PUBLIC_SHARED_TOKEN } from "@/lib/public-shared";
import { addonHeaders, addonJson, addonNotFound } from "@/lib/addon/headers";
import { handlePlay } from "@/lib/addon/play";

export interface AddonRequestInput {
  token: string | null;
  path: string[];
  method: string;
  origin: string;
  repository: Repository | null;
  requestHeaders?: Headers;
}

function decodeSegment(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

async function authenticate(
  token: string | null,
  repository: Repository | null,
): Promise<{ id: string; tokenHash: string; publicShared: boolean } | null> {
  if (!repository) throw new DatabaseNotConfiguredError();
  if (!token || token.length === 0 || token.length > 256) return null;

  const digest = hashToken(token);

  if (isPublicSharedToken(token)) {
    const sharedDigest = hashToken(PUBLIC_SHARED_TOKEN);
    let shared = await repository.findLibraryByTokenHash(sharedDigest);
    if (!shared) {
      try {
        shared = await repository.createLibrary(sharedDigest);
      } catch {
        // Concurrent first use may have created the shared read-only library.
        shared = await repository.findLibraryByTokenHash(sharedDigest);
      }
    }
    if (!shared || !safeEqualHex(shared.tokenHash, sharedDigest)) return null;
    return { id: shared.id, tokenHash: shared.tokenHash, publicShared: true };
  }

  const library = await repository.findLibraryByTokenHash(digest);
  if (!library) return null;

  // Constant-time comparison of the stored digest and the presented digest.
  // A length mismatch is impossible here, but the check keeps the helper safe
  // if it is reused elsewhere.
  if (!safeEqualHex(library.tokenHash, digest)) return null;

  return { id: library.id, tokenHash: library.tokenHash, publicShared: false };
}

function methodNotAllowed(): Response {
  return addonJson({ error: "method_not_allowed" }, 405, { allow: "GET, HEAD, OPTIONS" });
}

function parseSkip(path: string[], catalogId = CATALOG_ID): number | null {
  if (path.length === 3 && path[2] === `${catalogId}.json`) return 0;
  if (path.length === 4 && path[2] === catalogId && path[3].endsWith(".json")) {
    const extra = path[3].slice(0, -5);
    const params = new URLSearchParams(extra);
    const raw = params.get("skip");
    if (!raw) return 0;
    const value = Number.parseInt(raw, 10);
    if (!Number.isFinite(value) || value < 0) return 0;
    return Math.min(value, 100_000);
  }
  return null;
}

function parsePlayId(value: string): string | null {
  const match =
    /^([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})(?:\.[a-z0-9]{1,8})?$/i.exec(
      value,
    );
  return match?.[1] ?? null;
}

function exposedHeadersFor(link: LinkRow, publicShared = false): Record<string, string> | undefined {
  if (publicShared || !link.exposeHeaders || link.headerCount === 0 || !link.encryptedHeaders) {
    return undefined;
  }
  try {
    return decryptHeaders(link.encryptedHeaders, headersAad(link.id));
  } catch {
    return undefined;
  }
}

function errorResponse(error: unknown): Response {
  if (error instanceof ZipRangeUnsupportedError) {
    return addonJson({ error: "zip_range_required", message: error.message }, 502);
  }

  if (error instanceof ZipFormatError) {
    return addonJson({ error: "zip_unsupported", message: error.message }, 422);
  }

  if (error instanceof RateLimitError) {
    return addonJson(
      { error: "rate_limited" },
      429,
      { "retry-after": String(error.retryAfterSeconds) },
    );
  }

  if (error instanceof HeaderDecryptionError) {
    return addonJson({ error: "stored_headers_unreadable" }, 500);
  }

  if (isAppError(error)) {
    return addonJson(
      {
        error: error.code,
        message: error.message,
        ...(error.diagnostics.length ? { diagnostics: error.diagnostics } : {}),
      },
      error.status,
    );
  }

  return addonJson({ error: "server_error" }, 500);
}

export async function handleAddonRequest(input: AddonRequestInput): Promise<Response> {
  const { token, method, origin, repository } = input;
  const path = input.path.map(decodeSegment);

  try {
    const library = await authenticate(token, repository);

    if (method === "OPTIONS") {
      if (!library) return addonNotFound();
      return new Response(null, {
        status: 204,
        headers: addonHeaders(),
      });
    }

    if (!library) return addonNotFound();
    if (path.some((segment) => segment === null)) return addonNotFound();

    const parts = path as string[];
    if (method !== "GET" && method !== "HEAD") return methodNotAllowed();

    if (parts.length === 1 && parts[0] === "manifest.json") {
      return addonJson(buildManifest(origin));
    }

    if (parts[0] === "catalog" && parts[1] === "movie") {
      const skip = parseSkip(parts);
      if (skip === null) return addonNotFound();

      const { links } = await repository!.listLinks(library.id, {
        limit: PAGE_SIZE,
        offset: skip,
      });
      return addonJson(buildCatalog(links, origin));
    }

    if (parts[0] === "catalog" && parts[1] === "series" && parts[2] === `${DIRECTSTREAM_ZIP_CATALOG_ID}.json`) {
      const { links } = await repository!.listLinks(library.id, { limit: 100, offset: 0, sort: "oldest" });
      return addonJson(await buildZipSeriesCatalog(links, origin));
    }

    if (parts[0] === "catalog" && parts[1] === "series") {
      const skip = parseSkip(parts, DIRECTSTREAM_PLAYLIST_ID);
      if (skip === null) return addonNotFound();
      if (skip > 0) return addonJson({ metas: [] });

      // A single playlist needs all saved sources, then pagination applies to episodes inside it.
      const { links } = await repository!.listLinks(library.id, {
        limit: 100,
        offset: 0,
        sort: "oldest",
      });
      return addonJson(buildSeriesPlaylistCatalog(links, origin));
    }

    if (parts[0] === "meta" && parts[1] === "movie" && parts.length === 3) {
      const id = parseLinkId(parts[2]);
      if (!id) return addonNotFound();
      const link = await repository!.getLink(library.id, id);
      if (!link) return addonNotFound();
      const metadata = await findTmdbMovieMetadata(link.displayName);
      return addonJson(buildMeta(link, origin, metadata));
    }

    if (parts[0] === "meta" && parts[1] === "series" && parts.length === 3) {
      const zipSeries = parseZipSeriesId(parts[2]);
      if (zipSeries) {
        const link = await repository!.getLink(library.id, zipSeries.linkId);
        if (!link || !isZipLink(link)) return addonNotFound();
        return addonJson(await buildZipSeriesMeta(link, origin));
      }
    }

    if (
      parts[0] === "meta" &&
      parts[1] === "series" &&
      parts.length === 3 &&
      parts[2] === `${DIRECTSTREAM_PLAYLIST_ID}.json`
    ) {
      const { links } = await repository!.listLinks(library.id, {
        limit: 100,
        offset: 0,
        sort: "oldest",
      });
      return addonJson(buildSeriesPlaylistMeta(links, origin));
    }

    if (
      parts[0] === "stream" &&
      (parts[1] === "movie" || parts[1] === "series") &&
      parts.length === 3
    ) {
      const targetType = parts[1];
      const rawRequestedId = parts[2];
      const requestedId = rawRequestedId.endsWith(".json")
        ? rawRequestedId.slice(0, -5)
        : rawRequestedId;

      // Preserve the original DirectStream catalog source for saved movie links.
      if (targetType === "movie") {
        const id = parseLinkId(rawRequestedId);
        if (id) {
          const storedLink = await repository!.getLink(library.id, id);
          if (!storedLink) return addonNotFound();
          return addonJson(
            buildStream(storedLink, {
              origin,
              token: token as string,
              exposedHeaders: exposedHeadersFor(storedLink, isPublicSharedToken(token)),
            }),
          );
        }
      }

      // DirectStream ZIP exposes each archived episode without extracting/downloading the pack.
      const zipEpisode = targetType === "series" ? parseZipSeriesEpisode(requestedId) : null;
      if (zipEpisode !== null) {
        const link = await repository!.getLink(library.id, zipEpisode.linkId);
        if (!link || !isZipLink(link)) return addonNotFound();

        const entries = await scanZipVideoEntries(link.originalUrl, await zipSavedHeaders(link));
        const entry = entries.find(
          (item) => item.season === zipEpisode.season && item.episode === zipEpisode.episode,
        );
        if (!entry) return addonNotFound();

        const seriesName = zipSeriesName(link);
        const episodeTitle = `${seriesName} · ${entry.title || `Episode ${zipEpisode.episode}`}`;
        const rendered = buildStream(
          {
            ...link,
            displayName: episodeTitle,
            originalUrl: entry.baseName,
            proxyEnabled: false,
            exposeHeaders: false,
            size: entry.uncompressedSize,
            mime: null,
            filename: entry.baseName,
          },
          { origin, token: token as string },
        );
        const source = rendered.streams[0];
        if (!source) return addonNotFound();

        source.name = episodeTitle;
        source.title = episodeTitle;
        source.url =
          `${origin.replace(/\/$/, "")}/${encodeURIComponent(token as string)}` +
          `/zip-play/${encodeURIComponent(link.id)}/${zipEpisode.season}/${zipEpisode.episode}`;
        source.description = [
          source.description,
          `DirectStream ZIP · episode ${zipEpisode.episode} · individual episode streaming`,
        ].filter(Boolean).join("\n");
        source.behaviorHints = {
          ...(source.behaviorHints ?? {}),
          filename: entry.baseName,
          videoSize: entry.uncompressedSize,
        };
        return addonJson({ streams: rendered.streams });
      }

      // DirectStream Playlist exposes each saved link as an ordered series episode.
      const playlistEpisode = targetType === "series" ? parsePlaylistEpisode(requestedId) : null;
      if (playlistEpisode !== null) {
        const { links } = await repository!.listLinks(library.id, {
          limit: 100,
          offset: 0,
          sort: "oldest",
        });
        const playlistLinks = links.filter((link) => isZipLink(link) || playbackModeOf(link) !== "inspect_only");
        const savedLink = playlistLinks[playlistEpisode - 1];
        if (!savedLink) return addonNotFound();

        return addonJson(
          buildStream(savedLink, {
            origin,
            token: token as string,
            exposedHeaders: exposedHeadersFor(savedLink, isPublicSharedToken(token)),
          }),
        );
      }

      // Inject an Add Direct Link source into an existing Nuvio title/episode.
      // Streams already attached to this exact title are returned first.
      const titleStreams = await repository!.listTitleStreams(
        library.id,
        targetType,
        requestedId,
      );
      const renderedStreams: AddonStream[] = titleStreams.flatMap((link) =>
        buildStream(link, {
          origin,
          token: token as string,
          exposedHeaders: exposedHeadersFor(link, isPublicSharedToken(token)),
        }).streams,
      );

      if (!isPublicSharedToken(token)) {
        renderedStreams.push(
          buildTitleAddInStream({
            origin,
            token: token as string,
            type: targetType,
            id: requestedId,
          }),
        );
      }

      return addonJson({ streams: renderedStreams });
    }

    if (parts[0] === "play" && parts.length === 2) {
      const id = parsePlayId(parts[1]);
      if (!id) return addonNotFound();

      const link = await repository!.getLink(library.id, id);
      if (!link || !link.proxyEnabled) return addonNotFound();

      return handlePlay({
        repository: repository!,
        link,
        method: method === "HEAD" ? "HEAD" : "GET",
        requestHeaders: input.requestHeaders ?? new Headers(),
      });
    }

    return addonNotFound();
  } catch (error) {
    if (error instanceof DatabaseNotConfiguredError) {
      return errorResponse(error);
    }
    if (error instanceof AppError) {
      return errorResponse(error);
    }
    return errorResponse(error);
  }
}
