import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  detectSourceQualityTags,
  SOURCE_QUALITY_TAGS,
  qualityBadgeImageUrl,
} from "@/lib/source-quality-tags";

const EXPECTED = [
  "2160p",
  "4K",
  "1080p",
  "720p",
  "480p",
  "1440p",
  "4320p",
  "8K",
  "DS4k",
  "RM4k",
  "BluRay",
  "WEB-DL",
  "WEBRip",
  "HEVC",
  "x265",
  "H.265",
  "x264",
  "H.264",
  "AV1",
  "10-bit",
  "12-bit",
  "8-bit",
  "HDR",
  "HDR10",
  "HDR10+",
  "Dolby Vision",
  "BluRay",
  "DDP5.1",
  "DTS-HD",
  "TrueHD",
  "Atmos",
  "AAC",
  "FLAC",
  "MULTi",
  "Dual Audio",
  "Remux",
  "Remastered",
  "Extended",
  "Unrated",
];

describe("premium source quality tags", () => {
  it("detects recognized resolution, codec, release, audio, and multilingual tags", () => {
    const raw = EXPECTED.join(".");
    const labels = detectSourceQualityTags([raw]).map((quality) => quality.label);
    for (const expected of new Set(EXPECTED)) expect(labels).toContain(expected);
  });

  it("does not invent quality when no release tag is present", () => {
    expect(detectSourceQualityTags(["Movie Title 2026", null])).toEqual([]);
  });

  it("points every tag at its generated glowing PNG and ships that asset", () => {
    for (const quality of SOURCE_QUALITY_TAGS) {
      const url = qualityBadgeImageUrl("https://addon.example/", quality);
      expect(url).toBe(`https://addon.example/brand/badges/${quality.slug}-glow.png`);
      expect(
        existsSync(join(process.cwd(), "public", "brand", "badges", `${quality.slug}-glow.png`)),
        `${quality.slug}-glow.png`,
      ).toBe(true);
    }
  });
});
