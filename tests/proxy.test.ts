import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { handleAddonRequest } from "@/lib/addon/handlers";
import { MemoryRepository } from "@/lib/repository/memory";
import { generateToken, hashToken } from "@/lib/token";
import type { NewLinkRow } from "@/lib/types";
import { allowOrigins, startTestServer, type TestServer } from "./helpers/server";
import type { IncomingMessage, ServerResponse } from "node:http";

let server: TestServer;

function route(request: IncomingMessage, response: ServerResponse): void {
  const path = new URL(request.url ?? "/", "http://test.local").pathname;
  const range = request.headers.range;

  if (path === "/video.mp4") {
    if (range === "bytes=0-3") {
      response.writeHead(206, {
        "Content-Type": "video/mp4",
        "Content-Range": "bytes 0-3/1000",
        "Accept-Ranges": "bytes",
        "Content-Length": "4",
        "Set-Cookie": "origin_session=must-not-leak; HttpOnly",
        "WWW-Authenticate": 'Basic realm="origin"',
        ETag: '"abc"',
      });
      response.end(request.method === "HEAD" ? undefined : "abcd");
      return;
    }

    response.writeHead(200, {
      "Content-Type": "video/mp4",
      "Content-Length": "1000",
      "Accept-Ranges": "bytes",
      "Set-Cookie": "origin_session=must-not-leak; HttpOnly",
    });
    response.end(request.method === "HEAD" ? undefined : Buffer.alloc(1000));
    return;
  }

  response.writeHead(404);
  response.end();
}

function newLink(libraryId: string, url: string, proxyEnabled: boolean): NewLinkRow {
  return {
    id: randomUUID(),
    libraryId,
    originalUrl: url,
    normalizedUrlHash: `hash-${Math.random()}`,
    displayName: "Proxy test",
    host: new URL(url).host,
    status: "ready",
    statusDetail: "The origin declared a video media type.",
    httpStatus: 200,
    inspectedAt: new Date(),
    size: 1000,
    mime: "video/mp4",
    rangeSupported: true,
    authRequired: false,
    filename: "video.mp4",
    finalHost: new URL(url).host,
    encryptedHeaders: null,
    headerCount: 0,
    proxyEnabled,
    exposeHeaders: false,
  };
}

async function setup(proxyEnabled = true) {
  const repository = new MemoryRepository();
  const token = generateToken();
  const library = await repository.createLibrary(hashToken(token));
  const link = await repository.createLink(newLink(library.id, `${server.origin}/video.mp4`, proxyEnabled));
  return { repository, token, link };
}

beforeAll(async () => {
  server = await startTestServer(route);
});

beforeEach(() => {
  allowOrigins(server.origin);
});

afterAll(async () => {
  await server.close();
});

describe("compatibility proxy", () => {
  it("passes Range through and returns a 206 with allow-listed headers only", async () => {
    const { repository, token, link } = await setup();

    const response = await handleAddonRequest({
      token,
      path: ["play", link.id],
      method: "GET",
      origin: "https://addon.example",
      repository,
      requestHeaders: new Headers({ range: "bytes=0-3" }),
    });

    expect(response.status).toBe(206);
    expect(response.headers.get("content-range")).toBe("bytes 0-3/1000");
    expect(response.headers.get("accept-ranges")).toBe("bytes");
    expect(response.headers.get("content-type")).toBe("video/mp4");
    expect(response.headers.get("etag")).toBe('"abc"');
    // Origin cookies and auth challenges must never reach the player.
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(response.headers.get("www-authenticate")).toBeNull();
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(await response.text()).toBe("abcd");
  });

  it("supports HEAD without a body", async () => {
    const { repository, token, link } = await setup();

    const response = await handleAddonRequest({
      token,
      path: ["play", link.id],
      method: "HEAD",
      origin: "https://addon.example",
      repository,
      requestHeaders: new Headers({ range: "bytes=0-3" }),
    });

    expect(response.status).toBe(206);
    expect(await response.text()).toBe("");
  });

  it("refuses to proxy a link that has proxy mode disabled", async () => {
    const { repository, token, link } = await setup(false);

    const response = await handleAddonRequest({
      token,
      path: ["play", link.id],
      method: "GET",
      origin: "https://addon.example",
      repository,
      requestHeaders: new Headers(),
    });

    expect(response.status).toBe(404);
    expect(await response.text()).toBe(JSON.stringify({ error: "not_found" }));
  });

  it("returns the identical 404 for an unknown token on the play route", async () => {
    const { repository } = await setup();

    const response = await handleAddonRequest({
      token: generateToken(),
      path: ["play", randomUUID()],
      method: "GET",
      origin: "https://addon.example",
      repository,
      requestHeaders: new Headers(),
    });

    expect(response.status).toBe(404);
    expect(await response.text()).toBe(JSON.stringify({ error: "not_found" }));
  });

  it("rate limits a library after the configured proxy budget", async () => {
    const { repository, token, link } = await setup();
    for (let index = 0; index < 1000; index += 1) {
      await repository.consumeRateLimit(`proxy:${link.libraryId}`, 1000, 300);
    }

    const response = await handleAddonRequest({
      token,
      path: ["play", link.id],
      method: "HEAD",
      origin: "https://addon.example",
      repository,
      requestHeaders: new Headers(),
    });

    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBeTruthy();
  });
});
