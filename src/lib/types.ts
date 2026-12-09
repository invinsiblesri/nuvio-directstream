export type LinkStatus =
  | "ready"
  | "possibly_compatible"
  | "auth_required"
  | "unsupported"
  | "expired"
  | "unreachable"
  | "unknown";

export type TitleStreamType = "movie" | "series";

export interface TitleStreamInput {
  id: string;
  libraryId: string;
  targetType: TitleStreamType;
  targetId: string;
  linkId: string;
}

export type PlaybackMode =
  | "direct"
  | "proxy"
  | "inspect_only"
  | "player_headers";

export type TranscodeProvider = "cloudflare" | "bunny";
export type TranscodeStatus = "queued" | "processing" | "ready" | "error";

export interface LibraryRow {
  id: string;
  tokenHash: string;
  createdAt: Date;
}

export interface LinkRow {
  id: string;
  libraryId: string;
  originalUrl: string;
  normalizedUrlHash: string;
  displayName: string;
  host: string;
  status: LinkStatus;
  statusDetail: string | null;
  httpStatus: number | null;
  inspectedAt: Date | null;
  size: number | null;
  mime: string | null;
  rangeSupported: boolean | null;
  authRequired: boolean | null;
  filename: string | null;
  finalHost: string | null;
  encryptedHeaders: string | null;
  headerCount: number;
  proxyEnabled: boolean;
  exposeHeaders: boolean;
  posterUrl?: string | null;
  logoUrl?: string | null;
  backgroundUrl?: string | null;
  releaseYear?: number | null;
  transcodeProvider?: TranscodeProvider | string | null;
  transcodeVideoId?: string | null;
  transcodeStatus?: TranscodeStatus | null;
  transcodePlaybackUrl?: string | null;
  transcodeError?: string | null;
  transcodeUpdatedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewLinkRow {
  id: string;
  libraryId: string;
  originalUrl: string;
  normalizedUrlHash: string;
  displayName: string;
  host: string;
  status: LinkStatus;
  statusDetail: string | null;
  httpStatus: number | null;
  inspectedAt: Date | null;
  size: number | null;
  mime: string | null;
  rangeSupported: boolean | null;
  authRequired: boolean | null;
  filename: string | null;
  finalHost: string | null;
  encryptedHeaders: string | null;
  headerCount: number;
  proxyEnabled: boolean;
  exposeHeaders: boolean;
  posterUrl?: string | null;
  logoUrl?: string | null;
  backgroundUrl?: string | null;
  releaseYear?: number | null;
  transcodeProvider?: TranscodeProvider | string | null;
  transcodeVideoId?: string | null;
  transcodeStatus?: TranscodeStatus | null;
  transcodePlaybackUrl?: string | null;
  transcodeError?: string | null;
  transcodeUpdatedAt?: Date | null;
}

export interface LinkPatch {
  displayName?: string;
  originalUrl?: string;
  normalizedUrlHash?: string;
  host?: string;
  status?: LinkStatus;
  statusDetail?: string | null;
  httpStatus?: number | null;
  inspectedAt?: Date | null;
  size?: number | null;
  mime?: string | null;
  rangeSupported?: boolean | null;
  authRequired?: boolean | null;
  filename?: string | null;
  finalHost?: string | null;
  encryptedHeaders?: string | null;
  headerCount?: number;
  proxyEnabled?: boolean;
  exposeHeaders?: boolean;
  posterUrl?: string | null;
  logoUrl?: string | null;
  backgroundUrl?: string | null;
  releaseYear?: number | null;
  transcodeProvider?: TranscodeProvider | string | null;
  transcodeVideoId?: string | null;
  transcodeStatus?: TranscodeStatus | null;
  transcodePlaybackUrl?: string | null;
  transcodeError?: string | null;
  transcodeUpdatedAt?: Date | null;
}

export interface LibraryStats {
  total: number;
  ready: number;
  needsAttention: number;
  proxied: number;
  withHeaders: number;
}

export type LinkSort = "recent" | "oldest" | "name";

export interface LinkListOptions {
  limit: number;
  offset: number;
  status?: LinkStatus;
  query?: string;
  sort?: LinkSort;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface InspectionResult {
  status: LinkStatus;
  statusDetail: string;
  httpStatus: number | null;
  finalHost: string | null;
  mime: string | null;
  size: number | null;
  rangeSupported: boolean | null;
  authRequired: boolean;
  filename: string | null;
  redirects: number;
  checkedWithHeaders: boolean;
  checkedAt: Date;
}

export interface AddLinkInput {
  url: string;
  displayName?: string;
  headers?: Record<string, string>;
  proxyEnabled?: boolean;
  exposeHeaders?: boolean;
  reuseExisting?: boolean;
}

export interface UpdateLinkInput {
  url?: string;
  displayName?: string;
  headers?: Record<string, string> | null;
  proxyEnabled?: boolean;
  exposeHeaders?: boolean;
}
