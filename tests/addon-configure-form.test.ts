import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AddonConfigureForm } from "@/components/addon-configure-form";
import { PUBLIC_SHARED_MANIFEST_URL } from "@/lib/public-shared";

(globalThis as unknown as { React: typeof React }).React = React;

describe("shared public read-only configuration", () => {
  it("offers Nuvio + HTTPS + private-library setup without exposing any shared writes", () => {
    const html = renderToStaticMarkup(createElement(AddonConfigureForm, { token: "public" }));

    expect(html).toContain("Read-only DirectStream");
    expect(html).toContain("owner-curated authorized sources");
    expect(html).toContain("Create a private library");
    expect(html).toContain("can’t add, attach");
    expect(html).toContain("paste, scrape, edit, remove, inspect, test, inject, or rotate");
    expect(html).toContain("PUBLIC_SHARED_ADMIN_TOKEN");
    expect(html).toContain("nuvio://nuvio-directstream.vercel.app/public/manifest.json");
    expect(html).toContain(PUBLIC_SHARED_MANIFEST_URL);
    expect(html).not.toContain('id="nuvio-direct-url"');
    expect(html).not.toContain("Add Direct Link");
    expect(html).not.toContain("stremio://");
    expect(html).not.toContain("_blank");
  });
});
