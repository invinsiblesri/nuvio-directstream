import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { MemoryRepository } from "@/lib/repository/memory";
import { DuplicateLinkError } from "@/lib/errors";
import type { NewLinkRow } from "@/lib/types";

function row(libraryId: string, overrides: Partial<NewLinkRow> = {}): NewLinkRow {
  const id = randomUUID();
  return {
    id,
    libraryId,
    originalUrl: `https://cdn.example/${id}.mp4`,
    normalizedUrlHash: `hash-${id}`,
    displayName: `Link ${id.slice(0, 4)}`,
    host: "cdn.example",
    status: "ready",
    statusDetail: "The origin declared a video media type.",
    httpStatus: 200,
    inspectedAt: new Date(),
    size: 1000,
    mime: "video/mp4",
    rangeSupported: true,
    authRequired: false,
    filename: `${id}.mp4`,
    finalHost: "cdn.example",
    encryptedHeaders: null,
    headerCount: 0,
    proxyEnabled: false,
    exposeHeaders: false,
    ...overrides,
  };
}

describe("repository contract (memory implementation)", () => {
  it("creates and finds a library by token hash, and rotates the hash", async () => {
    const repository = new MemoryRepository();
    const library = await repository.createLibrary("hash-a");
    expect(await repository.findLibraryByTokenHash("hash-a")).toMatchObject({ id: library.id });

    await repository.rotateToken(library.id, "hash-b");
    expect(await repository.findLibraryByTokenHash("hash-a")).toBeNull();
    expect(await repository.findLibraryByTokenHash("hash-b")).toMatchObject({ id: library.id });
  });

  it("stores links per library and rejects a duplicate normalized URL", async () => {
    const repository = new MemoryRepository();
    const first = await repository.createLibrary("hash-a");
    const second = await repository.createLibrary("hash-b");

    const link = await repository.createLink(row(first.id));
    expect(await repository.getLink(first.id, link.id)).toMatchObject({ id: link.id });
    expect(await repository.getLink(second.id, link.id)).toBeNull();

    await expect(
      repository.createLink(row(first.id, { normalizedUrlHash: link.normalizedUrlHash })),
    ).rejects.toBeInstanceOf(DuplicateLinkError);

    const sameUrlOtherLibrary = await repository.createLink(
      row(second.id, { normalizedUrlHash: link.normalizedUrlHash }),
    );
    expect(sameUrlOtherLibrary.libraryId).toBe(second.id);
  });

  it("filters, searches, and paginates the catalog", async () => {
    const repository = new MemoryRepository();
    const library = await repository.createLibrary("hash-a");

    await repository.createLink(row(library.id, { displayName: "Alpha Movie", status: "ready" }));
    await repository.createLink(row(library.id, { displayName: "Beta Show", status: "expired" }));
    await repository.createLink(
      row(library.id, { displayName: "Gamma Clip", status: "auth_required", host: "other.example" }),
    );

    const all = await repository.listLinks(library.id, { limit: 10, offset: 0 });
    expect(all.total).toBe(3);
    expect(all.links).toHaveLength(3);

    const expired = await repository.listLinks(library.id, {
      limit: 10,
      offset: 0,
      status: "expired",
    });
    expect(expired.links.map((link) => link.displayName)).toEqual(["Beta Show"]);

    const search = await repository.listLinks(library.id, {
      limit: 10,
      offset: 0,
      query: "other",
    });
    expect(search.links.map((link) => link.displayName)).toEqual(["Gamma Clip"]);

    const page = await repository.listLinks(library.id, { limit: 1, offset: 1 });
    expect(page.total).toBe(3);
    expect(page.links).toHaveLength(1);
  });

  it("sorts by name and by creation date", async () => {
    const repository = new MemoryRepository();
    const library = await repository.createLibrary("hash-a");

    for (const displayName of ["Charlie", "Alpha", "Bravo"]) {
      await repository.createLink(row(library.id, { displayName }));
      await new Promise((resolve) => setTimeout(resolve, 2));
    }

    const byName = await repository.listLinks(library.id, {
      limit: 10,
      offset: 0,
      sort: "name",
    });
    expect(byName.links.map((link) => link.displayName)).toEqual(["Alpha", "Bravo", "Charlie"]);

    const newest = await repository.listLinks(library.id, {
      limit: 10,
      offset: 0,
      sort: "recent",
    });
    expect(newest.links.map((link) => link.displayName)).toEqual(["Bravo", "Alpha", "Charlie"]);

    const oldest = await repository.listLinks(library.id, {
      limit: 10,
      offset: 0,
      sort: "oldest",
    });
    expect(oldest.links.map((link) => link.displayName)).toEqual(["Charlie", "Alpha", "Bravo"]);
  });

  it("updates and deletes a link only inside its own library", async () => {
    const repository = new MemoryRepository();
    const owner = await repository.createLibrary("hash-a");
    const other = await repository.createLibrary("hash-b");
    const link = await repository.createLink(row(owner.id));

    expect(
      await repository.updateLink(other.id, link.id, { displayName: "Nope" }),
    ).toBeNull();
    expect(await repository.deleteLink(other.id, link.id)).toBe(false);

    const updated = await repository.updateLink(owner.id, link.id, {
      displayName: "Renamed",
      proxyEnabled: true,
    });
    expect(updated).toMatchObject({ displayName: "Renamed", proxyEnabled: true });

    expect(await repository.deleteLink(owner.id, link.id)).toBe(true);
    expect(await repository.deleteLink(owner.id, link.id)).toBe(false);
  });

  it("computes stats from status and header state", async () => {
    const repository = new MemoryRepository();
    const library = await repository.createLibrary("hash-a");

    await repository.createLink(row(library.id, { status: "ready", headerCount: 2, proxyEnabled: true }));
    await repository.createLink(row(library.id, { status: "expired" }));
    await repository.createLink(row(library.id, { status: "auth_required", headerCount: 1 }));

    expect(await repository.getStats(library.id)).toEqual({
      total: 3,
      ready: 1,
      needsAttention: 2,
      proxied: 1,
      withHeaders: 2,
    });
  });

  it("enforces a fixed-window rate limit", async () => {
    const repository = new MemoryRepository();
    const first = await repository.consumeRateLimit("ip:1", 2, 60);
    const second = await repository.consumeRateLimit("ip:1", 2, 60);
    const third = await repository.consumeRateLimit("ip:1", 2, 60);

    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(true);
    expect(third.allowed).toBe(false);
    expect(third.remaining).toBe(0);
    expect(third.retryAfterSeconds).toBeGreaterThan(0);
  });
});

const databaseUrl = process.env.TEST_DATABASE_URL?.trim();
const describePostgres = databaseUrl ? describe : describe.skip;

describePostgres("repository contract (Postgres implementation)", () => {
  it("runs the same lifecycle against TEST_DATABASE_URL", async () => {
    // Imported lazily so the default test run never needs a live database or pg
    // connection setup.
    const { PostgresRepository } = await import("@/lib/repository/postgres");
    const repository = new PostgresRepository(databaseUrl as string);

    try {
      await repository.ping();
      const tokenHash = `test-${randomUUID()}`;
      const library = await repository.createLibrary(tokenHash);
      expect(await repository.findLibraryByTokenHash(tokenHash)).toMatchObject({ id: library.id });

      const link = await repository.createLink(row(library.id));
      expect(await repository.getLink(library.id, link.id)).toMatchObject({ id: link.id });

      const stats = await repository.getStats(library.id);
      expect(stats.total).toBeGreaterThanOrEqual(1);

      expect(await repository.deleteLink(library.id, link.id)).toBe(true);
    } finally {
      await repository.close();
    }
  });
});
