import { afterEach, describe, expect, it, vi } from "vitest";
import { buildCatalog, buildMeta, buildStream } from "@/lib/addon/builders";
import { playbackFilename, shortenReleaseName } from "@/lib/release-name";
import type { LinkRow } from "@/lib/types";
import { findTmdbMovieMetadata } from "@/lib/tmdb";

const RAW_NAME = "Raja.Rani.2013.1080p.BluRay.x264-[YIFY].mkv";
const CLEAN_NAME = "Raja Rani 2013";

function link(overrides: Partial<LinkRow> = {}): LinkRow {
  return {
    id: "9f8c8a18-1234-4abc-8def-1234567890ab",
    libraryId: "9f8c8a18-1234-4abc-8def-1234567890ac",
    originalUrl: "https://cdn.example/Raja.Rani.2013.1080p.BluRay.mkv",
    normalizedUrlHash: "hash",
    displayName: RAW_NAME,
    host: "cdn.example",
    status: "ready",
    statusDetail: null,
    httpStatus: 200,
    inspectedAt: new Date("2026-12-01T00:00:00Z"),
    size: 1_000_000,
    mime: "video/x-matroska",
    rangeSupported: true,
    authRequired: false,
    filename: RAW_NAME,
    finalHost: "cdn.example",
    encryptedHeaders: null,
    headerCount: 0,
    proxyEnabled: false,
    exposeHeaders: false,
    posterUrl: "https://image.tmdb.org/t/p/w500/poster.jpg",
    logoUrl: "https://image.tmdb.org/t/p/w300/logo.png",
    backgroundUrl: "https://image.tmdb.org/t/p/w1280/backdrop.jpg",
    releaseYear: 2013,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe("release-name cleanup", () => {
  it.each([
    ["Raja Rani 2013", CLEAN_NAME],
    ["Raja Rani (2013) 1080p", CLEAN_NAME],
    ["Raja.Rani.2013.1080p.BluRay.x264-[YIFY].mkv", CLEAN_NAME],
    ["Raja_Rani_2013_720p_WEBRip_AAC", CLEAN_NAME],
    ["Raja Rani 2013 1080p BluRay", CLEAN_NAME],
    ["Raja Rani 2013 [image].mkv", CLEAN_NAME],
    ["Raja Rani DS4k HEVC x265 10bit 4K 2013", CLEAN_NAME],
    ["The.Amazing.Spider-Man.2012.RM4K.Edition.1080p.BluRay", "The Amazing Spider-Man 2012"],
  ])("scrapes %s to title + year only", (input, expected) => {
    expect(shortenReleaseName(input)).toBe(expected);
  });

  it("shortens stream and playback names but not the original URL", () => {
    const item = link();
    const stream = buildStream(item, { origin: "https://addon.example", token: "token" }).streams[0];
    expect(stream.title).toBe(CLEAN_NAME);
    expect(stream.url).toBe(item.originalUrl);
    expect(stream.behaviorHints?.filename).toBe(`${CLEAN_NAME}.mkv`);
    expect(playbackFilename(item)).toBe(`${CLEAN_NAME}.mkv`);
  });
});

describe("TMDB artwork and metadata output", () => {
  it("emits poster, logo, background, clean name, and year in Nuvio fields", () => {
    const item = link();
    const origin = "https://addon.example";
    const catalog = buildCatalog([item], origin);
    expect(catalog.metas[0]).toMatchObject({
      name: CLEAN_NAME,
      poster: item.posterUrl,
      logo: item.logoUrl,
      background: item.backgroundUrl,
      releaseInfo: "2013",
    });

    const meta = buildMeta(item, origin).meta;
    expect(meta).toMatchObject({
      name: CLEAN_NAME,
      poster: item.posterUrl,
      logo: item.logoUrl,
      background: item.backgroundUrl,
      releaseInfo: "2013",
    });
  });

  it("emits Nuvio cast + crew fields and app_extras when TMDB metadata is available", () => {
    const metadata = {
      name: CLEAN_NAME,
      year: 2013,
      posterUrl: null,
      logoUrl: null,
      backgroundUrl: null,
      tmdbId: 1234,
      cast: [
        { name: "Nayanthara", character: "Regina", photo: null, tmdbId: 11 },
      ],
      crew: [
        { name: "Atlee", job: "Director", department: "Directing", photo: null, tmdbId: 22 },
        { name: "A. R. Rahman", job: "Original Music Composer", photo: null, tmdbId: 23 },
      ],
      director: ["Atlee"],
      writer: ["Atlee"],
    };
    const meta = buildMeta(link(), "https://addon.example", metadata).meta as unknown as {
      cast?: string[];
      director?: string[];
      writer?: string[];
      app_extras?: {
        cast?: Array<{ name: string; character?: string | null }>;
        directors?: string[];
        writers?: string[];
        crew?: Array<{ name: string; job: string }>;
      };
    };

    expect(meta.cast).toContain("Nayanthara");
    expect(meta.director).toContain("Atlee");
    expect(meta.writer).toContain("Atlee");
    expect(meta.app_extras?.cast?.[0]).toMatchObject({ name: "Nayanthara", character: "Regina" });
    expect(meta.app_extras?.directors).toContain("Atlee");
    expect(meta.app_extras?.writers).toContain("Atlee");
    expect(meta.app_extras?.crew?.map((person) => person.job)).toEqual(
      expect.arrayContaining(["Director", "Original Music Composer"]),
    );
  });

  it("looks up TMDB movie metadata and chooses poster/logo/backdrop image URLs", async () => {
    const previousToken = process.env.TMDB_API_TOKEN;
    const previousKey = process.env.TMDB_API_KEY;
    delete process.env.TMDB_API_TOKEN;
    process.env.TMDB_API_KEY = "test-tmdb-key";

    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request) => {
        const url = input instanceof Request ? new URL(input.url) : new URL(input.toString());
        calls.push(url.toString());
        if (url.pathname.endsWith("/search/movie")) {
          expect(url.searchParams.get("query")).toBe("Raja Rani");
          expect(url.searchParams.get("year")).toBe("2013");
          expect(url.searchParams.get("api_key")).toBe("test-tmdb-key");
          return new Response(
            JSON.stringify({
              results: [
                {
                  id: 1234,
                  title: "Raja Rani",
                  release_date: "2013-09-26",
                  poster_path: "/poster.jpg",
                  backdrop_path: "/backdrop.jpg",
                  overview: "…",
                },
              ],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (url.pathname.endsWith("/movie/1234/images")) {
          return new Response(
            JSON.stringify({
              logos: [
                { file_path: "/logo.svg", iso_639_1: "en" },
                { file_path: "/logo.png", iso_639_1: "en" },
              ],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (url.pathname.endsWith("/movie/1234/credits")) {
          return new Response(
            JSON.stringify({
              cast: [
                {
                  id: 11,
                  name: "Nayanthara",
                  character: "Regina",
                  profile_path: "/nayanthara.jpg",
                  order: 0,
                },
              ],
              crew: [
                {
                  id: 22,
                  name: "Atlee",
                  job: "Director",
                  department: "Directing",
                  profile_path: "/atlee.jpg",
                },
                { id: 22, name: "Atlee", job: "Screenplay", department: "Writing" },
                { id: 23, name: "A. R. Rahman", job: "Original Music Composer" },
              ],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response("not found", { status: 404 });
      }),
    );

    try {
      const result = await findTmdbMovieMetadata(RAW_NAME);
      expect(result).toMatchObject({
        name: CLEAN_NAME,
        year: 2013,
        posterUrl: "https://image.tmdb.org/t/p/w500/poster.jpg",
        logoUrl: "https://image.tmdb.org/t/p/w300/logo.png",
        backgroundUrl: "https://image.tmdb.org/t/p/w1280/backdrop.jpg",
        tmdbId: 1234,
        releaseInfo: "2013",
        cast: [{ name: "Nayanthara", character: "Regina" }],
        director: ["Atlee"],
        writer: ["Atlee"],
      });
      expect(calls).toHaveLength(3);
      expect(calls.every((url) => !url.includes("cdn.example"))).toBe(true);
      expect(result?.crew.map((person) => person.job)).toEqual(
        expect.arrayContaining(["Director", "Screenplay", "Original Music Composer"]),
      );
    } finally {
      vi.unstubAllGlobals();
      if (previousToken === undefined) delete process.env.TMDB_API_TOKEN;
      else process.env.TMDB_API_TOKEN = previousToken;
      if (previousKey === undefined) delete process.env.TMDB_API_KEY;
      else process.env.TMDB_API_KEY = previousKey;
    }
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});
