import { createHash } from "node:crypto";
import { SESSION_COOKIE } from "@/lib/constants";

const HOST_PATTERN = /^(?:\[[0-9a-f:.]+\]|[a-z0-9.-]+)(?::\d{1,5})?$/i;

export function getRequestOrigin(request: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // Fall back to the request.
    }
  }

  const requestUrl = new URL(request.url);
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const hostHeader = request.headers.get("host")?.trim();

  const protocol =
    forwardedProto === "https" || forwardedProto === "http"
      ? forwardedProto
      : requestUrl.protocol.replace(":", "");
  const host = forwardedHost || hostHeader || requestUrl.host;

  if (HOST_PATTERN.test(host)) {
    return `${protocol}://${host}`;
  }

  return requestUrl.origin;
}

export function isSecureRequest(request: Request): boolean {
  return getRequestOrigin(request).startsWith("https://");
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real;
  return "unknown";
}

export function hashValue(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function clientIpHash(request: Request): string {
  return hashValue(`ip:${clientIp(request)}`);
}

export function parseCookies(request: Request): Record<string, string> {
  const header = request.headers.get("cookie");
  if (!header) return {};

  const cookies: Record<string, string> = {};
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!name) continue;
    try {
      cookies[name] = decodeURIComponent(value);
    } catch {
      cookies[name] = value;
    }
  }
  return cookies;
}

export function tokenFromRequest(request: Request): { token: string | null; source: "header" | "cookie" | null } {
  const authorization = request.headers.get("authorization");
  if (authorization?.toLowerCase().startsWith("bearer ")) {
    const token = authorization.slice(7).trim();
    if (token) return { token, source: "header" };
  }

  const cookies = parseCookies(request);
  if (cookies[SESSION_COOKIE]) {
    return { token: cookies[SESSION_COOKIE], source: "cookie" };
  }

  return { token: null, source: null };
}

export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    // Non-browser clients using a bearer token are fine. Cookie-based mutations
    // are checked by the caller; modern browsers send Origin on POST/PATCH/DELETE.
    return true;
  }

  try {
    return new URL(origin).origin === getRequestOrigin(request);
  } catch {
    return false;
  }
}

export function sessionCookie(token: string, secure: boolean): string {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=2592000",
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function clearSessionCookie(secure: boolean): string {
  const parts = [
    `${SESSION_COOKIE}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}
