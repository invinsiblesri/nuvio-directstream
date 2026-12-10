import { addonHeaders, addonNotFound } from "@/lib/addon/headers";
import { handlePlay } from "@/lib/addon/play";
import { authorizeMoviLink } from "@/lib/addon/movi-auth";
import { getRepository } from "@/lib/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 300;

interface RouteContext {
  params: Promise<{ token: string; id: string }>;
}

async function handler(request: Request, context: RouteContext): Promise<Response> {
  try {
    const { token, id } = await context.params;
    const authorized = await authorizeMoviLink(token, id, getRepository());
    if (!authorized) return addonNotFound();

    return await handlePlay({
      repository: authorized.repository,
      link: authorized.link,
      method: request.method === "HEAD" ? "HEAD" : "GET",
      requestHeaders: request.headers,
    });
  } catch {
    // Keep invalid tokens, unknown links, and origin failures indistinguishable
    // from ordinary token-safe 404s rather than exposing internals.
    return addonNotFound();
  }
}

export const GET = handler;
export const HEAD = handler;

export async function OPTIONS(request: Request, context: RouteContext): Promise<Response> {
  try {
    const { token, id } = await context.params;
    const authorized = await authorizeMoviLink(token, id, getRepository());
    if (!authorized) return addonNotFound();
    return new Response(null, { status: 204, headers: addonHeaders() });
  } catch {
    return addonNotFound();
  }
}
