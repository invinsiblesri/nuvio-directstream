import { BlockedUrlError, UpstreamError } from "@/lib/errors";
import { INSPECT_BODY_CAP_BYTES } from "@/lib/constants";
import { extensionOf, filenameFromContentDisposition } from "@/lib/url";
import { hostForLog, logInfo } from "@/lib/logger";
import { readCapped, safeRequest, type SafeResponse } from "@/lib/http";
import type { InspectionResult, LinkStatus } from "@/lib/types";

const HLS_MIME = /(?:mpegurl|vnd\.apple\.mpegurl)/i;
const DASH_MIME = /(?:dash\+xml)/i;

const VIDEO_EXTENSIONS = new Set(["mp4", "m4v", "mkv", "webm", "mov", "avi", "wmv", "flv", "ts", "m2ts"]);
const AUDIO_EXTENSIONS = new Set(["mp3", "m4a", "aac", "flac", "ogg", "opus", "wav"]);
const PLAYLIST_EXTENSIONS = new Set(["m3u8", "mpd"]);
const ZIP_MIME_TYPES = new Set(["application/zip", "application/x-zip-compressed", "multipart/x-zip", "application/x-zip"]);

interface InspectInput {
  url: string;
  headers?: Record<string, string>;
}

function parseContentRange(value: string | undefined): number | null {
  if (!value) return null;
  const match = /bytes\s+\d+-\d+\/(\d+|\*)/i.exec(value);
  if (!match || match[1] === "*") return null;
  const total = Number(match[1]);
  return Number.isSafeInteger(total) && total >= 0 ? total : null;
}

