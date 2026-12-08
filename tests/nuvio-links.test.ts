import { describe, expect, it } from "vitest";
import { nuvioMovieUrl } from "@/lib/nuvio-links";

describe("Nuvio title links", () => {
  it("builds an encoded documented Nuvio movie link for DirectStream ids", () => {
    expect(nuvioMovieUrl("9f8c8a18-1234-4abc-8def-1234567890ab")).toBe(
      "nuvio://movie/directstream%3A9f8c8a18-1234-4abc-8def-1234567890ab",
    );
  });
});
