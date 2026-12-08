import { Readable } from "node:stream";
import { BlockedUrlError, UpstreamError } from "@/lib/errors";
import { headersAad, decryptHeaders } from "@/lib/crypto/headers";
import { safeRequest } from "@/lib/http";
import { hostForLog, logInfo, logWarn } from "@/lib/logger";
import type { Repository } from "@/lib/repository/interface";
import type { LinkRow } from "@/lib/types";
import { addonHeaders, addonJson } from "@/lib/addon/headers";

const FORWARDED_RESPONSE_HEADERS = [
  "content-type",
  "content-length",
  "content-range",
  "accept-ranges",
  "content-disposition",
  "content-encoding",
  "etag",
  "last-modified",
  "expires",
  "vary",
];

function proxyTimeoutMs(): number {
  const parsed = Number(process.env.PROXY_TIMEOUT_MS);
  if (!Number.isFinite(parsed) || parsed <= 0) return 280_000;
  return Math.min(Math.max(Math.floor(parsed), 10_000), 900_000);
}

/**
 * Compatibility proxy.
 *
 * Security properties:
 *   - the media URL comes from the saved row, never from a query parameter
 *   - the link must belong to the token's library
 *   - stored headers are decrypted only here, server-side
 *   - the SSRF guard runs on the original request and every redirect
 *   - only Range/If-Range/Accept are forwarded from the player
 *   - response headers are allow-listed; Set-Cookie/WWW-Authenticate are dropped
 */
export async function handlePlay(options: {
  repository: Repository;
  link: LinkRow;
  method: "GET" | "HEAD";
  requestHeaders: Headers;
}): Promise<Response> {
  const { repository, link, method, requestHeaders } = options;

  const limit = await repository.consumeRateLimit(`proxy:${link.libraryId}`, 1000, 300);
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
      logWarn("proxy.headers_unreadable", { host: hostForLog(link.originalUrl) });
      return addonJson({ error: "stored_headers_unreadable" }, 502);
    }
  }

  const originHeaders: Record<string, string> = { ...storedHeaders };
  const range = requestHeaders.get("range");
  const ifRange = requestHeaders.get("if-range");
  const accept = requestHeaders.get("accept");

  if (range) originHeaders.range = range;
  if (ifRange) originHeaders["if-range"] = ifRange;
  if (accept && !originHeaders.accept) originHeaders.accept = accept;

  let upstream;
  try {
    upstream = await safeRequest(link.originalUrl, {
      method,
      headers: originHeaders,
      connectTimeoutMs: 8_000,
      headersTimeoutMs: 15_000,
      bodyTimeoutMs: 30_000,
      totalTimeoutMs: proxyTimeoutMs(),
    });
  } catch (error) {
    if (error instanceof BlockedUrlError) {
      logWarn("proxy.blocked", { host: hostForLog(link.originalUrl) });
      return addonJson({ error: "origin_blocked" }, 502);
    }
    if (error instanceof UpstreamError) {
      return addonJson(
        { error: error.status === 504 ? "origin_timeout" : "origin_unreachable" },
        error.status,
      );
    }
    return addonJson({ error: "origin_unreachable" }, 502);
  }

  const status = upstream.status;
  if (![200, 206, 416].includes(status)) {
    upstream.close();
    return addonJson({ error: "origin_error" }, 502, {
      "x-origin-status": String(status),
    });
  }

  const headers = addonHeaders();
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = upstream.headers[name];
    if (value !== undefined) headers.set(name, value);
  }
  headers.set("cache-control", "private, no-store");
  headers.set("referrer-policy", "no-referrer");

  logInfo("proxy.stream", {
    host: hostForLog(link.originalUrl),
    status,
    range: Boolean(range),
    redirects: upstream.redirects,
  });

  if (method === "HEAD") {
    upstream.close();
    return new Response(null, { status, headers });
  }

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    upstream.close();
  };

  upstream.body.once("end", close);
  upstream.body.once("error", close);
  upstream.body.once("close", close);

  const body = Readable.toWeb(upstream.body) as ReadableStream<Uint8Array>;
  return new Response(body, { status, headers });
}
