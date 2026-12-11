import { addonHeaders, addonNotFound } from "@/lib/addon/headers";
import { handleZipPlay } from "@/lib/addon/zip-play";
import { isZipLink } from "@/lib/addon/zip-series";
import type { Repository } from "@/lib/repository/interface";
import { getRepository } from "@/lib/repository";
import { hashToken, safeEqualHex } from "@/lib/token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 300;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface RouteContext {
  params: Promise<{ token: string; id: string; season: string; episode: string }>;
}

async function authenticate(token: string, repository: Repository): Promise<string | null> {
  if (!token || token.length > 256) return null;
  const digest = hashToken(token);
  const library = await repository.findLibraryByTokenHash(digest);
  if (!library || !safeEqualHex(library.tokenHash, digest)) return null;
  return library.id;
}

function positiveInteger(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  const number = Number.parseInt(value, 10);
  return Number.isSafeInteger(number) && number >= 1 ? number : null;
}

async function handler(request: Request, context: RouteContext): Promise<Response> {
  try {
    const { token, id, season: rawSeason, episode: rawEpisode } = await context.params;
    const repository = getRepository();
    if (!repository || !UUID_RE.test(id)) return addonNotFound();

    const libraryId = await authenticate(token, repository);
    if (!libraryId) return addonNotFound();

    const seasonNumber = rawSeason === "0" ? 0 : positiveInteger(rawSeason);
    const episodeNumber = positiveInteger(rawEpisode);
    if (seasonNumber === null || episodeNumber === null) return addonNotFound();

    const link = await repository.getLink(libraryId, id);
    if (!link || !isZipLink(link)) return addonNotFound();

    return await handleZipPlay({
      repository,
      link,
      seasonNumber,
      episodeNumber,
      method: request.method === "HEAD" ? "HEAD" : "GET",
      requestHeaders: request.headers,
    });
  } catch {
    return addonNotFound();
  }
}

export const GET = handler;
export const HEAD = handler;

export async function OPTIONS(request: Request, context: RouteContext): Promise<Response> {
  void request;
  try {
    const { token } = await context.params;
    const repository = getRepository();
    if (!repository) return addonNotFound();
    const libraryId = await authenticate(token, repository);
    if (!libraryId) return addonNotFound();
    return new Response(null, { status: 204, headers: addonHeaders() });
  } catch {
    return addonNotFound();
  }
}
