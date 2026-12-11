import {
  APP_DESCRIPTION,
  APP_ID,
  APP_NAME,
  APP_VERSION,
  CATALOG_ID,
  CATALOG_NAME,
  PAGE_SIZE,
} from "@/lib/constants";
import { formatBytes, formatDateUtc, STATUS_LABELS } from "@/lib/format";
import { playbackFilename, shortenReleaseName } from "@/lib/release-name";
import {
  detectReleaseLanguageHints,
  languageFlag,
  languageFlagUrl,
} from "@/lib/source-language-hints";
import {
  detectSourceQualityTags,
  qualityBadgeImageUrl,
} from "@/lib/source-quality-tags";
import {
  DIRECTSTREAM_ZIP_CATALOG_ID,
  DIRECTSTREAM_ZIP_NAME,
  isZipLink,
  zipSeriesId,
} from "@/lib/addon/zip-series";
import { directStreamId, needsProxyOf, playbackModeOf } from "@/lib/links";
import type { LinkRow } from "@/lib/types";
import type { TmdbMovieMetadata } from "@/lib/tmdb";
import { posterIndexForId } from "@/lib/url";

function trimOrigin(origin: string): string {
  return origin.replace(/\/$/, "");
}

function brand(origin: string, path: string): string {
  return `${trimOrigin(origin)}${path}`;
}

export function posterUrl(origin: string, linkId: string): string {
  return brand(origin, `/brand/posters/poster-${posterIndexForId(linkId)}.jpg`);
}

export function backgroundUrl(origin: string): string {
  return brand(origin, "/brand/background.jpg");
}

export function logoUrl(origin: string): string {
  return brand(origin, "/brand/logo.png");
}

export function buildManifest(origin: string) {
  return {
    id: APP_ID,
    version: APP_VERSION,
    name: APP_NAME,
    description: APP_DESCRIPTION,
    logo: logoUrl(origin),
    types: ["movie", "series"],
    // Receive existing Nuvio titles, not only our own directstream: ids.
    // Per-title matching happens inside the token-scoped stream handler.
    resources: ["catalog", "meta", "stream"],
    catalogs: [
      {
        type: "movie",
        id: CATALOG_ID,
        name: CATALOG_NAME,
        extra: [{ name: "skip" }],
        pageSize: PAGE_SIZE,
      },
      {
        type: "series",
        id: DIRECTSTREAM_PLAYLIST_ID,
        name: DIRECTSTREAM_PLAYLIST_NAME,
        extra: [{ name: "skip" }],
        pageSize: PAGE_SIZE,
      },
      {
        type: "series",
        id: DIRECTSTREAM_ZIP_CATALOG_ID,
        name: DIRECTSTREAM_ZIP_NAME,
        extra: [{ name: "skip" }],
        pageSize: PAGE_SIZE,
      },
    ],
    behaviorHints: {
      configurable: true,
    },
  };
}

function shortDescription(link: LinkRow): string {
  const pieces = [link.host, STATUS_LABELS[link.status]];
  if (link.mime) pieces.push(link.mime);
  if (link.size !== null) pieces.push(formatBytes(link.size));
  return pieces.join(" · ");
}

export function buildCatalog(links: LinkRow[], origin: string) {
  return {
    metas: links.map((link) => {
      const displayName = shortenReleaseName(link.displayName);
      return {
        id: directStreamId(link.id),
        type: "movie",
        name: displayName,
        poster: link.posterUrl ?? posterUrl(origin, link.id),
        posterShape: "poster",
        background: link.backgroundUrl ?? backgroundUrl(origin),
        ...(link.logoUrl ? { logo: link.logoUrl } : {}),
        ...(link.releaseYear ? { releaseInfo: String(link.releaseYear) } : {}),
        description: shortDescription(link),
      };
    }),
  };
}

