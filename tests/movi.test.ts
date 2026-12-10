import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildStream } from "@/lib/addon/builders";
import { authorizeMoviLink } from "@/lib/addon/movi-auth";
import { MemoryRepository } from "@/lib/repository/memory";
import { hashToken } from "@/lib/token";
import type { NewLinkRow } from "@/lib/types";

function newLink(libraryId: string, overrides: Partial<NewLinkRow> = {}): NewLinkRow {
  return {
    id: randomUUID(),
    libraryId,
    originalUrl: "https://cdn.example/authorized-high-bitrate.mkv",
    normalizedUrlHash: `hash-${Math.random()}`,
    displayName: "High Bitrate Movie 2026",
    host: "cdn.example",
    status: "ready",
    statusDetail: "The origin declared a video media type.",
    httpStatus: 200,
    inspectedAt: new Date(),
    size: 4_000_000_000,
    mime: "video/x-matroska",
    rangeSupported: true,
    authRequired: false,
    filename: "movie.mkv",
    finalHost: "cdn.example",
    encryptedHeaders: null,
    headerCount: 0,
    proxyEnabled: false,
    exposeHeaders: false,
    ...overrides,
  };
}

describe("DirectStream Movi external source", () => {
  it("preserves the original stream and adds a token-scoped Movi externalUrl", async () => {
    const repository = new MemoryRepository();
    const library = await repository.createLibrary("hash");
    const link = await repository.createLink(newLink(library.id));
    const token = "t".repeat(43);

    const streams = buildStream(link, { origin: "https://addon.example/", token }).streams;

    expect(streams[0]).toMatchObject({
      name: "High Bitrate Movie 2026",
      url: link.originalUrl,
    });
    expect(streams[1]).toMatchObject({
      name: "DirectStream Movi",
      title: "High Bitrate Movie 2026",
      externalUrl: `https://addon.example/${token}/movi/${link.id}`,
    });
    expect(streams[1].url).toBeUndefined();
    expect(streams[1].externalUrl).not.toContain(link.originalUrl);
  });

  it("does not create a Movi playback path for Inspect only links", async () => {
    const repository = new MemoryRepository();
    const library = await repository.createLibrary(hashToken("tok"));
    const link = await repository.createLink(
      newLink(library.id, { headerCount: 1, proxyEnabled: false, exposeHeaders: false }),
    );

    const streams = buildStream(link, { origin: "https://addon.example", token: "tok" }).streams;
    expect(streams.some((stream) => stream.name === "DirectStream Movi")).toBe(false);
    await expect(authorizeMoviLink("tok", link.id, repository)).resolves.toBeNull();
  });

  it("authenticates only the matching token and an existing link in that library", async () => {
    const repository = new MemoryRepository();
    const token = "valid-token-for-movi";
    const library = await repository.createLibrary(hashToken(token));
    const link = await repository.createLink(newLink(library.id));

    await expect(authorizeMoviLink(token, link.id, repository)).resolves.toMatchObject({
      repository,
      link: { id: link.id, libraryId: library.id },
    });
    await expect(authorizeMoviLink("wrong-token", link.id, repository)).resolves.toBeNull();
    await expect(authorizeMoviLink(token, randomUUID(), repository)).resolves.toBeNull();
    await expect(authorizeMoviLink(token, "not-a-uuid", repository)).resolves.toBeNull();
    await expect(authorizeMoviLink(token, link.id, null)).resolves.toBeNull();
  });
});
