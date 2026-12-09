import {
  enqueueBunnyTranscode,
  getBunnyVideo,
  hasBunnyStreamConfig,
} from "@/lib/bunny-stream";
import {
  copyCloudflareVideoFromUrl,
  getCloudflareVideo,
  hasCloudflareStreamConfig,
} from "@/lib/cloudflare-stream";
import { hostForLog, logInfo, logWarn } from "@/lib/logger";
import { shortenReleaseName } from "@/lib/release-name";
import type { Repository } from "@/lib/repository/interface";
import type { LinkRow, TranscodeProvider } from "@/lib/types";

const REFRESH_AFTER_MS = 20_000;

function preferredProvider(): TranscodeProvider | null {
  if (hasBunnyStreamConfig()) return "bunny";
  if (hasCloudflareStreamConfig()) return "cloudflare";
  return null;
}

function hasAnyTranscodeConfig(): boolean {
  return preferredProvider() !== null;
}

function isEligibleForTranscode(link: LinkRow): boolean {
  if (!hasAnyTranscodeConfig()) return false;
  if (link.headerCount > 0) return false; // Never forward saved headers to a transcoding provider.
  if (link.status !== "ready" && link.status !== "possibly_compatible") return false;

  try {
    const url = new URL(link.originalUrl);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function cleanError(error: unknown): string {
  const message = error instanceof Error ? error.message : "Transcode request failed.";
  return message
    .replace(/https?:\/\/[^\s"']+/gi, "[url]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
}

export async function enqueueTranscode(
  repository: Repository,
  link: LinkRow,
): Promise<LinkRow> {
  const provider = preferredProvider();
  if (!provider || !isEligibleForTranscode(link)) return link;
  if (
    link.transcodeVideoId ||
    link.transcodeStatus === "queued" ||
    link.transcodeStatus === "processing" ||
    link.transcodeStatus === "ready"
  ) {
    return link;
  }

  try {
    const result =
      provider === "bunny"
        ? await enqueueBunnyTranscode({
            url: link.originalUrl,
            name: shortenReleaseName(link.displayName),
          })
        : await copyCloudflareVideoFromUrl({
            url: link.originalUrl,
            name: shortenReleaseName(link.displayName),
            linkId: link.id,
          });

    const updated = await repository.updateLink(link.libraryId, link.id, {
      transcodeProvider: provider,
      transcodeVideoId: result.videoId,
      transcodeStatus: result.status,
      transcodePlaybackUrl: result.playbackUrl,
      transcodeError: result.error,
      transcodeUpdatedAt: new Date(),
    });

    logInfo("transcode.started", {
      host: hostForLog(link.originalUrl),
      provider,
      status: result.status,
    });
    return updated ?? link;
  } catch (error) {
    const message = cleanError(error);
    logWarn("transcode.failed", {
      host: hostForLog(link.originalUrl),
      provider,
      reason: message,
    });

    try {
      const updated = await repository.updateLink(link.libraryId, link.id, {
        transcodeProvider: provider,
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

export async function refreshTranscode(
  repository: Repository,
  link: LinkRow,
): Promise<LinkRow> {
  const provider = link.transcodeProvider;
  if (provider !== "bunny" && provider !== "cloudflare") return link;
  if (provider === "bunny" && !hasBunnyStreamConfig()) return link;
  if (provider === "cloudflare" && !hasCloudflareStreamConfig()) return link;
  if (!link.transcodeVideoId) return link;
  if (link.transcodeStatus === "ready" || link.transcodeStatus === "error") return link;

  const updatedAt = link.transcodeUpdatedAt ? new Date(link.transcodeUpdatedAt).getTime() : 0;
  if (updatedAt && Date.now() - updatedAt < REFRESH_AFTER_MS) return link;

  try {
    const result =
      provider === "bunny"
        ? await getBunnyVideo(link.transcodeVideoId)
        : await getCloudflareVideo(link.transcodeVideoId);
    const updated = await repository.updateLink(link.libraryId, link.id, {
      transcodeProvider: provider,
      transcodeVideoId: result.videoId,
      transcodeStatus: result.status,
      transcodePlaybackUrl: result.playbackUrl,
      transcodeError: result.error,
      transcodeUpdatedAt: new Date(),
    });
    if (result.status === "ready") {
      logInfo("transcode.ready", { host: hostForLog(link.originalUrl), provider });
    }
    return updated ?? link;
  } catch (error) {
    logWarn("transcode.refresh_failed", {
      host: hostForLog(link.originalUrl),
      provider,
      reason: cleanError(error),
    });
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

export async function ensureTranscode(
  repository: Repository,
  link: LinkRow,
): Promise<LinkRow> {
  if (!hasAnyTranscodeConfig() && !link.transcodeVideoId) return link;
  if (!link.transcodeVideoId) return enqueueTranscode(repository, link);
  return refreshTranscode(repository, link);
}

/** Backward-compatible name used by earlier call sites. */
export const ensureCloudflareTranscode = ensureTranscode;
export const enqueueCloudflareTranscode = enqueueTranscode;
export const refreshCloudflareTranscode = refreshTranscode;
