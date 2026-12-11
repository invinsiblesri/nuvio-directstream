import { describe, expect, it } from "vitest";
import { nuvioLinkFor, nuvioMovieUrl, nuvioReturnUrl, nuvioSeriesUrl } from "@/lib/nuvio-links";

describe("Nuvio title links", () => {
  it("builds an encoded documented Nuvio movie link for DirectStream ids", () => {
    expect(nuvioMovieUrl("9f8c8a18-1234-4abc-8def-1234567890ab")).toBe(
      "nuvio://movie/directstream%3A9f8c8a18-1234-4abc-8def-1234567890ab",
    );
  });
});

describe("Nuvio series links", () => {
  it("builds an encoded series link for DirectStream ZIP ids", () => {
    expect(nuvioSeriesUrl("directstream-zip:9f8c8a18-1234-4abc-8def-1234567890ab")).toBe(
      "nuvio://series/directstream-zip%3A9f8c8a18-1234-4abc-8def-1234567890ab",
    );
  });
});

describe("Saved-link Nuvio targets", () => {
  it("routes ZIP saved links to DirectStream ZIP and all other saved links to movies", () => {
    const id = "9f8c8a18-1234-4abc-8def-1234567890ab";
    expect(nuvioLinkFor({ id, mime: "application/zip" })).toBe(nuvioSeriesUrl(`directstream-zip:${id}`));
    expect(nuvioLinkFor({ id, filename: "Trinity.S01.zip" })).toBe(nuvioSeriesUrl(`directstream-zip:${id}`));
    expect(nuvioLinkFor({ id, originalUrl: "https://cdn.example/pack.zip?x=1" })).toBe(nuvioSeriesUrl(`directstream-zip:${id}`));
    expect(nuvioLinkFor({ id, mime: "video/x-matroska" })).toBe(nuvioMovieUrl(id));
  });
});

describe("Nuvio return links", () => {
  it("returns movies to their title and series episodes to their series", () => {
    expect(nuvioReturnUrl("movie", "tt1366182")).toBe("nuvio://movie/tt1366182");
    expect(nuvioReturnUrl("series", "tt0000002:1:3")).toBe("nuvio://series/tt0000002");
  });
});
