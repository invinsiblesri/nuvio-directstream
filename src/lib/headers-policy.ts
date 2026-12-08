import {
  MAX_HEADER_BYTES,
  MAX_HEADER_COUNT,
  MAX_HEADER_VALUE_LENGTH,
} from "@/lib/constants";
import { ValidationError } from "@/lib/errors";

/**
 * Headers that must never be supplied by a user. They are either hop-by-hop
 * headers that belong to the proxy connection, or headers the proxy itself
 * must control.
 */
const FORBIDDEN_HEADERS = new Set([
  "accept-encoding",
  "connection",
  "content-length",
  "content-type",
  "expect",
  "forwarded",
  "host",
  "if-range",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "range",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-proto",
]);

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

export function sanitizeRequestHeaders(
  input: Record<string, string> | undefined | null,
): Record<string, string> {
  if (!input) return {};

  const entries = Object.entries(input);
  if (entries.length > MAX_HEADER_COUNT) {
    throw new ValidationError(`You can save at most ${MAX_HEADER_COUNT} request headers.`);
  }

  const result: Record<string, string> = {};
  let totalBytes = 0;

  for (const [rawName, rawValue] of entries) {
    const name = rawName.trim().toLowerCase();
    if (!name) continue;

    if (!HEADER_NAME.test(name)) {
      throw new ValidationError(`"${rawName.slice(0, 40)}" is not a valid header name.`);
    }
    if (FORBIDDEN_HEADERS.has(name)) {
      throw new ValidationError(
        `The "${name}" header is managed by DirectStream and cannot be saved.`,
      );
    }
    if (typeof rawValue !== "string") {
      throw new ValidationError(`The value for "${name}" must be a string.`);
    }
    if (/[\r\n\u0000]/.test(rawValue)) {
      throw new ValidationError(`The value for "${name}" contains a line break.`);
    }
    if (rawValue.length > MAX_HEADER_VALUE_LENGTH) {
      throw new ValidationError(`The value for "${name}" is too long.`);
    }

    const bytes = Buffer.byteLength(name, "utf8") + Buffer.byteLength(rawValue, "utf8");
    totalBytes += bytes;
    if (totalBytes > MAX_HEADER_BYTES) {
      throw new ValidationError("The saved request headers are too large.");
    }

    result[name] = rawValue;
  }

  return result;
}

export function isForbiddenHeader(name: string): boolean {
  return FORBIDDEN_HEADERS.has(name.trim().toLowerCase());
}
