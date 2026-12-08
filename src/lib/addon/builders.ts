import {
  APP_DESCRIPTION,
  APP_ID,
  APP_NAME,
  APP_VERSION,
  CATALOG_ID,
  CATALOG_NAME,
  ID_PREFIX,
  PAGE_SIZE,
} from "@/lib/constants";
import { formatBytes, formatDateUtc, STATUS_LABELS } from "@/lib/format";
import { directStreamId, needsProxyOf, playbackModeOf } from "@/lib/links";
import type { LinkRow } from "@/lib/types";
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
    types: ["movie"],
    idPrefixes: [ID_PREFIX],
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
    metas: links.map((link) => ({
      id: directStreamId(link.id),
      type: "movie",
      name: link.displayName,
      poster: posterUrl(origin, link.id),
      posterShape: "poster",
      background: backgroundUrl(origin),
      description: shortDescription(link),
    })),
  };
}

export function buildMeta(link: LinkRow, origin: string) {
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

  return {
    meta: {
      id: directStreamId(link.id),
      type: "movie",
      name: link.displayName,
      poster: posterUrl(origin, link.id),
      background: backgroundUrl(origin),
      description: lines.join("\n"),
    },
  };
}

export interface StreamBuildOptions {
  origin: string;
  token: string;
  /** Only supplied when the user explicitly enabled player headers. */
  exposedHeaders?: Record<string, string>;
}

export function buildStream(link: LinkRow, options: StreamBuildOptions) {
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

  const stream: {
    name: string;
    title: string;
    description: string;
    url: string;
    behaviorHints?: {
      filename?: string;
      videoSize?: number;
      notWebReady?: boolean;
      proxyHeaders?: { request: Record<string, string> };
    };
  } = {
    name: proxy ? "DirectStream Proxy" : "DirectStream",
    title: link.displayName,
    description: description.join(" · "),
    url,
  };

  const hints: NonNullable<typeof stream.behaviorHints> = {};
  if (link.filename) hints.filename = link.filename;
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