function parseLength(value: string | undefined): number | null {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

function mimeOf(headers: Record<string, string>): string | null {
  const raw = headers["content-type"];
  if (!raw) return null;
  const value = raw.split(";")[0]?.trim().toLowerCase();
  return value || null;
}

function filenameOf(headers: Record<string, string>, url: URL): string | null {
  const fromHeader = filenameFromContentDisposition(headers["content-disposition"] ?? null);
  if (fromHeader) return fromHeader;

  const last = url.pathname.split("/").filter(Boolean).at(-1);
  if (!last) return null;
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

function classify(
  response: SafeResponse,
  checkedWithHeaders: boolean,
): InspectionResult {
  const headers = response.headers;
  const status = response.status;
  const mime = mimeOf(headers);
  const extension = extensionOf(response.finalUrl);
  const filename = filenameOf(headers, response.finalUrl);
  const contentRange = headers["content-range"];
  const size = parseContentRange(contentRange) ?? parseLength(headers["content-length"]);
  const rangeSupported = /bytes/i.test(headers["accept-ranges"] ?? "") || Boolean(contentRange);
  const wwwAuthenticate = headers["www-authenticate"];
  const authRequired = status === 401 || (status === 403 && Boolean(wwwAuthenticate));

  const base = {
    httpStatus: status,
    finalHost: response.finalUrl.host,
    mime,
    size,
    rangeSupported,
    authRequired,
    filename,
    redirects: response.redirects,
    checkedWithHeaders,
    checkedAt: new Date(),
  } satisfies Omit<InspectionResult, "status" | "statusDetail">;

  if (authRequired) {
    return {
      ...base,
      status: "auth_required",
      statusDetail: checkedWithHeaders
        ? "The origin rejected the saved request headers. Update them or check whether the link expired."
        : "The origin requires authentication. Add request headers, or enable the compatibility proxy.",
    };
  }

  if (status === 404 || status === 410) {
    return {
      ...base,
      status: "expired",
      statusDetail: `The origin returned HTTP ${status}. The link may have expired.`,
    };
  }

  if (status === 403) {
    return {
      ...base,
      status: "unreachable",
      statusDetail: "The origin refused the request with HTTP 403 and did not advertise an authentication challenge.",
    };
  }

  if (status === 429) {
    return {
      ...base,
      status: "unreachable",
      statusDetail: "The origin is rate-limiting requests right now (HTTP 429).",
    };
  }

  if (status >= 500) {
    return {
      ...base,
      status: "unreachable",
      statusDetail: `The origin returned a server error (HTTP ${status}).`,
    };
  }

  if (status < 200 || status >= 300) {
    return {
      ...base,
      status: "unreachable",
      statusDetail: `The origin returned an unexpected HTTP status (${status}).`,
    };
  }

  if (status === 204) {
    return {
      ...base,
      status: "unknown",
      statusDetail: "The origin returned HTTP 204 with no content.",
    };
  }

  // ZIP season packs aren't passed to Nuvio as archives. DirectStream scans
  // only the ZIP directory at playback and exposes supported individual video
  // entries; it doesn't claim that every archive contains playable episodes.
  const zipLike =
    (mime !== null && (ZIP_MIME_TYPES.has(mime) || mime.includes("zip"))) ||
    extension === "zip" ||
    (filename?.toLowerCase().endsWith(".zip") ?? false);

  if (zipLike) {
    return {
      ...base,
      status: "possibly_compatible",
      statusDetail:
        "ZIP archive detected. DirectStream can list individually stored or DEFLATE video entries with valid episode names; inner codecs, episode matching, and playback aren’t verified yet.",
    };
  }

  // HLS and DASH are playlists, not media files. We deliberately do not claim
  // player support: that depends on the Nuvio build and the stream contents.
  const playlistLike =
    (mime && (HLS_MIME.test(mime) || DASH_MIME.test(mime))) ||
    PLAYLIST_EXTENSIONS.has(extension);

  if (playlistLike) {
    const kind = extension === "mpd" || (mime && DASH_MIME.test(mime)) ? "DASH" : "HLS";
    return {
      ...base,
      status: "possibly_compatible",
      statusDetail: `${kind} playlist detected. Player support is unverified.`,
    };
  }

  if (mime?.startsWith("video/")) {
    if (size === 0) {
      return {
        ...base,
        status: "unsupported",
        statusDetail: "The origin reports a zero-byte video file.",
      };
    }
    return {
      ...base,
      status: "ready",
      statusDetail: "The origin returned a video media type. Codecs, audio tracks, and subtitles were not inspected.",
    };
  }

  if (mime?.startsWith("audio/")) {
    return {
      ...base,
      status: "possibly_compatible",
      statusDetail: "Audio-only media detected. Movie player support is unverified.",
    };
  }

  if (mime?.startsWith("text/") || mime === "application/xhtml+xml") {
    return {
      ...base,
      status: "unsupported",
      statusDetail: "The origin returned a web page or text document, not a media file.",
    };
  }

  if (
    mime === "application/pdf" ||
    mime === "application/zip" ||
    mime?.startsWith("image/")
  ) {
    return {
      ...base,
      status: "unsupported",
      statusDetail: `The origin returned ${mime}, which is not a playable media type.`,
    };
  }

  if (VIDEO_EXTENSIONS.has(extension)) {
    return {
      ...base,
      status: "possibly_compatible",
      statusDetail:
        "The file extension looks like video, but the origin did not declare a video media type. The extension is only a hint.",
    };
  }

  if (AUDIO_EXTENSIONS.has(extension)) {
    return {
      ...base,
      status: "possibly_compatible",
      statusDetail:
        "The file extension looks like audio, but the origin did not declare an audio media type. The extension is only a hint.",
    };
  }

  if (mime === "application/octet-stream" || mime === null) {
    return {
      ...base,
      status: "unknown",
      statusDetail:
        "The origin returned HTTP 200 but did not identify a playable media type. Codec support is unknown.",
    };
  }

  return {
    ...base,
    status: "unknown",
    statusDetail: `The origin returned ${mime}. Nuvio playback support is unverified.`,
  };
}

function shouldFallbackToGet(response: SafeResponse): boolean {
  const status = response.status;
  if ([400, 403, 405, 501].includes(status)) return true;
  if (status < 200 || status >= 300) return false;

  const headers = response.headers;
  const useful =
    headers["content-type"] ||
    headers["content-length"] ||
    headers["content-range"] ||
    headers["accept-ranges"] ||
    headers["content-disposition"];

  return !useful;
}

function unreachable(detail: string, checkedWithHeaders: boolean, httpStatus: number | null = null): InspectionResult {
  return {
    status: "unreachable",
    statusDetail: detail,
    httpStatus,
    finalHost: null,
    mime: null,
    size: null,
    rangeSupported: null,
    authRequired: false,
    filename: null,
    redirects: 0,
    checkedWithHeaders,
    checkedAt: new Date(),
  };
}

/**
 * Inspect a direct media URL with a HEAD request and, when needed, a small
 * ranged GET. The GET is capped and aborted so inspection cannot download a
 * whole movie.
 */
export async function inspectUrl(input: InspectInput): Promise<InspectionResult> {
  const headers = input.headers ?? {};
  const checkedWithHeaders = Object.keys(headers).length > 0;
  let headResponse: SafeResponse | null = null;

  try {
    headResponse = await safeRequest(input.url, {
      method: "HEAD",
      headers,
      connectTimeoutMs: 8_000,
      headersTimeoutMs: 12_000,
      totalTimeoutMs: 20_000,
    });

    if (!shouldFallbackToGet(headResponse)) {
      const result = classify(headResponse, checkedWithHeaders);
      logInfo("inspection.complete", {
        host: hostForLog(headResponse.finalUrl.toString()),
        status: result.status,
        httpStatus: result.httpStatus,
        redirects: result.redirects,
        withHeaders: checkedWithHeaders,
      });
      return result;
    }
  } catch (error) {
    if (error instanceof BlockedUrlError) throw error;
    if (!(error instanceof UpstreamError)) throw error;
    // A failed HEAD is often a server that blocks HEAD. Try the ranged GET.
  } finally {
    headResponse?.close();
  }

  try {
    const getResponse = await safeRequest(input.url, {
      method: "GET",
      headers: { ...headers, range: `bytes=0-${INSPECT_BODY_CAP_BYTES - 1}` },
      connectTimeoutMs: 8_000,
      headersTimeoutMs: 12_000,
      bodyTimeoutMs: 15_000,
      totalTimeoutMs: 25_000,
    });

    await readCapped(getResponse.body, INSPECT_BODY_CAP_BYTES);
    const result = classify(getResponse, checkedWithHeaders);
    getResponse.close();

    logInfo("inspection.complete", {
      host: hostForLog(getResponse.finalUrl.toString()),
      status: result.status,
      httpStatus: result.httpStatus,
      redirects: result.redirects,
      withHeaders: checkedWithHeaders,
    });

    return result;
  } catch (error) {
    if (error instanceof BlockedUrlError) throw error;

    if (headResponse) {
      const result = classify(headResponse, checkedWithHeaders);
      return result;
    }

    if (error instanceof UpstreamError) {
      return unreachable(
        error.status === 504
          ? "The origin did not respond in time."
          : "The origin could not be reached.",
        checkedWithHeaders,
      );
    }

    return unreachable("Inspection failed for an unknown reason.", checkedWithHeaders);
  }
}

export function detailForStatus(status: LinkStatus): string {
  switch (status) {
    case "ready":
      return "The origin returned a video media type.";
    case "possibly_compatible":
      return "Playback support is unverified.";
    case "auth_required":
      return "Authentication is required.";
    case "unsupported":
      return "The origin did not return a playable media type.";
    case "expired":
      return "The link may have expired.";
    case "unreachable":
      return "The origin could not be reached.";
    default:
      return "Not enough information to classify this link.";
  }
}
