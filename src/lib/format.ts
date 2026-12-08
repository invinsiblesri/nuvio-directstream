import type { LinkStatus, PlaybackMode } from "@/lib/types";

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) {
    return "Size unknown";
  }
  if (bytes === 0) return "0 B";

  const units = ["B", "KB", "MB", "GB", "TB"];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** exponent;
  const digits = value >= 100 || exponent === 0 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(digits)} ${units[exponent]}`;
}

export function formatDateUtc(value: Date | string | null | undefined): string {
  if (!value) return "Never";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Never";
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

export function formatRelativeTime(value: Date | string | null | undefined): string {
  if (!value) return "Never inspected";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Never inspected";

  const diff = Date.now() - date.getTime();
  const future = diff < 0;
  const seconds = Math.abs(Math.round(diff / 1000));

  if (seconds < 45) return future ? "In a moment" : "Just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return future ? `In ${minutes} min` : `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return future ? `In ${hours} hr` : `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return future ? `In ${days} d` : `${days} d ago`;
  return formatDateUtc(date);
}

export const STATUS_LABELS: Record<LinkStatus, string> = {
  ready: "Ready",
  possibly_compatible: "Possibly Compatible",
  auth_required: "Authentication Required",
  unsupported: "Unsupported Format",
  expired: "Link Expired",
  unreachable: "Unreachable",
  unknown: "Unknown",
};

export const STATUS_DESCRIPTIONS: Record<LinkStatus, string> = {
  ready: "The origin declared a video media type.",
  possibly_compatible: "Playback support is unverified. Treat the extension as a hint.",
  auth_required: "The origin wants credentials before it will serve the file.",
  unsupported: "The origin returned something that is not playable media.",
  expired: "The origin returned 404 or 410. The signed URL may have expired.",
  unreachable: "The origin could not be reached or refused the request.",
  unknown: "Not enough information to classify this link.",
};

export const PLAYBACK_LABELS: Record<PlaybackMode, string> = {
  direct: "Direct",
  proxy: "Compatibility proxy",
  player_headers: "Headers sent to player",
  inspect_only: "Inspect only",
};

export function playbackModeLabel(mode: PlaybackMode): string {
  return PLAYBACK_LABELS[mode];
}
