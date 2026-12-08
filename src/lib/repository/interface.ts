import type {
  LinkListOptions,
  LinkPatch,
  LinkRow,
  LibraryRow,
  LibraryStats,
  NewLinkRow,
  RateLimitResult,
  TitleStreamInput,
  TitleStreamType,
} from "@/lib/types";

/**
 * All database access goes through this interface. API routes and addon
 * handlers never build SQL. This keeps queries parameterized and makes the
 * integration tests able to use an in-memory implementation.
 */
export interface Repository {
  ping(): Promise<void>;

  createLibrary(tokenHash: string): Promise<LibraryRow>;
  findLibraryByTokenHash(tokenHash: string): Promise<LibraryRow | null>;
  rotateToken(libraryId: string, tokenHash: string): Promise<void>;

  createLink(input: NewLinkRow): Promise<LinkRow>;
  findLinkByUrlHash(libraryId: string, urlHash: string): Promise<LinkRow | null>;
  getLink(libraryId: string, id: string): Promise<LinkRow | null>;
  attachTitleStream(input: TitleStreamInput): Promise<void>;
  listTitleStreams(
    libraryId: string,
    targetType: TitleStreamType,
    targetId: string,
  ): Promise<LinkRow[]>;
  listLinks(
    libraryId: string,
    options: LinkListOptions,
  ): Promise<{ links: LinkRow[]; total: number }>;
  updateLink(libraryId: string, id: string, patch: LinkPatch): Promise<LinkRow | null>;
  deleteLink(libraryId: string, id: string): Promise<boolean>;
  getStats(libraryId: string): Promise<LibraryStats>;

  /**
   * Atomic fixed-window counter. Postgres uses an upsert so two concurrent
   * requests cannot both read "limit - 1".
   */
  consumeRateLimit(
    key: string,
    limit: number,
    windowSeconds: number,
  ): Promise<RateLimitResult>;
}
