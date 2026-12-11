import { addonHeaders, addonJson, addonNotFound } from "@/lib/addon/headers";
import { headersAad, decryptHeaders } from "@/lib/crypto/headers";
import type { Repository } from "@/lib/repository/interface";
import type { LinkRow } from "@/lib/types";
import { hostForLog, logInfo, logWarn } from "@/lib/logger";
import { Readable } from "node:stream";
import {
  parseZipOutputRange,
  scanZipVideoEntries,
  zipEpisodeMimeType,
  zipOutputStream,
} from "@/lib/zip-video";

function safeInlineFilename(value: string): string {
  const base = value.replace(/\\/g, "/").split("/").pop() ?? "episode";
  return base.replace(/[\r\n"\\]/g, "_").replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 180) || "episode";
}

function safeError(error: unknown): string {
  const name = error instanceof Error ? error.name : "UnknownError";
  return name.replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 80);
}

export async function handleZipPlay(options: {
  repository: Repository;
  link: LinkRow;
  seasonNumber: number;
  episodeNumber: number;
  method: "GET" | "HEAD";
  requestHeaders: Headers;
}): Promise<Response> {
  const { repository, link, seasonNumber, episodeNumber, method, requestHeaders } = options;

  const limit = await repository.consumeRateLimit(`zip-proxy:${link.libraryId}`, 1_000, 300);
  if (!limit.allowed) {
    return addonJson(
      { error: "rate_limited" },
      429,
      { "retry-after": String(Math.max(1, Math.ceil(limit.retryAfterSeconds))) },
    );
  }

  let storedHeaders: Record<string, string> = {};
  if (link.headerCount > 0) {
    try {
      storedHeaders = link.encryptedHeaders
        ? decryptHeaders(link.encryptedHeaders, headersAad(link.id))
        : {};
    } catch {
      return addonJson({ error: "stored_headers_unreadable" }, 502);
    }
  }

  try {
    const entries = await scanZipVideoEntries(link.originalUrl, storedHeaders);
    const entry = entries.find(
      (item) => item.season === seasonNumber && item.episode === episodeNumber,
    );
    if (!entry) return addonNotFound();

    const size = entry.uncompressedSize;
    const requestedRange = requestHeaders.get("range");
    const range = parseZipOutputRange(requestedRange, size);
    if (range === "invalid") {
      const headers = addonHeaders({
        "content-range": `bytes */${size}`,
        "accept-ranges": "bytes",
      });
      return new Response(JSON.stringify({ error: "range_not_satisfiable" }), { status: 416, headers });
    }

    const start = range?.start ?? 0;
    const end = range?.end ?? size - 1;
    const contentLength = range ? range.length : size;
    const partial = range !== null;
    const headers = addonHeaders({
      "content-type": zipEpisodeMimeType(entry.baseName),
      "content-length": String(contentLength),
      "accept-ranges": "bytes",
      "content-disposition": `inline; filename="${safeInlineFilename(entry.baseName)}"`,
      "cache-control": "private, no-store",
      "referrer-policy": "no-referrer",
      ...(partial ? { "content-range": `bytes ${start}-${end}/${size}` } : {}),
    });

    logInfo("zip.episode.stream", {
      host: hostForLog(link.originalUrl),
      episode: episodeNumber,
      method: entry.method,
      range: Boolean(requestedRange),
      partial,
    });

    if (method === "HEAD") return new Response(null, { status: partial ? 206 : 200, headers });

    const source = zipOutputStream(link.originalUrl, storedHeaders, entry, {
      start,
      end,
      length: contentLength,
      partial,
    });
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      source.destroy();
    };
    source.once("end", close);
    source.once("error", (error) => {
      logWarn("zip.episode.stream_failed", { reason: safeError(error) });
      close();
    });
    source.once("close", close);

    const body = Readable.toWeb(source) as ReadableStream<Uint8Array>;
    return new Response(body, { status: partial ? 206 : 200, headers });
  } catch (error) {
    logWarn("zip.episode.failed", { host: hostForLog(link.originalUrl), reason: safeError(error) });
    return addonJson({ error: "zip_episode_unavailable" }, 502);
  }
}
