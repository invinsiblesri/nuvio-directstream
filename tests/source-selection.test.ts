import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { handleAddonRequest } from "@/lib/addon/handlers";
import { MemoryRepository } from "@/lib/repository/memory";
import { generateToken, hashToken } from "@/lib/token";
import type { NewLinkRow } from "@/lib/types";

function savedLink(libraryId: string, displayName: string, index: number): NewLinkRow {
  return {
    id: randomUUID(),
    libraryId,
    originalUrl: `https://cdn.example/movie-${index}.mkv`,
    normalizedUrlHash: `source-selection-${index}`,
    displayName,
    host: "cdn.example",
    status: "ready",
    statusDetail: "The origin declared a video media type.",
    httpStatus: 200,
    inspectedAt: new Date("2026-01-01T00:00:00.000Z"),
    size: 1_000_000_000,
    mime: "video/x-matroska",
    rangeSupported: true,
    authRequired: false,
    filename: `movie-${index}.mkv`,
    finalHost: "cdn.example",
    encryptedHeaders: null,
    headerCount: 0,
    proxyEnabled: true,
    exposeHeaders: false,
  };
}

async function setup() {
  const repository = new MemoryRepository();
  const token = generateToken();
  const library = await repository.createLibrary(hashToken(token));
  await repository.createLink(
    savedLink(library.id, "Movie.One.2024.MULTi.HEVC.MULTi-SUBS", 1),
  );
  await repository.createLink(savedLink(library.id, "Movie Two 2025", 2));
  return { repository, token };
}

async function call(token: string, repository: MemoryRepository, path: string[]) {
  const response = await handleAddonRequest({
    token,
    path,
    method: "GET",
    origin: "https://addon.example",
    repository,
    requestHeaders: new Headers(),
  });
  expect(response.status).toBe(200);
  return response.json();
}

describe("source-selection details and DirectStream Playlist", () => {
  it("shows the full title and honestly marks release-tag languages as unverified", async () => {
    const { repository, token } = await setup();
    const libraryId = (await repository.findLibraryByTokenHash(hashToken(token)))!.id;
    // The helper creates Movie One first; find it explicitly.
    const all = await repository.listLinks(libraryId, { limit: 10, offset: 0 });
    const movieOne = all.links.find((link) => link.displayName.includes("Movie.One"))!;

    const result = await call(token, repository, [
      "stream",
      "movie",
      `directstream:${movieOne.id}.json`,
    ]);
    const stream = result.streams[0];

    expect(stream.name).toBe("Movie One 2024");
    expect(stream.title).toBe("Movie One 2024");
    expect(stream.description).toContain("Audio languages (release tag; unverified)");
    expect(stream.description).toContain("Multi-language");
    expect(stream.description).toContain("Subtitles (release tag; unverified)");
    expect(stream.audioLanguages).toContain("Multi-language");
    expect(stream.subtitleLanguages).toContain("Multi-language");
    expect(stream.badges.some((badge: { name: string }) => badge.name.includes("Multi-language"))).toBe(true);
    expect(
      stream.badges.some((badge: { imageURL: string }) => badge.imageURL.includes("flagcdn.com")),
    ).toBe(true);
  });

  it("emits a series playlist and routes ordered episodes to saved streams", async () => {
    const { repository, token } = await setup();

    const catalog = await call(token, repository, ["catalog", "series", "directstream-playlist.json"]);
    expect(catalog.metas).toHaveLength(1);
    expect(catalog.metas[0]).toMatchObject({
      id: "directstream-playlist",
      type: "series",
      name: "DirectStream Playlist",
    });

    const meta = await call(token, repository, ["meta", "series", "directstream-playlist.json"]);
    expect(meta.meta.type).toBe("series");
    expect(meta.meta.videos).toHaveLength(2);
    expect(meta.meta.videos[0]).toMatchObject({
      id: "directstream-playlist:1:1",
      title: "Movie One 2024",
      season: 1,
      episode: 1,
    });
    expect(meta.meta.videos[1]).toMatchObject({
      id: "directstream-playlist:1:2",
      title: "Movie Two 2025",
      episode: 2,
    });

    const stream = await call(token, repository, [
      "stream",
      "series",
      "directstream-playlist:1:1.json",
    ]);
    expect(stream.streams.some((source: { name: string }) => source.name === "Movie One 2024")).toBe(true);
    expect(stream.streams.some((source: { name: string }) => source.name === "DirectStream Movi")).toBe(true);
  });

  it("does not invent languages or episodes when none are reported", async () => {
    const { repository, token } = await setup();
    const result = await call(token, repository, [
      "stream",
      "movie",
      `directstream:${(await repository.listLinks((await repository.findLibraryByTokenHash(hashToken(token)))!.id, { limit: 10, offset: 0 })).links.find((link) => link.displayName === "Movie Two 2025")!.id}.json`,
    ]);
    const stream = result.streams[0];
    expect(stream.description).toContain("Audio languages: Not reported");
    expect(stream.description).toContain("Subtitles: Not reported");
    expect(stream.audioLanguages).toEqual([]);
    expect(stream.subtitleLanguages).toEqual([]);
  });
});
