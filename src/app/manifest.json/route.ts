import { addonNotFound } from "@/lib/addon/headers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * There is no token-less manifest. This route exists so a request to the
 * obvious wrong URL gets the same 404 body as every unknown token, instead of
 * a framework HTML error page.
 */
export function GET(): Response {
  return addonNotFound();
}

export function HEAD(): Response {
  return addonNotFound();
}

export function OPTIONS(): Response {
  return addonNotFound();
}