export function buildMeta(
  link: LinkRow,
  origin: string,
  metadata: TmdbMovieMetadata | null = null,
) {
  const lines = [
    `Source host: ${link.host}`,
    `Status: ${STATUS_LABELS[link.status]} — ${link.statusDetail ?? "No detail recorded."}`,
    `Type: ${link.mime ?? "unknown"}${link.size !== null ? ` · ${formatBytes(link.size)}` : ""}`,
    `Range requests: ${
      link.rangeSupported === null ? "unknown" : link.rangeSupported ? "supported" : "not advertised"
    }`,
    `Request headers: ${
      link.headerCount > 0 ? `${link.headerCount} saved (values hidden)` : "none"
    }`,
    `Playback mode: ${playbackModeOf(link)}`,
    `Inspected: ${formatDateUtc(link.inspectedAt)}`,
    "Codecs, audio tracks, and subtitles were not inspected.",
  ];

  if (needsProxyOf(link)) {
    lines.push(
      "This link has saved request headers. Enable the compatibility proxy in DirectStream to send them during playback.",
    );
  }

  const cast = metadata?.cast ?? [];
  const crew = metadata?.crew ?? [];
  const director = metadata?.director ?? [];
  const writer = metadata?.writer ?? [];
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
      id: directStreamId(link.id),
      type: "movie",
      name: shortenReleaseName(link.displayName),
      poster: link.posterUrl ?? posterUrl(origin, link.id),
      background: link.backgroundUrl ?? backgroundUrl(origin),
      ...(link.logoUrl ? { logo: link.logoUrl } : {}),
      ...(link.releaseYear ? { releaseInfo: String(link.releaseYear) } : {}),
      ...(director.length ? { director } : {}),
      ...(writer.length ? { writer } : {}),
      ...(cast.length ? { cast: cast.map((person) => person.name) } : {}),
      ...(Object.keys(appExtras).length ? { app_extras: appExtras } : {}),
      description: lines.join("\n"),
    },
  };
}

export const DIRECTSTREAM_PLAYLIST_ID = "directstream-playlist";
export const DIRECTSTREAM_PLAYLIST_NAME = "DirectStream Playlist";

function playlistEpisodeId(episodeNumber: number): string {
  return `${DIRECTSTREAM_PLAYLIST_ID}:1:${episodeNumber}`;
}

export function buildSeriesPlaylistMeta(links: LinkRow[], origin: string) {
  const poster = links.find((link) => link.posterUrl)?.posterUrl ?? posterUrl(origin, "playlist");
  const background = links.find((link) => link.backgroundUrl)?.backgroundUrl ?? backgroundUrl(origin);
  const sourceLinks = links.filter((link) => isZipLink(link) || playbackModeOf(link) !== "inspect_only");

  return {
    meta: {
      id: DIRECTSTREAM_PLAYLIST_ID,
      type: "series" as const,
      name: DIRECTSTREAM_PLAYLIST_NAME,
      poster,
      posterShape: "poster",
      background,
      description:
        "Saved DirectStream links as an ordered playlist. Episodes are separate authorized sources, not chapters inside one movie.",
      releaseInfo: `${sourceLinks.length} episode${sourceLinks.length === 1 ? "" : "s"}`,
      videos: sourceLinks.map((link, index) => {
        const episodeNumber = index + 1;
        const title = shortenReleaseName(link.displayName).trim() || `Episode ${episodeNumber}`;
        return {
          id: playlistEpisodeId(episodeNumber),
          title,
          season: 1,
          episode: episodeNumber,
          released: link.inspectedAt?.toISOString(),
          thumbnail: link.posterUrl ?? posterUrl(origin, link.id),
          overview: `${link.host} · ${link.mime ?? "Direct stream"}`,
          available: playbackModeOf(link) !== "inspect_only",
        };
      }),
    },
  };
}

export function buildSeriesPlaylistCatalog(links: LinkRow[], origin: string) {
  const series = buildSeriesPlaylistMeta(links, origin).meta;
  return {
    metas: [
      {
        id: series.id,
        type: "series",
        name: series.name,
        poster: series.poster,
        posterShape: series.posterShape,
        background: series.background,
        releaseInfo: series.releaseInfo,
        description: series.description,
      },
    ],
  };
}

export function parsePlaylistEpisode(value: string): number | null {
  const cleaned = value.endsWith(".json") ? value.slice(0, -5) : value;
  const match = new RegExp(`^${DIRECTSTREAM_PLAYLIST_ID}:1:(\\d+)$`, "i").exec(cleaned);
  if (!match) return null;
  const episodeNumber = Number.parseInt(match[1], 10);
  if (!Number.isSafeInteger(episodeNumber) || episodeNumber < 1) return null;
  return episodeNumber;
}

