import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { handleAddonRequest } from "@/lib/addon/handlers";
import { requireMutableLibrary } from "@/lib/api/auth";
import { addTitleStreamHandler, createLinkHandler, rotateTokenHandler } from "@/lib/api/handlers";
import { MemoryRepository } from "@/lib/repository/memory";
import { PUBLIC_SHARED_TOKEN } from "@/lib/public-shared";
import { hashToken } from "@/lib/token";

function publicRequest(url = "https://addon.example/api/links", method = "POST", body?: unknown): Request {
  return new Request(url, {
    method,
    headers: {
      authorization: `Bearer ${PUBLIC_SHARED_TOKEN}`,
      "content-type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function adminRequest(url = "https://addon.example/api/links", method = "POST", body?: unknown): Request {
  return new Request(url, {
    method,
    headers: { authorization: "Bearer admin-secret", "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe("shared read-only public addon", () => {
  it("serves one shared read-only token while preserving private libraries", async () => {
    const repository = new MemoryRepository();

    const manifestResponse = await handleAddonRequest({
      token: PUBLIC_SHARED_TOKEN,
      path: ["manifest.json"],
      method: "GET",
      origin: "https://addon.example",
      repository,
    });
    expect(manifestResponse.status).toBe(200);
    const manifest = await manifestResponse.json();
    expect(manifest).toMatchObject({ types: ["movie", "series"], resources: ["catalog", "meta", "stream"] });
    expect(manifest.idPrefixes).toBeUndefined();

    const streamResponse = await handleAddonRequest({
      token: PUBLIC_SHARED_TOKEN,
      path: ["stream", "series", "tt0000002:1:1.json"],
      method: "GET",
      origin: "https://addon.example",
      repository,
    });
    const stream = await streamResponse.json();
    expect(stream.streams.map((source: { title?: string }) => source.title)).not.toContain("Add Direct Link");

    const privateLibrary = await repository.createLibrary(hashToken("private-token"));
    expect(privateLibrary.tokenHash).not.toBe(hashToken(PUBLIC_SHARED_TOKEN));
  });

  it("lets only separate deployment admin curate shared read-only content", async () => {
    const repository = new MemoryRepository();
    const previous = process.env.PUBLIC_SHARED_ADMIN_TOKEN;
    process.env.PUBLIC_SHARED_ADMIN_TOKEN = "admin-secret";
    try {
      const auth = await requireMutableLibrary(adminRequest("https://addon.example/api/links", "GET"), repository);
      expect(auth.library.tokenHash).toBe(hashToken(PUBLIC_SHARED_TOKEN));
      expect(auth.library.tokenHash).not.toBe(hashToken("admin-secret"));

      await expect(
        rotateTokenHandler(adminRequest("https://addon.example/api/library/rotate"), repository),
      ).rejects.toThrow("shared public token");
    } finally {
      if (previous === undefined) delete process.env.PUBLIC_SHARED_ADMIN_TOKEN;
      else process.env.PUBLIC_SHARED_ADMIN_TOKEN = previous;
    }
  });

  it("rejects public-token mutations and arbitrary source injection at API layer", async () => {
    const repository = new MemoryRepository();
    await repository.createLibrary(hashToken(PUBLIC_SHARED_TOKEN));

    await expect(
      createLinkHandler(
        publicRequest("https://addon.example/api/links", "POST", { url: "https://cdn.example/movie.mp4" }),
        repository,
      ),
    ).rejects.toThrow("read-only");

    await expect(
      addTitleStreamHandler(
        publicRequest("https://addon.example/api/title-streams", "POST", {
          type: "movie",
          id: randomUUID(),
          url: "https://cdn.example/movie.mp4",
        }),
        repository,
      ),
    ).rejects.toThrow("read-only");

    await expect(rotateTokenHandler(publicRequest("https://addon.example/api/library/rotate"), repository)).rejects.toThrow(
      "read-only",
    );
  });
});
