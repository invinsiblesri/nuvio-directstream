import type { IncomingHttpHeaders } from "node:http";
import type { Readable } from "node:stream";
import { Agent, request } from "undici";
import { BlockedUrlError, UpstreamError } from "@/lib/errors";
import { MAX_REDIRECTS, USER_AGENT } from "@/lib/constants";
import {
  createPinnedLookup,
  resolveAndValidate,
  type ValidatedTarget,
} from "@/lib/ssrf";

export type SafeMethod = "GET" | "HEAD";

export interface SafeRequestOptions {
  method?: SafeMethod;
  headers?: Record<string, string>;
  connectTimeoutMs?: number;
  headersTimeoutMs?: number;
  bodyTimeoutMs?: number;
  totalTimeoutMs?: number;
  maxRedirects?: number;
  signal?: AbortSignal;
}

export interface SafeResponse {
  status: number;
  headers: Record<string, string>;
  body: Readable;
  finalUrl: URL;
  redirects: number;
  target: ValidatedTarget;
  close: () => void;
}

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const SENSITIVE_HEADER = /(?:auth|token|secret|key|cookie)/i;

function normalizeHeaders(
  headers: Record<string, string> | undefined,
  defaults: Record<string, string>,
): Record<string, string> {
  const result: Record<string, string> = { ...defaults };
  for (const [name, value] of Object.entries(headers ?? {})) {
    const lower = name.trim().toLowerCase();
    if (!lower || lower === "host" || lower === "content-length") continue;
    result[lower] = value;
  }
  return result;
}

function headersToRecord(headers: IncomingHttpHeaders): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    if (value === undefined) continue;
    result[name.toLowerCase()] = Array.isArray(value) ? value.join(", ") : String(value);
  }
  return result;
}

function headersForRedirect(
  headers: Record<string, string>,
  from: URL,
  to: URL,
): Record<string, string> {
  if (from.origin === to.origin) return headers;

  const next: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    if (SENSITIVE_HEADER.test(name)) continue;
    next[name] = value;
  }
  return next;
}

function isTimeoutError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const name = (error as { name?: string }).name ?? "";
  const code = (error as { code?: string }).code ?? "";
  return (
    name === "AbortError" ||
    name === "HeadersTimeoutError" ||
    name === "BodyTimeoutError" ||
    name === "ConnectTimeoutError" ||
    code === "UND_ERR_CONNECT_TIMEOUT" ||
    code === "UND_ERR_HEADERS_TIMEOUT" ||
    code === "UND_ERR_BODY_TIMEOUT"
  );
}

/**
 * Perform an HTTP request with the SSRF guard applied to every hop.
 *
 * Redirects are manual: we never let undici follow a Location header on its
 * own, because that would bypass the guard. Each redirect re-runs DNS
 * resolution, IP validation, the https-to-http downgrade check, and the
 * cross-origin credential stripping rule.
 */
export async function safeRequest(
  input: string | URL,
  options: SafeRequestOptions = {},
): Promise<SafeResponse> {
  const method = options.method ?? "GET";
  const maxRedirects = options.maxRedirects ?? MAX_REDIRECTS;
  const connectTimeoutMs = options.connectTimeoutMs ?? 8_000;
  const headersTimeoutMs = options.headersTimeoutMs ?? 12_000;
  const bodyTimeoutMs = options.bodyTimeoutMs ?? 15_000;
  const totalTimeoutMs = options.totalTimeoutMs ?? 20_000;

  let current = input instanceof URL ? new URL(input.toString()) : new URL(input);
  let headers = normalizeHeaders(options.headers, {
    "user-agent": USER_AGENT,
    accept: "*/*",
    "accept-encoding": "identity",
  });

  const outerSignal = options.signal;
  const timeoutSignal = AbortSignal.timeout(totalTimeoutMs);
  const signal = outerSignal
    ? AbortSignal.any([outerSignal, timeoutSignal])
    : timeoutSignal;

  for (let redirects = 0; ; redirects += 1) {
    const target = await resolveAndValidate(current);
    const agent = new Agent({
      connections: 1,
      pipelining: 0,
      connect: {
        timeout: connectTimeoutMs,
        lookup: createPinnedLookup(target),
      },
    });

    let response;
    try {
      response = await request(current, {
        method,
        headers,
        dispatcher: agent,
        signal,
        headersTimeout: headersTimeoutMs,
        bodyTimeout: bodyTimeoutMs,
      });
    } catch (error) {
      agent.destroy();
      if (error instanceof BlockedUrlError) throw error;
      if (isTimeoutError(error)) {
        throw new UpstreamError("The origin did not respond in time.", 504);
      }
      throw new UpstreamError("The origin could not be reached.", 502);
    }

    const status = response.statusCode;
    const responseHeaders = headersToRecord(response.headers);

    // An intentional destroy (after a capped read or on close) makes undici
    // emit an async AbortError. Keep a listener attached so the process never
    // sees an unhandled "error" event; the for-await consumer still observes
    // the rejection normally.
    response.body.on("error", () => {});

    if (REDIRECT_STATUSES.has(status)) {
      const location = responseHeaders.location;
      if (!location) {
        response.body.destroy();
        agent.destroy();
        throw new UpstreamError("The origin returned a redirect without a Location header.");
      }

      if (redirects >= maxRedirects) {
        response.body.destroy();
        agent.destroy();
        throw new BlockedUrlError(`Too many redirects (maximum ${maxRedirects}).`);
      }

      let next: URL;
      try {
        next = new URL(location, current);
      } catch {
        response.body.destroy();
        agent.destroy();
        throw new BlockedUrlError("The origin returned an invalid redirect target.");
      }

      if (current.protocol === "https:" && next.protocol === "http:") {
        response.body.destroy();
        agent.destroy();
        throw new BlockedUrlError(
          "A secure URL tried to redirect to an insecure http URL. That is not allowed.",
        );
      }

      // Drain a tiny redirect body, then close this hop's socket.
      try {
        await response.body.dump();
      } catch {
        // Ignore: the redirect still gets validated below.
      }
      agent.destroy();

      headers = headersForRedirect(headers, current, next);
      current = next;
      continue;
    }

    return {
      status,
      headers: responseHeaders,
      body: response.body,
      finalUrl: new URL(current.toString()),
      redirects,
      target,
      close: () => {
        try {
          if (!response.body.destroyed) response.body.destroy();
        } catch {
          // Already closed.
        }
        agent.destroy();
      },
    };
  }
}

/**
 * Read at most `cap` bytes from a stream and then abort it.
 * Used by the inspector so a 40 GB file never becomes a 40 GB function.
 */
export async function readCapped(body: Readable, cap: number): Promise<number> {
  let read = 0;
  body.on("error", () => {
    // An intentional destroy after the cap will emit an error on some runtimes.
  });

  try {
    for await (const chunk of body) {
      const size = Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(String(chunk));
      read += size;
      if (read >= cap) {
        body.destroy();
        break;
      }
    }
  } catch {
    // A destroyed stream is expected once the cap is reached.
  }

  return read;
}