export function buildTitleAddInStream(options: {
  origin: string;
  token: string;
  type: "movie" | "series";
  id: string;
  title?: string;
}): AddonStream {
  const query = new URLSearchParams({ type: options.type, id: options.id });
  if (options.title?.trim()) query.set("title", options.title.trim().slice(0, 200));

  return {
    name: "DirectStream",
    title: "Add Direct Link",
    description:
      "Paste an authorized URL · streamed, not downloaded · movie & series",
    externalUrl: `${trimOrigin(options.origin)}/${encodeURIComponent(options.token)}/configure?${query.toString()}`,
  };
}

export interface AddonStream {
  name: string;
  title: string;
  description?: string;
  url?: string;
  externalUrl?: string;
  /** Language badges rendered by Nuvio; release-tag hints are not verified tracks. */
  badges?: Array<{
    name: string;
    imageURL: string;
    tagColor: string;
    tagStyle: string;
    textColor: string;
    borderColor: string;
  }>;
  /** Protocol extensions for Nuvio builds that expose source language lists. */
  audioLanguages?: string[];
  subtitleLanguages?: string[];
  /** Quality/release tags inferred from source naming; not verified media inspection. */
  qualityTags?: string[];
  behaviorHints?: {
    filename?: string;
    videoSize?: number;
    notWebReady?: boolean;
    proxyHeaders?: { request: Record<string, string> };
    bingeGroup?: string;
    videoHash?: string;
    videoSizeBytes?: number;
    [key: string]: unknown;
  };
}

export interface StreamBuildOptions {
  origin: string;
  token: string;
  /** Only supplied when the user explicitly enabled player headers. */
  exposedHeaders?: Record<string, string>;
}

function languageBadge(name: string, kind: "Audio" | "Subtitles"): NonNullable<AddonStream["badges"]>[number] | null {
  const imageURL = languageFlagUrl(name);
  if (!imageURL) return null;
  return {
    name: `${kind} · ${name}`,
    imageURL,
    tagColor: "#2189ff",
    tagStyle: "filled",
    textColor: "#ffffff",
    borderColor: "#2189ff",
  };
}

function buildZipStream(link: LinkRow, origin: string, fullTitle: string): AddonStream {
  const releaseHints = detectReleaseLanguageHints([
    link.displayName,
    link.filename,
    link.originalUrl,
  ]);
  const audioLanguages = releaseHints.audioLanguages;
  const subtitleLanguages = releaseHints.subtitleLanguages;
  const languageChips = (languages: string[]) =>
    languages.map((name) => `${languageFlag(name)} ${name}`).join(", ");
  const audioLine = audioLanguages.length
    ? `Audio languages (release tag; unverified): ${languageChips(audioLanguages)}`
    : "Audio languages: Not reported";
  const subtitleLine = subtitleLanguages.length
    ? `Subtitles (release tag; unverified): ${languageChips(subtitleLanguages)}`
    : releaseHints.hasSubtitleTag
      ? "Subtitles: Included; languages not reported"
      : "Subtitles: Not reported";

  const qualityTags = detectSourceQualityTags([
    link.displayName,
    link.filename,
    link.originalUrl,
  ]);
  const qualityBadges = qualityTags.map((quality) => ({
    name: quality.label,
    imageURL: qualityBadgeImageUrl(trimOrigin(origin), quality),
    tagColor: quality.accent,
    tagStyle: "filled",
    textColor: "#ffffff",
    borderColor: quality.accent,
  }));
  const languageBadges = [
    ...audioLanguages.map((name) => languageBadge(name, "Audio")),
    ...subtitleLanguages.map((name) => languageBadge(name, "Subtitles")),
  ].filter((badge): badge is NonNullable<typeof badge> => badge !== null);
  const badges = [...qualityBadges, ...languageBadges];

  return {
    name: fullTitle,
    title: fullTitle,
    description: [
      `DirectStream ZIP · ordered episodes inside one archive · stream individual episodes · no full pack download`,
      `Source · DirectStream ZIP`,
      audioLine,
      subtitleLine,
      qualityTags.length
        ? `Quality tags (release tag; unverified): ${qualityTags.map((quality) => quality.label).join(" · ")}`
        : "Quality tags: Not reported",
      "Release tags come from source naming only; they aren’t verified media inspection or output.",
    ].join("\n"),
    externalUrl: `nuvio://series/${encodeURIComponent(zipSeriesId(link.id))}`,
    audioLanguages,
    subtitleLanguages,
    qualityTags: qualityTags.map((quality) => quality.label),
    ...(badges.length ? { badges } : {}),
  };
}

