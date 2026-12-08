export const ADDON_CORS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, HEAD, OPTIONS",
  "access-control-allow-headers": "Range, If-Range, Accept, Content-Type",
  "access-control-expose-headers":
    "Content-Length, Content-Range, Accept-Ranges, Content-Type, Content-Disposition, ETag, Last-Modified",
  "access-control-max-age": "86400",
  "referrer-policy": "no-referrer",
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
};

export function addonHeaders(extra: Record<string, string> = {}): Headers {
  const headers = new Headers(ADDON_CORS);
  for (const [name, value] of Object.entries(extra)) headers.set(name, value);
  return headers;
}

export function addonJson(
  body: unknown,
  status = 200,
  extra: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: addonHeaders({
      "content-type": "application/json; charset=utf-8",
      ...extra,
    }),
  });
}

/**
 * Every unknown token AND every unknown path on a valid token gets this exact
 * response. Identical body, status, and headers means tokens cannot be
 * distinguished by shape or by route-specific error messages.
 */
export function addonNotFound(): Response {
  return addonJson({ error: "not_found" }, 404);
}
