import { INSPECT_BODY_CAP_BYTES } from "@/lib/constants";
import { safeRequest } from "@/lib/http";
import {
  assertNoAmbiguousHost,
  filenameFromContentDisposition,
  parseMediaUrl,
} from "@/lib/url";

const VIDEO_EXTENSIONS = new Set([
  ".mkv", ".mp4", ".m4v", ".webm", ".mov", ".avi", ".wmv", ".flv",
  ".ts", ".m2ts", ".m2t", ".mpg", ".mpeg",
]);
const OUTPUT_EXTENSIONS = new Set([...VIDEO_EXTENSIONS, ".zip"]);
const SKIP_LINK_RE = /(?:javascript:|mailto:|tel:|t\.me\/|telegram\.me\/|google\.com\/|tinyurl\.com\/|login|admin|report|tutorial)/i;

function extensionOf(value: string): string {
  try {
    const url = new URL(value);
    const dot = url.pathname.lastIndexOf(".");
    return dot >= 0 ? url.pathname.slice(dot).toLowerCase() : "";
  } catch {
    const dot = value.lastIndexOf(".");
    return dot >= 0 ? value.slice(dot).toLowerCase() : "";
  }
}

function httpUrl(value: string, base: string): string | null {
  try {
    const raw = decodeHtml(value).trim();
    if (!raw || raw.startsWith("#")) return null;

    // Validate raw authority before WHATWG URL can normalize ambiguous numeric
    // hosts, shorthand IPs, embedded credentials, or dangerous backslashes.
    const authorityMatch = /^(?:https?:)?\/\/([^/?#]*)/i.exec(raw);
    if (authorityMatch?.[1]) assertNoAmbiguousHost(`http://${authorityMatch[1]}`);

    let url: URL;
    if (/^https?:\/\//i.test(raw)) {
      url = parseMediaUrl(raw);
    } else {
      url = new URL(raw, base);
    }

    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, "\"")
    .replace(/&#0*39;/gi, "'")
    .replace(/&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

function cleanLabel(value: string): string {
  return decodeHtml(value.replace(/<[^>]*>/g, " "))
    .replace(/&nbsp;/gi, " ")
    .replace(/&#0*160;/gi, " ")
    .replace(/&#x0*a0;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function attr(tag: string, name: string): string {
  const match = new RegExp(`\\b${name}\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
  return match?.[1] ?? match?.[2] ?? match?.[3] ?? "";
}

interface Anchor {
  href: string;
  label: string;
  target: string;
  attrs: string;
}

function anchors(html: string, base: string): Anchor[] {
  const result: Anchor[] = [];
  for (const match of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const attrs = match[1] ?? "";
    const href = attr(attrs, "href") || attr(attrs, "data-href");
    const targetUrl = href ? httpUrl(href, base) : null;
    if (!targetUrl || SKIP_LINK_RE.test(targetUrl) || href.trim().startsWith("#")) continue;
    result.push({
      href,
      target: targetUrl,
      label: cleanLabel(match[2] ?? ""),
      attrs,
    });
  }
  return result;
}

function absoluteHttpLinks(html: string, base: string): string[] {
  const links = new Set<string>();
  for (const match of html.matchAll(/(?:href|src|data-[a-z0-9_-]+)\s*=\s*(?:\"([^\"]*)\"|'([^']*)'|([^\s>]+))/gi)) {
    const raw = match[1] ?? match[2] ?? match[3] ?? "";
    const target = httpUrl(raw, base);
    if (target) links.add(target);
  }
  for (const match of html.matchAll(/https?:\/\/[^\s"'<>]+/gi)) {
    const target = httpUrl(match[0], base);
    if (target) links.add(target);
  }
  return [...links];
}

function isHubDriveUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const path = url.pathname.toLowerCase();
    const knownHost = /(?:hubdrive|hub-drive|4khdhub|hubcloud|greenmotors)/.test(host);
    const hubDrivePath = /\/(?:file|drive|video|packs|pack)(?:\/|$)/.test(path);
    return knownHost || hubDrivePath;
  } catch {
    return false;
  }
}

function isHubCloudUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.pathname.toLowerCase().includes("hubcloud.php") || /hubcloud/i.test(url.hostname);
  } catch {
    return false;
  }
}

function findHubDriveTarget(html: string, base: string): string | null {
  for (const anchor of anchors(html, base)) {
    const combined = `${anchor.target} ${anchor.label}`.toLowerCase();
    if (/(?:download\s+)?hubdrive|hub-drive/.test(anchor.label.toLowerCase())) return anchor.target;
    if (/(?:download\s+)?hubcloud/.test(anchor.label.toLowerCase()) && /hubcloud/.test(anchor.target.toLowerCase())) return anchor.target;
    if (/greenmotors\.(?:club|cc)/.test(anchor.target.toLowerCase()) && /download|hubdrive|hubcloud/.test(anchor.label.toLowerCase())) {
      return anchor.target;
    }
    if (combined.includes("hubdrive") || combined.includes("hub-drive")) return anchor.target;
  }
  return null;
}

function findHubCloudTarget(html: string, base: string): string | null {
  const anchorCandidates = anchors(html, base);
  for (const anchor of anchorCandidates) {
    const label = anchor.label.toLowerCase();
    const target = anchor.target.toLowerCase();
    if (target.includes("hubcloud.php")) return anchor.target;
    if (
      /(?:generate|download link|download\s+hubcloud|hubcloud|download\s+hubdrive)/i.test(label) &&
      /(?:hubcloud\.php|php|hubcloud)/i.test(target)
    ) return anchor.target;
    if (/download\s+hub(?:cloud|drive)/i.test(label)) return anchor.target;
  }

  for (const match of html.matchAll(/(?:var|let|const)\s+url\s*=\s*(?:\"([^\"]+)\"|'([^']+)'|`([^`]+)`)/gi)) {
    const raw = match[1] ?? match[2] ?? match[3] ?? "";
    if (!raw.toLowerCase().includes("hubcloud.php")) continue;
    const target = httpUrl(raw, base);
    if (target) return target;
  }

  const hrefMatch = /href\s*=\s*(?:\"([^\"]*hubcloud\.php[^\"]*)\"|'([^']*hubcloud\.php[^']*)')/i.exec(html);
  const raw = hrefMatch?.[1] ?? hrefMatch?.[2];
  return raw ? httpUrl(raw, base) : null;
}

function outputName(url: string, headers: Record<string, string>): string {
  const contentDisposition = headers["content-disposition"] ?? null;
  const fromHeader = filenameFromContentDisposition(contentDisposition);
  if (fromHeader) return fromHeader;
  try {
    const pathname = new URL(url).pathname;
    return pathname.split("/").filter(Boolean).at(-1) ?? "";
  } catch {
    return "";
  }
}

function outputSupported(url: string, headers: Record<string, string>): boolean {
  const mime = (headers["content-type"] ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  const name = outputName(url, headers).toLowerCase();
  const pathExt = extensionOf(url);
  const nameExt = name.lastIndexOf(".") >= 0 ? name.slice(name.lastIndexOf(".")).toLowerCase() : "";
  const extension = nameExt || pathExt;

  // An explicit HTML/JSON/audio/image response isn't evidence of renderable output.
  if (
    !mime ||
    mime.startsWith("text/") ||
    mime.startsWith("image/") ||
    mime.startsWith("audio/") ||
    mime === "application/json" ||
    mime === "application/pdf" ||
    mime === "application/xhtml+xml"
  ) return false;

  // Match one complete supported extension from Content-Disposition or the URL;
  // an explicitly unsupported output name cannot prove safety.
  return OUTPUT_EXTENSIONS.has(extension);
}

function parseContentRange(value: string | undefined): { total: number } | null {
  const match = /^bytes\s+0-0\/(\d+)\s*$/i.exec(value?.trim() ?? "");
  if (!match) return null;
  const total = Number(match[1]);
  return Number.isSafeInteger(total) && total >= 1 ? { total } : null;
}

async function verifiedRangeOutput(url: string, headers: Record<string, string>): Promise<boolean> {
  const response = await safeRequest(url, {
    method: "GET",
    headers: { ...headers, range: "bytes=0-0", accept: "*/*" },
    connectTimeoutMs: 8_000,
    headersTimeoutMs: 15_000,
    bodyTimeoutMs: 15_000,
    totalTimeoutMs: 30_000,
  });
  try {
    const responseHeaders = response.headers;
    const receivedLength = responseHeaders["content-length"];
    const receivedRange = parseContentRange(responseHeaders["content-range"]);
    const acceptsRanges = /(?:^|,)\s*bytes\s*(?:,|$)/i.test(responseHeaders["accept-ranges"] ?? "");
    if (response.status !== 206 || !receivedRange || receivedLength?.trim() !== "1" || !acceptsRanges) return false;
    if (!responseHeaders["content-type"]) return false;
    if (!outputSupported(response.finalUrl.toString(), responseHeaders)) return false;

    // Consume + discard at most one output byte; never read the full episode/pack.
    let receivedByte = false;
    for await (const chunk of response.body) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      if (buffer.length > 0) {
        receivedByte = true;
        break;
      }
    }
    return receivedByte;
  } finally {
    response.body.destroy();
    response.close();
  }
}

function scoreLink(url: string, label: string): number {
  const lower = `${url} ${label}`.toLowerCase();
  let score = 0;
  if (/cloudflarestorage\.com|workers\.dev|r2\.dev|cloudflare_r2/.test(lower)) score += 8;
  if (/direct download|download file|direct_download/.test(lower)) score += 5;
  if (/fslv2|fsl/.test(lower)) score += 4;
  if (/10gbps|gpdl|fastcdn|gcdn/.test(lower)) score += 3;
  if (/gofile|pixeldrain|buzzheavier|vikingfile/.test(lower)) score += 1;
  if (OUTPUT_EXTENSIONS.has(extensionOf(url))) score += 4;
  return score;
}

async function verifiedOutputCandidates(url: string, headers: Record<string, string>): Promise<string | null> {
  let response;
  try {
    response = await safeRequest(url, {
      method: "GET",
      headers: { ...headers, referer: url, accept: "text/html,*/*" },
      connectTimeoutMs: 8_000,
      headersTimeoutMs: 15_000,
      bodyTimeoutMs: 15_000,
      totalTimeoutMs: 30_000,
    });
  } catch {
    return null;
  }

  let html = "";
  try {
    if (response.status !== 200) return null;
    const chunks: Buffer[] = [];
    let received = 0;
    for await (const chunk of response.body) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      const take = Math.min(buffer.length, INSPECT_BODY_CAP_BYTES - received);
      if (take > 0) {
        chunks.push(buffer.subarray(0, take));
        received += take;
      }
      if (received >= INSPECT_BODY_CAP_BYTES) break;
    }
    html = Buffer.concat(chunks, received).toString("utf8");
  } catch {
    return null;
  } finally {
    response.body.destroy();
    response.close();
  }

  const base = response.finalUrl.toString();
  const candidates = new Set<string>();

  for (const anchor of anchors(html, base)) {
    if (!SKIP_LINK_RE.test(anchor.target)) candidates.add(anchor.target);
  }
  for (const target of absoluteHttpLinks(html, base)) {
    if (!SKIP_LINK_RE.test(target)) candidates.add(target);
  }
  // `_embedded_direct_link` equivalent for ordinary, non-secret source wrappers.
  for (const match of html.matchAll(/[?&](?:link|url|download)=([^\s"'&<>]+)/gi)) {
    const raw = match[1];
    if (!raw) continue;
    let decoded = raw;
    try { decoded = decodeURIComponent(raw); } catch { /* Keep original. */ }
    const target = httpUrl(decoded, base);
    if (target) candidates.add(target);
  }

  const ranked = [...candidates].sort((a, b) => scoreLink(b, "") - scoreLink(a, "")).slice(0, 60);
  const checked = await Promise.allSettled(ranked.map(async (candidate) => ({ candidate, ok: await verifiedRangeOutput(candidate, headers) })));
  const verified = checked.flatMap((result) =>
    result.status === "fulfilled" && result.value.ok ? [result.value.candidate] : [],
  );
  return verified.sort((a, b) => scoreLink(b, "") - scoreLink(a, ""))[0] ?? null;
}

/**
 * Resolve only explicitly exposed HubDrive/HubCloud generated links. No ad
 * bypass, browser automation, challenge solving, TLS impersonation, proxies,
 * hidden token extraction, DRM, or rehosting. Other source URLs pass through.
 */
export async function resolveHubSourceUrl(
  rawUrl: string,
  headers: Record<string, string> = {},
  recursionDepth = 0,
): Promise<string> {
  const initial = parseMediaUrl(rawUrl).toString();
  if (recursionDepth >= 3) return initial;

  const hubDrive = isHubDriveUrl(initial);
  const hubCloud = isHubCloudUrl(initial);
  if (!hubDrive && !hubCloud) return initial;

  let hubCloudUrl = hubCloud && initial.toLowerCase().includes("hubcloud.php") ? initial : null;

  // A HubCloud generated page can already contain mirrors; test those first.
  if (hubCloudUrl) {
    const generated = await verifiedOutputCandidates(hubCloudUrl, headers);
    if (generated) return generated;
  }

  let htmlResponse;
  try {
    htmlResponse = await safeRequest(initial, {
      method: "GET",
      headers: { ...headers, accept: "text/html,*/*" },
      connectTimeoutMs: 8_000,
      headersTimeoutMs: 15_000,
      bodyTimeoutMs: 15_000,
      totalTimeoutMs: 30_000,
    });
  } catch {
    return initial;
  }

  try {
    if (htmlResponse.status !== 200) return initial;
    const chunks: Buffer[] = [];
    let received = 0;
    for await (const chunk of htmlResponse.body) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      const take = Math.min(buffer.length, INSPECT_BODY_CAP_BYTES - received);
      if (take > 0) {
        chunks.push(buffer.subarray(0, take));
        received += take;
      }
      if (received >= INSPECT_BODY_CAP_BYTES) break;
    }
    const html = Buffer.concat(chunks, received).toString("utf8");
    const base = htmlResponse.finalUrl.toString();

    if (!hubCloudUrl) hubCloudUrl = findHubCloudTarget(html, base);
    if (!hubCloudUrl) {
      const hubDriveTarget = findHubDriveTarget(html, base);
      if (hubDriveTarget && hubDriveTarget !== initial) {
        const nested = await resolveHubSourceUrl(
          hubDriveTarget,
          { ...headers, referer: base },
          recursionDepth + 1,
        );
        return nested === hubDriveTarget ? initial : nested;
      }
      return initial;
    }

    const generated = await verifiedOutputCandidates(hubCloudUrl, { ...headers, referer: base });
    return generated ?? initial;
  } catch {
    return initial;
  } finally {
    htmlResponse.body.destroy();
    htmlResponse.close();
  }
}
