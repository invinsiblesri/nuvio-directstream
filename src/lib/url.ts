import { createHash } from "node:crypto";
import { BlockedUrlError } from "@/lib/errors";
import { MAX_DISPLAY_NAME_LENGTH, MAX_URL_LENGTH } from "@/lib/constants";

const BLOCKED_HOST_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".home.arpa",
  ".lan",
  ".corp",
];

/**
 * Reject host forms that URL parsers silently turn into an IP address.
 *
 * Examples that are all 127.0.0.1 to a browser:
 *   http://2130706433/
 *   http://0x7f.0.0.1/
 *   http://0177.0.0.1/
 *   http://127.1/
 *
 * We do this on the raw authority because `new URL()` normalizes them before
 * we can tell what the user actually typed.
 */
export function assertNoAmbiguousHost(rawUrl: string): void {
  const match = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/([^/?#]*)/.exec(rawUrl.trim());
  if (!match) throw new BlockedUrlError("That is not a valid http(s) URL.");

  const authority = match[1];
  if (authority.includes("@")) {
    throw new BlockedUrlError("URLs with a username or password are not allowed.");
  }

  let host = authority;
  if (host.startsWith("[")) {
    const closing = host.indexOf("]");
    if (closing === -1) throw new BlockedUrlError("That IPv6 address is malformed.");
    host = host.slice(0, closing + 1);
  } else {
    const colon = host.lastIndexOf(":");
    if (colon !== -1) host = host.slice(0, colon);
  }

  host = host.replace(/\.$/, "").toLowerCase();

  if (host === "") throw new BlockedUrlError("The URL has no host.");

  if (host === "localhost" || BLOCKED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
    throw new BlockedUrlError("Local and internal hostnames are not allowed.");
  }

  if (/[\s\\%\u0000-\u001f]/.test(host)) {
    throw new BlockedUrlError("The URL host contains characters that are not allowed.");
  }

  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    throw new BlockedUrlError(
      "Decimal and hexadecimal IP address encodings are not allowed. Use a normal hostname or dotted IP.",
    );
  }

  const labels = host.split(".");
  const looksNumeric = labels.every((label) => /^(?:0x[0-9a-f]+|\d+)$/i.test(label));
  if (looksNumeric) {
    const ambiguous = labels.some(
      (label) => /^0x/i.test(label) || (label.length > 1 && label.startsWith("0")),
    );
    if (ambiguous || labels.length !== 4) {
      throw new BlockedUrlError(
        "Octal, hexadecimal, shorthand, and decimal IP address encodings are not allowed.",
      );
    }
  }
}

/**
 * Parse and validate a user-supplied media URL. This does not resolve DNS yet;
 * the SSRF guard does that immediately before connecting.
 */
export function parseMediaUrl(raw: string): URL {
  if (typeof raw !== "string" || raw.trim() === "") {
    throw new BlockedUrlError("Enter a URL.");
  }
  if (raw.length > MAX_URL_LENGTH) {
    throw new BlockedUrlError("That URL is too long.");
  }

  assertNoAmbiguousHost(raw);

  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new BlockedUrlError("That is not a valid URL.");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new BlockedUrlError("Only http and https URLs are supported.");
  }
  if (url.username || url.password) {
    throw new BlockedUrlError("URLs with a username or password are not allowed.");
  }
  if (!url.hostname) {
    throw new BlockedUrlError("The URL has no host.");
  }

  // Normalize a trailing root label: "example.com." and "example.com" are the same.
  if (url.hostname.endsWith(".")) {
    url.hostname = url.hostname.slice(0, -1);
  }

  return url;
}

/**
 * A stable hash for duplicate detection inside one library.
 * The normalized URL itself is never stored; only this SHA-256 hash is.
 */
export function normalizeUrlForHash(raw: string): { url: URL; hash: string } {
  const url = parseMediaUrl(raw);
  const normalized = new URL(url.toString());
  normalized.hash = "";
  normalized.searchParams.sort();

  const hash = createHash("sha256").update(normalized.toString(), "utf8").digest("hex");
  return { url, hash };
}

export function hostOf(rawUrl: string): string {
  try {
    return new URL(rawUrl).host;
  } catch {
    return "unknown host";
  }
}

export function filenameFromContentDisposition(value: string | null): string | null {
  if (!value) return null;

  // RFC 5987 first: filename*=UTF-8''name.ext
  const extended = /filename\*\s*=\s*([^']*)'[^']*'([^;]+)/i.exec(value);
  if (extended?.[2]) {
    try {
      return decodeURIComponent(extended[2].trim().replace(/^"|"$/g, ""));
    } catch {
      return extended[2].trim().replace(/^"|"$/g, "");
    }
  }

  const plain = /filename\s*=\s*("([^"]*)"|([^;]+))/i.exec(value);
  const candidate = plain?.[2] ?? plain?.[3];
  if (!candidate) return null;
  return candidate.trim().replace(/^"|"$/g, "");
}

export function sanitizeDisplayName(value: string): string {
  return value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_DISPLAY_NAME_LENGTH);
}

export function deriveDisplayName(url: URL, filename?: string | null): string {
  if (filename) {
    const clean = sanitizeDisplayName(filename);
    if (clean) return clean;
  }

  const segments = url.pathname.split("/").filter(Boolean);
  const last = segments.at(-1);
  if (last) {
    try {
      const decoded = sanitizeDisplayName(decodeURIComponent(last));
      if (decoded) return decoded;
    } catch {
      const clean = sanitizeDisplayName(last);
      if (clean) return clean;
    }
  }

  return sanitizeDisplayName(url.hostname) || "Untitled link";
}

export function extensionOf(url: URL): string {
  const last = url.pathname.split("/").filter(Boolean).at(-1) ?? "";
  const dot = last.lastIndexOf(".");
  if (dot === -1 || dot === last.length - 1) return "";
  return last.slice(dot + 1).toLowerCase();
}

export function posterIndexForId(id: string): number {
  let sum = 0;
  for (let i = 0; i < id.length; i += 1) sum = (sum + id.charCodeAt(i)) % 997;
  return (sum % 6) + 1;
}
