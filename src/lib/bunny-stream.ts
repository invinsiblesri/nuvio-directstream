import type { TranscodeStatus } from "@/lib/types";

const BUNNY_API_BASE = "https://video.bunnycdn.com";
const REQUEST_TIMEOUT_MS = 20_000;

export interface BunnyStreamConfig {
  apiKey: string;
  libraryId: string;
  cdnHostname: string;
}

export interface BunnyTranscodeResult {
  videoId: string;
  status: TranscodeStatus;
  playbackUrl: string | null;
  error: string | null;
}

interface BunnyVideo {
  guid?: string;
  id?: string;
  status?: number;
  playlistUrl?: string | null;
  encodeProgress?: number;
}

interface BunnyStatusResponse {
  success?: boolean;
  message?: string | null;
  statusCode?: number;
}

export function getBunnyStreamConfig(
  env: NodeJS.ProcessEnv = process.env,
): BunnyStreamConfig | null {
  const apiKey = env.BUNNY_STREAM_API_KEY?.trim() || env.BUNNY_API_KEY?.trim() || "";
  const libraryId = env.BUNNY_VIDEO_LIBRARY_ID?.trim() || env.BUNNY_LIBRARY_ID?.trim() || "";
  if (!apiKey || !libraryId) return null;
  const cdnHostname =
    env.BUNNY_CDN_HOSTNAME?.trim().replace(/^https?:\/\//, "").replace(/\/$/, "") ||
    `vz-${libraryId}.b-cdn.net`;
  return { apiKey, libraryId, cdnHostname };
}

export function hasBunnyStreamConfig(env: NodeJS.ProcessEnv = process.env): boolean {
  return getBunnyStreamConfig(env) !== null;
}

function playlistUrlFor(config: BunnyStreamConfig, guid: string): string {
  return `https://${config.cdnHostname}/${encodeURIComponent(guid)}/playlist.m3u8`;
}

export function normalizeBunnyVideo(
  video: BunnyVideo,
  config: BunnyStreamConfig,
): BunnyTranscodeResult {
  const videoId = video.guid || video.id || "";
  if (!videoId) throw new Error("Bunny Stream response did not include a video id.");

  const rawStatus = typeof video.status === "number" ? video.status : 0;
  let status: TranscodeStatus;
  if (rawStatus === 5 || rawStatus === 6) status = "error";
  else if (rawStatus === 4 || rawStatus === 8) status = "ready";
  else if (rawStatus === 2 || rawStatus === 3 || rawStatus === 7) status = "processing";
  else status = "queued";

  const playbackUrl =
    status === "ready" ? video.playlistUrl?.trim() || playlistUrlFor(config, videoId) : null;

  return {
    videoId,
    status,
    playbackUrl,
    error: status === "error" ? "Bunny Stream could not transcode this source." : null,
  };
}

async function bunnyRequest<T>(
  config: BunnyStreamConfig,
  method: "GET" | "POST" | "PUT",
  pathname: string,
  body?: unknown,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BUNNY_API_BASE}${pathname}`, {
      method,
      headers: {
        AccessKey: config.apiKey,
        accept: "application/json",
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new Error("Bunny Stream request failed.");
  }

  const payload = (await response.json().catch(() => null)) as T | BunnyStatusResponse | null;
  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "message" in payload
        ? String((payload as BunnyStatusResponse).message || "").trim()
        : "";
    throw new Error(
      message
        ? `Bunny Stream error (HTTP ${response.status}): ${message}`.slice(0, 300)
        : `Bunny Stream request failed (HTTP ${response.status}).`,
    );
  }
  if (payload && typeof payload === "object" && "success" in payload) {
    const statusPayload = payload as BunnyStatusResponse;
    if (statusPayload.success === false) {
      throw new Error(
        `Bunny Stream error: ${statusPayload.message || "request failed"}`.slice(0, 300),
      );
    }
  }
  if (!payload) throw new Error(`Bunny Stream request failed (HTTP ${response.status}).`);
  return payload as T;
}

export async function createBunnyVideo(title: string): Promise<string> {
  const config = getBunnyStreamConfig();
  if (!config) throw new Error("Bunny Stream is not configured.");

  const video = await bunnyRequest<BunnyVideo>(
    config,
    "POST",
    `/library/${encodeURIComponent(config.libraryId)}/videos`,
    { title: title.slice(0, 200) },
  );
  const guid = video.guid || video.id || "";
  if (!guid) throw new Error("Bunny Stream did not return a video id.");
  return guid;
}

export async function fetchBunnyVideoFromUrl(input: {
  videoId: string;
  url: string;
  headers?: Record<string, string>;
}): Promise<void> {
  const config = getBunnyStreamConfig();
  if (!config) throw new Error("Bunny Stream is not configured.");

  await bunnyRequest<BunnyStatusResponse>(
    config,
    "POST",
    `/library/${encodeURIComponent(config.libraryId)}/videos/${encodeURIComponent(input.videoId)}/fetch`,
    {
      url: input.url,
      ...(input.headers && Object.keys(input.headers).length ? { headers: input.headers } : {}),
    },
  );
}

export async function getBunnyVideo(videoId: string): Promise<BunnyTranscodeResult> {
  const config = getBunnyStreamConfig();
  if (!config) throw new Error("Bunny Stream is not configured.");

  const video = await bunnyRequest<BunnyVideo>(
    config,
    "GET",
    `/library/${encodeURIComponent(config.libraryId)}/videos/${encodeURIComponent(videoId)}`,
  );
  return normalizeBunnyVideo(video, config);
}

export async function enqueueBunnyTranscode(input: {
  url: string;
  name: string;
  headers?: Record<string, string>;
}): Promise<BunnyTranscodeResult> {
  const config = getBunnyStreamConfig();
  if (!config) throw new Error("Bunny Stream is not configured.");

  // Current Bunny API: POST /videos/fetch creates + fetches in one call and
  // returns an `id` (the video guid) alongside the status envelope.
  const fetched = await bunnyRequest<BunnyStatusResponse & { id?: string; guid?: string }>(
    config,
    "POST",
    `/library/${encodeURIComponent(config.libraryId)}/videos/fetch`,
    {
      url: input.url,
      title: input.name.slice(0, 200),
      ...(input.headers && Object.keys(input.headers).length ? { headers: input.headers } : {}),
    },
  );
  const videoId = fetched.guid || fetched.id || "";
  if (!videoId) throw new Error("Bunny Stream fetch did not return a video id.");

  try {
    return await getBunnyVideo(videoId);
  } catch {
    return { videoId, status: "queued", playbackUrl: null, error: null };
  }
}
