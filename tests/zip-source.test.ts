import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildStream } from "@/lib/addon/builders";
import type { LinkRow } from "@/lib/types";

function zipLink(): LinkRow {
  const id = randomUUID();
  const filename = "[Toonworld4all] Oggy and the Cockroaches S01 480p WEB-DL Dual Audio [CN & Nick Dub].zip";
  return {
    id,
    libraryId: randomUUID(),
    originalUrl: `https://cdn.example/${encodeURIComponent(filename)}`,
    normalizedUrlHash: `zip-${id}`,
    displayName: "Oggy and the Cockroaches 2005 480p WEB-DL Dual Audio",
    host: "cdn.example",
    status: "possibly_compatible",
    statusDetail: "ZIP detected; inner episodes are checked when opened.",
    httpStatus: 206,
    inspectedAt: new Date("2026-01-01T00:00:00.000Z"),
    size: 1_794_460_565,
    mime: "application/zip",
    rangeSupported: true,
    authRequired: false,
    filename,
    finalHost: "cdn.example",
    encryptedHeaders: null,
    headerCount: 0,
    proxyEnabled: false,
    exposeHeaders: false,
    posterUrl: null,
    logoUrl: null,
    backgroundUrl: null,
    releaseYear: 2005,
    transcodeProvider: null,
    transcodeVideoId: null,
    transcodeStatus: null,
    transcodePlaybackUrl: null,
    transcodeError: null,
    transcodeUpdatedAt: null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  };
}

describe("DirectStream ZIP source rendering", () => {
  it("keeps full title + year and honest release-tag badges without verifying inner output", () => {
    const link = zipLink();
    const stream = buildStream(link, { origin: "https://addon.example", token: "private-token" }).streams[0]!;

    expect(stream.name).toBe("Oggy and the Cockroaches 2005");
    expect(stream.title).toBe(stream.name);
    expect(stream.externalUrl).toContain("nuvio://series/directstream-zip%3A");
    expect(stream.qualityTags).toContain("480p");
    expect(stream.qualityTags).toContain("WEB-DL");
    expect(stream.qualityTags).toContain("Dual Audio");
    expect(stream.audioLanguages).toContain("Multi-language");
    expect(stream.subtitleLanguages).toEqual([]);
    expect(stream.badges?.some((badge) => badge.name === "480p")).toBe(true);
    expect(stream.badges?.some((badge) => badge.name === "WEB-DL")).toBe(true);
    expect(stream.badges?.some((badge) => badge.imageURL.endsWith("/brand/badges/480p-glow.png"))).toBe(true);
    expect(stream.description).toContain("Audio languages (release tag; unverified)");
    expect(stream.description).toContain("Multi-language");
    expect(stream.description).toContain("Quality tags (release tag; unverified)");
    expect(stream.description).toContain("aren’t verified media inspection or output");
    expect(stream.description).toContain("Subtitles: Not reported");
    expect(JSON.stringify(stream)).not.toContain("private-token");
  });

  it("emits explicitly reported ZIP release tags and never claims unreported fields", () => {
    const link = { ...zipLink(), displayName: "Show 2026", filename: "Show.S01.2160p.BluRay.HEVC.x265.10-bit.HDR.AV1.DDP5.1.MULTi.zip" };
    const stream = buildStream(link, { origin: "https://addon.example", token: "x" }).streams[0]!;
    for (const tag of ["2160p", "4K", "BluRay", "HEVC", "x265", "H.265", "10-bit", "HDR", "AV1", "DDP5.1", "MULTi", "DS4k", "RM4k"]) {
      // Only explicitly present tags are expected; the source above doesn't contain DS4k/RM4k or 4K as separate words.
      if (["4K", "DS4k", "RM4k", "H.265"].includes(tag)) continue;
      expect(stream.qualityTags).toContain(tag);
    }
    expect(stream.qualityTags).not.toContain("DS4k");
    expect(stream.qualityTags).not.toContain("RM4k");
  });

  it("works for saved-header ZIPs without exposing or requiring player headers", () => {
    const link = { ...zipLink(), headerCount: 1, encryptedHeaders: "encrypted", proxyEnabled: false, exposeHeaders: false };
    const stream = buildStream(link, { origin: "https://addon.example", token: "x" }).streams[0]!;
    expect(stream.url).toBeUndefined();
    expect(stream.behaviorHints?.proxyHeaders).toBeUndefined();
    expect(JSON.stringify(stream)).not.toContain("encrypted");
  });
});
