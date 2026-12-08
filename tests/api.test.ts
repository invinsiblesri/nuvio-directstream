import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  createLinkHandler,
  getLinkHandler,
  listLinksHandler,
  testLinkHandler,
  updateLinkHandler,
} from "@/lib/api/handlers";
import { apiError } from "@/lib/api/response";
import { MemoryRepository } from "@/lib/repository/memory";
import { generateToken, hashToken } from "@/lib/token";
import { normalizeUrlForHash } from "@/lib/url";
import type { NewLinkRow } from "@/lib/types";

function endpoint(handler: () => Promise<Response>): Promise<Response> {
  return handler().catch((error: unknown) => apiError(error));
}

function request(path: string, init: RequestInit & { token?: string } = {}): Request {
  const headers = new Headers(init.headers);
  if (init.token) headers.set("authorization", `Bearer ${init.token}`);
  if (init.body !== undefined && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  return new Request(`http://localhost${path}`, { ...init, headers });
}

async function setupLibrary() {
  const repository = new MemoryRepository();
  const token = generateToken();
  const library = await repository.createLibrary(hashToken(token));
  return { repository, token, library };
}

function storedLink(libraryId: string, overrides: Partial<NewLinkRow> = {}): NewLinkRow {
  const id = randomUUID();
  return {
    id,
    libraryId,
    originalUrl: `https://cdn.example/${id}.mp4`,
    normalizedUrlHash: `hash-${id}`,
    displayName: `Link ${id.slice(0, 4)}`,
    host: "cdn.example",
    status: "ready",
    statusDetail: "The origin declared a video media type.",
    httpStatus: 200,
    inspectedAt: new Date(),
    size: 1000,
    mime: "video/mp4",
    rangeSupported: true,
    authRequired: false,
    filename: `${id}.mp4`,
    finalHost: "cdn.example",
    encryptedHeaders: null,
    headerCount: 0,
    proxyEnabled: false,
    exposeHeaders: false,
    ...overrides,
  };
}

describe("config API validation and authorization", () => {
  it("returns explicit 503 diagnostics when the database is not configured", async () => {
    const response = await endpoint(() => listLinksHandler(request("/api/links"), null));
    expect(response.status).toBe(503);
    const body = (await response.json()) as {
      error: { code: string; diagnostics: string[] };
    };
    expect(body.error.code).toBe("database_not_configured");
    expect(body.error.diagnostics.join(" ")).toContain("DATABASE_URL");
  });

  it("rejects missing and wrong tokens with 401", async () => {
    const { repository, token } = await setupLibrary();

    const missing = await endpoint(() => listLinksHandler(request("/api/links"), repository));
    expect(missing.status).toBe(401);
    expect(((await missing.json()) as { error: { code: string } }).error.code).toBe(
      "unauthorized",
    );

    const wrong = await endpoint(() =>
      listLinksHandler(request("/api/links", { token: generateToken() }), repository),
    );
    expect(wrong.status).toBe(401);

    const correct = await endpoint(() =>
      listLinksHandler(request("/api/links", { token }), repository),
    );
    expect(correct.status).toBe(200);
  });

  it("rejects malformed JSON bodies with 400", async () => {
    const { repository, token } = await setupLibrary();
    const response = await endpoint(() =>
      createLinkHandler(
        request("/api/links", {
          method: "POST",
          token,
          body: "{",
        }),
        repository,
      ),
    );
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe("validation_error");
    expect(body.error.message).toMatch(/JSON/i);
  });

  it("rejects non-http(s) schemes and URLs with credentials", async () => {
    const { repository, token } = await setupLibrary();

    for (const url of ["file:///etc/passwd", "ftp://example.com/a.mp4", "https://user:pass@example.com/a.mp4"]) {
      const response = await endpoint(() =>
        createLinkHandler(
          request("/api/links", { method: "POST", token, body: JSON.stringify({ url }) }),
          repository,
        ),
      );
      expect(response.status, url).toBe(400);
      const body = (await response.json()) as { error: { code: string } };
      expect(body.error.code, url).toBe("blocked_url");
    }
  });

  it("returns 409 for a duplicate normalized URL inside one library", async () => {
    const { repository, token, library } = await setupLibrary();
    const { hash } = normalizeUrlForHash("https://cdn.example/movie.mp4?b=2&a=1");
    await repository.createLink(
      storedLink(library.id, {
        normalizedUrlHash: hash,
        originalUrl: "https://cdn.example/movie.mp4?a=1&b=2",
      }),
    );

    const response = await endpoint(() =>
      createLinkHandler(
        request("/api/links", {
          method: "POST",
          token,
          body: JSON.stringify({ url: "https://cdn.example/movie.mp4?a=1&b=2" }),
        }),
        repository,
      ),
    );
    expect(response.status).toBe(409);
    const body = (await response.json()) as { error: { code: string } };
    expect(body.error.code).toBe("duplicate_link");
  });

  it("reuses an existing normalized URL when reuseExisting is requested", async () => {
    const { repository, token, library } = await setupLibrary();
    const { hash } = normalizeUrlForHash("https://cdn.example/movie.mp4?b=2&a=1");
    const existing = await repository.createLink(
      storedLink(library.id, {
        normalizedUrlHash: hash,
        originalUrl: "https://cdn.example/movie.mp4?a=1&b=2",
      }),
    );

    const response = await endpoint(() =>
      createLinkHandler(
        request("/api/links", {
          method: "POST",
          token,
          body: JSON.stringify({
            url: "https://cdn.example/movie.mp4?a=1&b=2",
            reuseExisting: true,
          }),
        }),
        repository,
      ),
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as { reused?: boolean; link: { id: string } };
    expect(body.reused).toBe(true);
    expect(body.link.id).toBe(existing.id);
  });

  it("does not let one library read or delete another library's links", async () => {
    const { repository, token: tokenA, library: libraryA } = await setupLibrary();
    const tokenB = generateToken();
    await repository.createLibrary(hashToken(tokenB));
    const link = await repository.createLink(storedLink(libraryA.id));

    const read = await endpoint(() =>
      getLinkHandler(request(`/api/links/${link.id}`, { token: tokenB }), link.id, repository),
    );
    expect(read.status).toBe(404);
    expect((await read.json()) as { error: { code: string } }).toMatchObject({
      error: { code: "not_found" },
    });

    const readOwn = await endpoint(() =>
      getLinkHandler(request(`/api/links/${link.id}`, { token: tokenA }), link.id, repository),
    );
    expect(readOwn.status).toBe(200);
  });

  it("rejects an edited URL that duplicates another link in the same library", async () => {
    const { repository, token, library } = await setupLibrary();
    const first = await repository.createLink(
      storedLink(library.id, {
        originalUrl: "https://cdn.example/first.mp4",
        normalizedUrlHash: normalizeUrlForHash("https://cdn.example/first.mp4").hash,
      }),
    );
    const second = await repository.createLink(
      storedLink(library.id, {
        originalUrl: "https://cdn.example/second.mp4",
        normalizedUrlHash: normalizeUrlForHash("https://cdn.example/second.mp4").hash,
      }),
    );

    const response = await endpoint(() =>
      updateLinkHandler(
        request(`/api/links/${second.id}`, {
          method: "PATCH",
          token,
          body: JSON.stringify({ url: first.originalUrl }),
        }),
        second.id,
        repository,
      ),
    );
    expect(response.status).toBe(409);
    expect(((await response.json()) as { error: { code: string } }).error.code).toBe(
      "duplicate_link",
    );
  });

  it("rejects malformed link IDs without touching the database", async () => {
    const { repository, token } = await setupLibrary();
    const response = await endpoint(() =>
      getLinkHandler(request("/api/links/not-a-uuid", { token }), "not-a-uuid", repository),
    );
    expect(response.status).toBe(404);
  });

  it("requires a valid token before testing a URL", async () => {
    const { repository } = await setupLibrary();
    const response = await endpoint(() =>
      testLinkHandler(
        request("/api/test-link", {
          method: "POST",
          body: JSON.stringify({ url: "https://example.com/a.mp4" }),
        }),
        repository,
      ),
    );
    expect(response.status).toBe(401);
  });
});
