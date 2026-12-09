import { randomUUID } from "node:crypto";
import { DuplicateLinkError } from "@/lib/errors";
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
import type { Repository } from "@/lib/repository/interface";

function cloneLibrary(row: LibraryRow): LibraryRow {
  return { ...row, createdAt: new Date(row.createdAt) };
}

function cloneLink(row: LinkRow): LinkRow {
  return {
    ...row,
    inspectedAt: row.inspectedAt ? new Date(row.inspectedAt) : null,
    transcodeUpdatedAt: row.transcodeUpdatedAt ? new Date(row.transcodeUpdatedAt) : null,
    createdAt: new Date(row.createdAt),
    updatedAt: new Date(row.updatedAt),
  };
}

interface RateBucket {
  count: number;
  windowStartMs: number;
}

interface StoredTitleStream {
  id: string;
  libraryId: string;
  targetType: TitleStreamType;
  targetId: string;
  linkId: string;
  createdAt: Date;
}

/**
 * In-memory repository for tests and local experiments. It is never selected
 * automatically in production: a missing DATABASE_URL produces a 503 instead
 * of silently using memory.
 */
export class MemoryRepository implements Repository {
  private libraries = new Map<string, LibraryRow>();
  private links = new Map<string, LinkRow>();
  private titleStreams: StoredTitleStream[] = [];
  private buckets = new Map<string, RateBucket>();

  async ping(): Promise<void> {
    return;
  }

  async createLibrary(tokenHash: string): Promise<LibraryRow> {
    const row: LibraryRow = {
      id: randomUUID(),
      tokenHash,
      createdAt: new Date(),
    };
    this.libraries.set(row.id, row);
    return cloneLibrary(row);
  }

  async findLibraryByTokenHash(tokenHash: string): Promise<LibraryRow | null> {
    for (const library of this.libraries.values()) {
      if (library.tokenHash === tokenHash) return cloneLibrary(library);
    }
    return null;
  }

  async rotateToken(libraryId: string, tokenHash: string): Promise<void> {
    const library = this.libraries.get(libraryId);
    if (!library) return;
    this.libraries.set(libraryId, { ...library, tokenHash });
  }

  async createLink(input: NewLinkRow): Promise<LinkRow> {
    for (const link of this.links.values()) {
      if (
        link.libraryId === input.libraryId &&
        link.normalizedUrlHash === input.normalizedUrlHash
      ) {
        throw new DuplicateLinkError();
      }
    }

    const now = new Date();
    const row: LinkRow = {
      ...input,
      inspectedAt: input.inspectedAt ? new Date(input.inspectedAt) : null,
      createdAt: now,
      updatedAt: now,
    };
    this.links.set(row.id, row);
    return cloneLink(row);
  }

  async findLinkByUrlHash(libraryId: string, urlHash: string): Promise<LinkRow | null> {
    for (const link of this.links.values()) {
      if (link.libraryId === libraryId && link.normalizedUrlHash === urlHash) {
        return cloneLink(link);
      }
    }
    return null;
  }

  async getLink(libraryId: string, id: string): Promise<LinkRow | null> {
    const link = this.links.get(id);
    if (!link || link.libraryId !== libraryId) return null;
    return cloneLink(link);
  }

  async attachTitleStream(input: TitleStreamInput): Promise<void> {
    const duplicate = this.titleStreams.some(
      (stream) =>
        stream.libraryId === input.libraryId &&
        stream.targetType === input.targetType &&
        stream.targetId === input.targetId &&
        stream.linkId === input.linkId,
    );
    if (duplicate) return;

    this.titleStreams.push({
      ...input,
      createdAt: new Date(),
    });
  }

  async listTitleStreams(
    libraryId: string,
    targetType: TitleStreamType,
    targetId: string,
  ): Promise<LinkRow[]> {
    return this.titleStreams
      .filter(
        (stream) =>
          stream.libraryId === libraryId &&
          stream.targetType === targetType &&
          stream.targetId === targetId,
      )
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .flatMap((stream) => {
        const link = this.links.get(stream.linkId);
        return link && link.libraryId === libraryId ? [cloneLink(link)] : [];
      });
  }

  async listLinks(
    libraryId: string,
    options: LinkListOptions,
  ): Promise<{ links: LinkRow[]; total: number }> {
    const query = options.query?.trim().toLowerCase();
    const filtered = [...this.links.values()]
      .filter((link) => link.libraryId === libraryId)
      .filter((link) => (options.status ? link.status === options.status : true))
      .filter((link) => {
        if (!query) return true;
        return (
          link.displayName.toLowerCase().includes(query) ||
          link.host.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        if (options.sort === "name") {
          const byName = a.displayName.localeCompare(b.displayName, "en", {
            sensitivity: "base",
          });
          return byName !== 0 ? byName : b.createdAt.getTime() - a.createdAt.getTime();
        }
        if (options.sort === "oldest") {
          return a.createdAt.getTime() - b.createdAt.getTime();
        }
        return b.createdAt.getTime() - a.createdAt.getTime();
      });

    const page = filtered.slice(options.offset, options.offset + options.limit);
    return { links: page.map(cloneLink), total: filtered.length };
  }

  async updateLink(
    libraryId: string,
    id: string,
    patch: LinkPatch,
  ): Promise<LinkRow | null> {
    const existing = this.links.get(id);
    if (!existing || existing.libraryId !== libraryId) return null;

    const updated: LinkRow = {
      ...existing,
      ...patch,
      inspectedAt:
        patch.inspectedAt !== undefined
          ? patch.inspectedAt
            ? new Date(patch.inspectedAt)
            : null
          : existing.inspectedAt,
      updatedAt: new Date(),
    };
    this.links.set(id, updated);
    return cloneLink(updated);
  }

  async deleteLink(libraryId: string, id: string): Promise<boolean> {
    const link = this.links.get(id);
    if (!link || link.libraryId !== libraryId) return false;
    this.links.delete(id);
    this.titleStreams = this.titleStreams.filter((stream) => stream.linkId !== id);
    return true;
  }

  async getStats(libraryId: string): Promise<LibraryStats> {
    const links = [...this.links.values()].filter((link) => link.libraryId === libraryId);
    return {
      total: links.length,
      ready: links.filter((link) => link.status === "ready").length,
      needsAttention: links.filter((link) =>
        ["auth_required", "unreachable", "expired", "unsupported"].includes(link.status),
      ).length,
      proxied: links.filter((link) => link.proxyEnabled).length,
      withHeaders: links.filter((link) => link.headerCount > 0).length,
    };
  }

  async consumeRateLimit(
    key: string,
    limit: number,
    windowSeconds: number,
  ): Promise<RateLimitResult> {
    const now = Date.now();
    const windowMs = windowSeconds * 1000;
    const windowStartMs = Math.floor(now / windowMs) * windowMs;
    const bucketKey = `${key}:${windowStartMs}`;

    const existing = this.buckets.get(bucketKey) ?? { count: 0, windowStartMs };
    existing.count += 1;
    this.buckets.set(bucketKey, existing);

    const retryAfterSeconds = Math.max(1, (windowStartMs + windowMs - now) / 1000);
    return {
      allowed: existing.count <= limit,
      remaining: Math.max(0, limit - existing.count),
      retryAfterSeconds,
    };
  }

  reset(): void {
    this.libraries.clear();
    this.links.clear();
    this.titleStreams = [];
    this.buckets.clear();
  }
}
