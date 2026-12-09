import {
  copyCloudflareVideoFromUrl,
  getCloudflareVideo,
  hasCloudflareStreamConfig,
} from "@/lib/cloudflare-stream";
import { hostForLog, logInfo, logWarn } from "@/lib/logger";
import { shortenReleaseName } from "@/lib/release-name";
import type { Repository } from "@/lib/repository/interface";
import type { LinkRow } from "@/lib/types";

const REFRESH_AFTER_MS = 20_000;

function isEligibleForTranscode(link: LinkRow): boolean {
  if (!hasCloudflareStreamConfig()) return false;
  if (link.transcodeProvider && link.transcodeProvider !== "cloudflare") return false;
  if (link.headerCount > 0) return false; // Cloudflare copy cannot send saved headers.
  if (link.status !== "ready" && link.status !== "possibly_compatible") return false;

  try {
    const url = new URL(link.originalUrl);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function cleanError(error: unknown): string {
  const message = error instanceof Error ? error.message : "Cloudflare Stream request failed.";
  return message
    .replace(/https?:\/\/[^\s"']+/gi, "[url]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
}

export async function enqueueCloudflareTranscode(
  repository: Repository,
  link: LinkRow,
): Promise<LinkRow> {
  if (!isEligibleForTranscode(link)) return link;
  if (link.transcodeVideoId || link.transcodeStatus === "queued" || link.transcodeStatus === "processing" || link.transcodeStatus === "ready") {
    return link;
  }

  try {
    const result = await copyCloudflareVideoFromUrl({
      url: link.originalUrl,
      name: shortenReleaseName(link.displayName),
      linkId: link.id,
    });

    const updated = await repository.updateLink(link.libraryId, link.id, {
      transcodeProvider: "cloudflare",
      transcodeVideoId: result.videoId,
      transcodeStatus: result.status,
      transcodePlaybackUrl: result.playbackUrl,
      transcodeError: result.error,
      transcodeUpdatedAt: new Date(),
    });

    logInfo("transcode.cloudflare_started", {
      host: hostForLog(link.originalUrl),
      status: result.status,
    });
    return updated ?? link;
  } catch (error) {
    const message = cleanError(error);
    logWarn("transcode.cloudflare_failed", {
      host: hostForLog(link.originalUrl),
      reason: message,
    });

    try {
      const updated = await repository.updateLink(link.libraryId, link.id, {
        transcodeProvider: "cloudflare",
        transcodeVideoId: null,
        transcodeStatus: "error",
        transcodePlaybackUrl: null,
        transcodeError: message,
        transcodeUpdatedAt: new Date(),
      });
      return updated ?? link;
    } catch {
      return link;
    }
  }
}

export async function refreshCloudflareTranscode(
  repository: Repository,
  link: LinkRow,
): Promise<LinkRow> {
  if (!hasCloudflareStreamConfig()) return link;
  if (link.transcodeProvider !== "cloudflare" || !link.transcodeVideoId) return link;
  if (link.transcodeStatus === "ready" || link.transcodeStatus === "error") return link;

  const updatedAt = link.transcodeUpdatedAt ? new Date(link.transcodeUpdatedAt).getTime() : 0;
  if (updatedAt && Date.now() - updatedAt < REFRESH_AFTER_MS) return link;

  try {
    const result = await getCloudflareVideo(link.transcodeVideoId);
    const updated = await repository.updateLink(link.libraryId, link.id, {
      transcodeProvider: "cloudflare",
      transcodeVideoId: result.videoId,
      transcodeStatus: result.status,
      transcodePlaybackUrl: result.playbackUrl,
      transcodeError: result.error,
      transcodeUpdatedAt: new Date(),
    });
    if (result.status === "ready") {
      logInfo("transcode.cloudflare_ready", { host: hostForLog(link.originalUrl) });
    }
    return updated ?? link;
  } catch (error) {
    logWarn("transcode.cloudflare_refresh_failed", {
      host: hostForLog(link.originalUrl),
      reason: cleanError(error),
    });
    // Throttle the next refresh without turning a transient failure into a permanent error.
    try {
      const updated = await repository.updateLink(link.libraryId, link.id, {
        transcodeUpdatedAt: new Date(),
      });
      return updated ?? link;
    } catch {
      return link;
    }
  }
}

export async function ensureCloudflareTranscode(
  repository: Repository,
  link: LinkRow,
): Promise<LinkRow> {
  if (!hasCloudflareStreamConfig()) return link;
  if (!link.transcodeVideoId) return enqueueCloudflareTranscode(repository, link);
  return refreshCloudflareTranscode(repository, link);
}
