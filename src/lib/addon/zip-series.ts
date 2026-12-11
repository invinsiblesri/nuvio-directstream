import { shortenReleaseName } from "@/lib/release-name";
import { findTmdbMovieMetadata } from "@/lib/tmdb";
import type { LinkRow } from "@/lib/types";
import { posterIndexForId } from "@/lib/url";
import { scanZipVideoEntries } from "@/lib/zip-video";

export const DIRECTSTREAM_ZIP_PREFIX = "directstream-zip:";
export const DIRECTSTREAM_ZIP_CATALOG_ID = "directstream-zip";
export const DIRECTSTREAM_ZIP_NAME = "DirectStream ZIP";

export function zipSeriesId(linkId: string): string {
  return `${DIRECTSTREAM_ZIP_PREFIX}${linkId}`;
}

export function zipEpisodeId(linkId: string, season: number, episode: number): string {
  return `${zipSeriesId(linkId)}:${season}:${episode}`;
}

export function isZipLink(link: Pick<LinkRow, "originalUrl" | "mime" | "filename" | "displayName">): boolean {
  if (link.mime?.toLowerCase().includes("zip")) return true;
  if (link.filename?.toLowerCase().endsWith(".zip")) return true;
  if (link.displayName.toLowerCase().endsWith(".zip")) return true;
  try {
    return new URL(link.originalUrl).pathname.toLowerCase().endsWith(".zip");
  } catch {
    return /\.zip(?:$|[?#])/i.test(link.originalUrl);
  }
}

function trimOrigin(origin: string): string {
  return origin.replace(/\/$/, "");
}

function zipPosterUrl(origin: string, linkId: string): string {
  return `${trimOrigin(origin)}/brand/posters/poster-${posterIndexForId(linkId)}.jpg`;
}

function zipBackgroundUrl(origin: string): string {
  return `${trimOrigin(origin)}/brand/background.jpg`;
}

function generatedTitleLogoUrl(origin: string, linkId: string, name: string): string {
  const query = new URLSearchParams({ name: name.slice(0, 120) });
  return `${trimOrigin(origin)}/title-logo/${encodeURIComponent(linkId)}?${query.toString()}`;
}

export function zipSeriesName(link: Pick<LinkRow, "displayName">): string {
  const raw = link.displayName.replace(/\.zip$/i, "").trim();
  const cleaned = shortenReleaseName(raw).replace(/^\[[^\]]+\]\s*/, "").trim();
  return cleaned.replace(/\s+S\d+(?:\s*E\d+)?\s*$/i, "").trim() || cleaned || raw || "DirectStream ZIP";
}

export function parseZipSeriesId(value: string): { linkId: string } | null {
  const cleaned = value.endsWith(".json") ? value.slice(0, -5) : value;
  const match = /^directstream-zip:([0-9a-f-]+)$/i.exec(cleaned);
  return match ? { linkId: match[1] } : null;
}

export function parseZipSeriesEpisode(value: string): { linkId: string; season: number; episode: number } | null {
  const cleaned = value.endsWith(".json") ? value.slice(0, -5) : value;
  const match = /^directstream-zip:([0-9a-f-]+):(\d+):(\d+)$/i.exec(cleaned);
  if (!match) return null;
  const season = Number.parseInt(match[2], 10);
  const episode = Number.parseInt(match[3], 10);
  if (!Number.isSafeInteger(season) || !Number.isSafeInteger(episode) || season < 0 || episode < 1) return null;
  return { linkId: match[1], season, episode };
}

export async function buildZipSeriesMeta(link: LinkRow, origin: string) {
  const id = zipSeriesId(link.id);
  const fallbackName = zipSeriesName(link);
  const tmdbSource = link.filename?.trim() || link.displayName;
  const [entries, tmdb] = await Promise.all([
    scanZipVideoEntries(link.originalUrl, await zipSavedHeaders(link)),
    findTmdbMovieMetadata(tmdbSource),
  ]);
  const name = tmdb?.name ? shortenReleaseName(tmdb.name).trim() || fallbackName : fallbackName;
  const poster = link.posterUrl || tmdb?.posterUrl || zipPosterUrl(origin, link.id);
  const background = link.backgroundUrl || tmdb?.backgroundUrl || zipBackgroundUrl(origin);
  const logoUrl = link.logoUrl || tmdb?.logoUrl || generatedTitleLogoUrl(origin, link.id, name);
  const episodeCount = `${entries.length} episode${entries.length === 1 ? "" : "s"}`;
  const cast = tmdb?.cast ?? [];
  const crew = tmdb?.crew ?? [];
  const director = tmdb?.director ?? [];
  const writer = tmdb?.writer ?? [];
  const appExtras = {
    ...(cast.length
      ? {
          cast: cast.map((person) => ({
            name: person.name,
            character: person.character ?? null,
            photo: person.photo ?? null,
            tmdbId: person.tmdbId ?? null,
          })),
        }
      : {}),
    ...(director.length ? { directors: director } : {}),
    ...(writer.length ? { writers: writer } : {}),
    ...(crew.length ? { crew } : {}),
  };

  return {
    meta: {
      id,
      type: "series" as const,
      name,
      poster,
      posterShape: "poster",
      background,
      description:
        `${name} · ${episodeCount} inside a ZIP pack. ` +
        `${tmdb?.description ? `${tmdb.description}\n` : ""}` +
        "Each episode is streamed individually; the full pack isn’t downloaded. Seeking efficiency depends on ZIP compression.",
      ...(logoUrl ? { logo: logoUrl } : {}),
      releaseInfo: tmdb?.releaseInfo ?? episodeCount,
      ...(director.length ? { director } : {}),
      ...(writer.length ? { writer } : {}),
      ...(cast.length ? { cast: cast.map((person) => person.name) } : {}),
      ...(Object.keys(appExtras).length ? { app_extras: appExtras } : {}),
      videos: entries.map((entry) => ({
        id: zipEpisodeId(link.id, entry.season, entry.episode),
        title: entry.title || `Episode ${entry.episode}`,
        season: entry.season,
        episode: entry.episode,
        thumbnail: poster,
        overview: `${entry.baseName} · ${formatBytes(entry.uncompressedSize)}`,
        available: true,
      })),
    },
  };
}

export async function zipSavedHeaders(link: LinkRow): Promise<Record<string, string>> {
  if (link.headerCount === 0 || !link.encryptedHeaders) return {};
  const { headersAad, decryptHeaders } = await import("@/lib/crypto/headers");
  return decryptHeaders(link.encryptedHeaders, headersAad(link.id));
}

function formatBytes(value: number): string {
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(0)} KiB`;
  if (value < 1024 * 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MiB`;
  return `${(value / (1024 * 1024 * 1024)).toFixed(1)} GiB`;
}

export async function buildZipSeriesCatalog(links: LinkRow[], origin: string) {
  const zipLinks = links.filter(isZipLink);
  const metas = [];
  for (const link of zipLinks.slice(0, 20)) {
    try {
      const series = (await buildZipSeriesMeta(link, origin)).meta;
      metas.push({
        id: series.id,
        type: series.type,
        name: series.name,
        poster: series.poster,
        posterShape: series.posterShape,
        background: series.background,
        ...(series.logo ? { logo: series.logo } : {}),
        releaseInfo: series.releaseInfo,
        description: series.description,
      });
    } catch {
      // A broken/expired ZIP doesn't block other saved links. Opening it reports the source error.
    }
  }
  return { metas };
}
