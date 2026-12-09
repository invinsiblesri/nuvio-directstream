import type { TranscodeStatus } from "@/lib/types";

const CLOUDFLARE_API_BASE = "https://api.cloudflare.com/client/v4";
const REQUEST_TIMEOUT_MS = 20_000;

export interface CloudflareTranscodeResult {
  videoId: string;
  status: TranscodeStatus;
  playbackUrl: string | null;
  error: string | null;
}

interface CloudflareVideo {
  uid?: string;
  readyToStream?: boolean;
  playback?: {
    hls?: string;
    dash?: string;
  };
  status?: {
    state?: string;
    errorReasonCode?: string;
    errorReasonText?: string;
  };
}

interface CloudflareResponse<T> {
  success: boolean;
  result?: T;
  errors?: Array<{ code?: number; message?: string }>;
}

export interface CloudflareStreamConfig {
  token: string;
  accountId: string;
}

export function getCloudflareStreamConfig(
  env: NodeJS.ProcessEnv = process.env,
): CloudflareStreamConfig | null {
  const token =
    env.CLOUDFLARE_STREAM_API_TOKEN?.trim() || env.CLOUDFLARE_API_TOKEN?.trim() || "";
  const accountId =
    env.CLOUDFLARE_ACCOUNT_ID?.trim() ||
    env.CLOUDFLARE_STREAM_ACCOUNT_ID?.trim() ||
    env.CF_ACCOUNT_ID?.trim() ||
    "";
  if (!token || !accountId) return null;
  return { token, accountId };
}

export function hasCloudflareStreamConfig(env: NodeJS.ProcessEnv = process.env): boolean {
  return getCloudflareStreamConfig(env) !== null;
}

async function cloudflareRequest<T>(
  config: CloudflareStreamConfig,
  method: "GET" | "POST",
  pathname: string,
  body?: unknown,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${CLOUDFLARE_API_BASE}${pathname}`, {
      method,
      headers: {
        authorization: `Bearer ${config.token}`,
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new Error("Cloudflare Stream request failed.");
  }

  const payload = (await response.json().catch(() => null)) as CloudflareResponse<T> | null;
  if (!response.ok || !payload?.success || !payload.result) {
    const apiMessage = payload?.errors?.[0]?.message?.trim();
    const code = payload?.errors?.[0]?.code;
    throw new Error(
      apiMessage
        ? `Cloudflare Stream error${code ? ` ${code}` : ""}: ${apiMessage}`.slice(0, 300)
        : `Cloudflare Stream request failed (HTTP ${response.status}).`,
    );
  }
  return payload.result;
}

export function normalizeCloudflareVideo(video: CloudflareVideo): CloudflareTranscodeResult {
  if (!video.uid) throw new Error("Cloudflare Stream response did not include a video id.");

  const playbackUrl = video.playback?.hls?.trim() || null;
  const state = video.status?.state?.toLowerCase() || "";
  let status: TranscodeStatus;
  if (state === "error") status = "error";
  else if (state === "ready" || (video.readyToStream && playbackUrl)) status = "ready";
  else if (state === "inprogress" || state === "live-inprogress") status = "processing";
  else status = "queued";

  return {
    videoId: video.uid,
    status,
    playbackUrl: status === "ready" ? playbackUrl : null,
    error:
      status === "error"
        ? (video.status?.errorReasonText?.trim() ||
          video.status?.errorReasonCode?.trim() ||
          "Cloudflare Stream could not transcode this source.")
        : null,
  };
}

export async function copyCloudflareVideoFromUrl(input: {
  url: string;
  name: string;
  linkId: string;
}): Promise<CloudflareTranscodeResult> {
  const config = getCloudflareStreamConfig();
  if (!config) throw new Error("Cloudflare Stream is not configured.");

  const video = await cloudflareRequest<CloudflareVideo>(
    config,
    "POST",
    `/accounts/${encodeURIComponent(config.accountId)}/stream/copy`,
    {
      input: input.url,
      name: input.name.slice(0, 200),
      meta: { name: input.name.slice(0, 200), linkId: input.linkId },
      creator: "directstream",
      requireSignedURLs: false,
    },
  );
  return normalizeCloudflareVideo(video);
}

export async function getCloudflareVideo(videoId: string): Promise<CloudflareTranscodeResult> {
  const config = getCloudflareStreamConfig();
  if (!config) throw new Error("Cloudflare Stream is not configured.");

  const video = await cloudflareRequest<CloudflareVideo>(
    config,
    "GET",
    `/accounts/${encodeURIComponent(config.accountId)}/stream/${encodeURIComponent(videoId)}`,
  );
  return normalizeCloudflareVideo(video);
}
