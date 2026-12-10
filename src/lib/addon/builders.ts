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

  const stream: AddonStream = {
    name: proxy ? "DirectStream Proxy" : "DirectStream",
    title: shortenReleaseName(link.displayName),
    description: description.join(" · "),
    url,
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

  const streams: AddonStream[] = [stream];
  if (playbackModeOf(link) !== "inspect_only") {
    streams.push({
      name: "DirectStream Movi",
      title: shortenReleaseName(link.displayName),
      description:
        "Open in Movi · original high bitrate · browser/device codec support varies",
      externalUrl: `${trimOrigin(options.origin)}/${encodeURIComponent(options.token)}/movi/${encodeURIComponent(link.id)}`,
    });
  }

  const transcodeUrl = link.transcodePlaybackUrl?.trim();
  if (link.transcodeStatus === "ready" && transcodeUrl) {
    try {
      const parsed = new URL(transcodeUrl);
      const isCloudflarePlayback =
        parsed.protocol === "https:" &&
        (parsed.hostname === "cloudflarestream.com" ||
          parsed.hostname.endsWith(".cloudflarestream.com"));
      const isBunnyPlayback =
        parsed.protocol === "https:" && parsed.hostname.endsWith(".b-cdn.net");
      if (isCloudflarePlayback || isBunnyPlayback) {
        const transcodeHints: NonNullable<AddonStream["behaviorHints"]> = {};
        if (streamFilename) transcodeHints.filename = streamFilename;
        streams.push({
          name: "DirectStream Transcode",
          title: shortenReleaseName(link.displayName),
          description: [
            link.transcodeProvider === "bunny" ? "Bunny Stream" : "Cloudflare Stream",
            "1080p H.264/AAC",
            "Transcoded",
            ...(link.mime ? [link.mime] : []),
            ...(link.size !== null ? [formatBytes(link.size)] : []),
          ].join(" · "),
          url: transcodeUrl,
          ...(Object.keys(transcodeHints).length ? { behaviorHints: transcodeHints } : {}),
        });
      }
    } catch {
      // Ignore a malformed stored playback URL; the original stream remains available.
    }
  }

  return { streams };
}
