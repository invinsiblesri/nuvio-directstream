import { afterEach, describe, expect, it, vi } from "vitest";
import { findTmdbMovieMetadata, tmdbReleaseTitle } from "@/lib/tmdb";

const SAMPLE = "[Toonworld4all] Oggy and the Cockroaches S01 480p WEB-DL Dual Audio [CN & Nick Dub].zip";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete process.env.TMDB_API_KEY;
  delete process.env.TMDB_API_TOKEN;
});

describe("TMDB release-title cleanup + TV series fallback", () => {
  it("tries TV when movie search returns only irrelevant or partial movie matches", async () => {
    process.env.TMDB_API_KEY = "test-key";
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      let body: unknown = {};
      if (url.pathname === "/3/search/movie") body = { results: [{ id: 99, title: "Oggy" }] };
      if (url.pathname === "/3/search/tv") body = { results: [{ id: 456, name: "Oggy and the Cockroaches" }] };
      if (url.pathname === "/3/tv/456/images") body = { logos: [] };
      if (url.pathname === "/3/tv/456/credits") body = { cast: [], crew: [] };
      return new Response(JSON.stringify(body), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const metadata = await findTmdbMovieMetadata("Oggy and the Cockroaches S01 unique-partial.zip");
    expect(metadata?.name).toBe("Oggy and the Cockroaches");
  });

  it("removes release-group, season, resolution, source, audio, and dub tags from titles", () => {
    expect(tmdbReleaseTitle(SAMPLE)).toBe("Oggy and the Cockroaches");
    expect(tmdbReleaseTitle("Raja.Rani.2013.1080p.BluRay.x264-[YIFY].mkv")).toBe("Raja Rani 2013");
    expect(tmdbReleaseTitle("Show.S01E01.480p.WEB-DL.mkv")).toBe("Show");
  });

  it("finds TV artwork, release info, cast, crew, directors, and writers when movie search misses", async () => {
    process.env.TMDB_API_KEY = "test-key";
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      let body: unknown = {};
      if (url.pathname === "/3/search/movie") body = { results: [] };
      if (url.pathname === "/3/search/tv") {
        expect(url.searchParams.get("query")).toBe("Oggy and the Cockroaches");
        body = {
          results: [{
            id: 456,
            name: "Oggy and the Cockroaches",
            first_air_date: "1973-09-01",
            poster_path: "/poster.jpg",
            backdrop_path: "/backdrop.jpg",
          }],
        };
      }
      if (url.pathname === "/3/tv/456/images") body = { logos: [{ file_path: "/logo.png", iso_639_1: "en" }] };
      if (url.pathname === "/3/tv/456/credits") {
        body = {
          cast: [{ id: 1, name: "Jim Cummings", character: "Jack", profile_path: "/jim.jpg", order: 0 }],
          crew: [
            { id: 2, name: "Director Name", job: "Director", profile_path: null },
            { id: 3, name: "Writer Name", job: "Writer", profile_path: null },
          ],
        };
      }
      return new Response(JSON.stringify(body), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const metadata = await findTmdbMovieMetadata(SAMPLE);
    expect(metadata).toMatchObject({
      name: "Oggy and the Cockroaches 1973",
      year: 1973,
      posterUrl: "https://image.tmdb.org/t/p/w500/poster.jpg",
      backgroundUrl: "https://image.tmdb.org/t/p/w1280/backdrop.jpg",
      logoUrl: "https://image.tmdb.org/t/p/w300/logo.png",
      description: null,
      releaseInfo: "1973",
      director: ["Director Name"],
      writer: ["Writer Name"],
    });
    expect(metadata?.cast).toContainEqual(expect.objectContaining({ name: "Jim Cummings", character: "Jack" }));
    expect(metadata?.crew).toContainEqual(expect.objectContaining({ name: "Director Name", job: "Director" }));
  });
});
