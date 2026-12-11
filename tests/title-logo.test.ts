import { describe, expect, it } from "vitest";
import { GET } from "@/app/title-logo/[id]/route";

describe("generated per-title logo", () => {
  it("creates safe title-specific SVG artwork when no TMDB/saved logo exists", async () => {
    const response = await GET(
      new Request("https://addon.example/title-logo/abc?name=Oggy%20%26%20Cockroaches%20%3Cscript%3E"),
      { params: Promise.resolve({ id: "abc" }) },
    );
    const svg = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("image/svg+xml");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(svg).toContain("Oggy");
    expect(svg).toContain("&amp;");
    expect(svg).toContain("&lt;script&gt;");
    expect(svg).not.toContain("<script>");
    expect(svg).not.toContain("&<");
  });
});
