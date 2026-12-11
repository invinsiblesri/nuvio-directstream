import { shortenReleaseName } from "@/lib/release-name";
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
  const poster = link.posterUrl ?? zipPosterUrl(origin, link.id);
  const background = link.backgroundUrl ?? zipBackgroundUrl(origin);
  const name = zipSeriesName(link);
  const entries = await scanZipVideoEntries(link.originalUrl, await zipSavedHeaders(link));

  return {
    meta: {
      id,
      type: "series" as const,
      name,
      poster,
      posterShape: "poster",
      background,
      description:
        `${name} · ${entries.length} episode${entries.length === 1 ? "" : "s"} inside a ZIP pack. ` +
        "Each episode is streamed individually; the full pack isn’t downloaded. Seeking efficiency depends on ZIP compression.",
      ...(link.logoUrl ? { logo: link.logoUrl } : {}),
      releaseInfo: `${entries.length} episode${entries.length === 1 ? "" : "s"}`,
      videos: entries.map((entry) => ({
        id: zipEpisodeId(link.id, entry.season, entry.episode),
        title: entry.title || `Episode ${entry.episode}`,
        season: entry.season,
        episode: entry.episode,
        thumbnail: link.posterUrl ?? zipPosterUrl(origin, link.id),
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
        releaseInfo: series.releaseInfo,
        description: series.description,
      });
    } catch {
      // A broken/expired ZIP doesn't block other saved links. Opening it reports the source error.
    }
  }
  return { metas };
}