export function buildStream(link: LinkRow, options: StreamBuildOptions): { streams: AddonStream[] } {
  const proxy = link.proxyEnabled;
  const url = proxy
    ? `${trimOrigin(options.origin)}/${encodeURIComponent(options.token)}/play/${link.id}`
    : link.originalUrl;

  const description: string[] = [];
  if (link.mime) description.push(link.mime);
  if (link.size !== null) description.push(formatBytes(link.size));
  description.push(STATUS_LABELS[link.status]);

  if (proxy) description.push("Compatibility proxy");
  if (needsProxyOf(link)) {
    description.push(
      "Saved request headers are not sent to the player. Enable the compatibility proxy in DirectStream to play this link.",
    );
  }
  if (link.status === "auth_required" && link.headerCount === 0) {
    description.push("The origin requires authentication.");
  }
  if (link.exposeHeaders && options.exposedHeaders) {
    description.push("Request headers are sent to your player.");
  }

  const fullTitle =
    shortenReleaseName(link.displayName).trim() || link.displayName.trim() || "Untitled link";

  if (isZipLink(link)) {
    return { streams: [buildZipStream(link, trimOrigin(options.origin), fullTitle)] };
  }

  const releaseHints = detectReleaseLanguageHints([
    link.displayName,
    link.filename,
    link.originalUrl,
  ]);
  const audioLanguages = releaseHints.audioLanguages;
  const subtitleLanguages = releaseHints.subtitleLanguages;
  const languageChips = (languages: string[]) =>
    languages.map((name) => `${languageFlag(name)} ${name}`).join(", ");
  const audioLine = audioLanguages.length
    ? `Audio languages (release tag; unverified): ${languageChips(audioLanguages)}`
    : "Audio languages: Not reported";
  const subtitleLine = subtitleLanguages.length
    ? `Subtitles (release tag; unverified): ${languageChips(subtitleLanguages)}`
    : releaseHints.hasSubtitleTag
      ? "Subtitles: Included; languages not reported"
      : "Subtitles: Not reported";

  description.push(`Source · ${proxy ? "DirectStream Proxy" : "DirectStream"}`, audioLine, subtitleLine);

  const languageBadges = [
    ...audioLanguages.map((name) => languageBadge(name, "Audio")),
    ...subtitleLanguages.map((name) => languageBadge(name, "Subtitles")),
  ].filter((badge): badge is NonNullable<typeof badge> => badge !== null);
  const qualityTags = detectSourceQualityTags([
    link.displayName,
    link.filename,
    link.originalUrl,
  ]);
  const qualityBadges = qualityTags.map((quality) => ({
    name: quality.label,
    imageURL: qualityBadgeImageUrl(trimOrigin(options.origin), quality),
    tagColor: quality.accent,
    tagStyle: "filled",
    textColor: "#ffffff",
    borderColor: quality.accent,
  }));
  const badges = [...qualityBadges, ...languageBadges];
  if (qualityTags.length) {
    description.push(
      `Quality tags (release tag; unverified): ${qualityTags.map((quality) => quality.label).join(" · ")}`,
    );
  }

  const stream: AddonStream = {
    name: fullTitle,
    title: fullTitle,
    description: description.join("\n"),
    url,
    audioLanguages,
    subtitleLanguages,
    qualityTags: qualityTags.map((quality) => quality.label),
    ...(badges.length ? { badges } : {}),
  };

  const hints: NonNullable<typeof stream.behaviorHints> = {};
  const streamFilename = playbackFilename(link);
  if (streamFilename) hints.filename = streamFilename;
  if (link.size !== null) hints.videoSize = link.size;

  if (link.exposeHeaders && options.exposedHeaders) {
    hints.proxyHeaders = { request: options.exposedHeaders };
    // Stremio's protocol requires this whenever proxyHeaders is used.
    hints.notWebReady = true;
  } else if (!proxy && link.originalUrl.startsWith("http://")) {
    hints.notWebReady = true;
  }

  if (Object.keys(hints).length > 0) stream.behaviorHints = hints;

  return { streams: [stream] };
}
