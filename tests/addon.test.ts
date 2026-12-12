import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { addLink } from "@/lib/links";
import { MemoryRepository } from "@/lib/repository/memory";
import { generateToken, hashToken } from "@/lib/token";
import { directStreamId } from "@/lib/links";
import { handleAddonRequest } from "@/lib/addon/handlers";
import { linkToDto } from "@/lib/api/dto";
import { allowOrigins, startTestServer, type TestServer } from "./helpers/server";
import type { IncomingMessage, ServerResponse } from "node:http";

let server: TestServer;

function route(request: IncomingMessage, response: ServerResponse): void {
  const path = new URL(request.url ?? "/", "http://test.local").pathname;
  if (path.startsWith("/video") || path.startsWith("/secret") || path.startsWith("/proxy")) {
    response.writeHead(200, {
      "Content-Type": "video/mp4",
      "Content-Length": "1000",
      "Accept-Ranges": "bytes",
    });
    response.end(request.method === "HEAD" ? undefined : Buffer.alloc(1000));
    return;
  }
  response.writeHead(404);
  response.end();
}

async function setupLibrary() {
  const repository = new MemoryRepository();
  const token = generateToken();
  const library = await repository.createLibrary(hashToken(token));
  return { repository, token, library };
}

async function call(
  token: string | null,
  path: string[],
  repository: MemoryRepository,
  method = "GET",
): Promise<Response> {
  return handleAddonRequest({
    token,
    path,
    method,
    origin: "https://addon.example",
    repository,
    requestHeaders: new Headers(),
  });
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

describe("Nuvio addon endpoints", () => {
  it("serves the manifest with the required fields and secret-safe headers", async () => {
    const { repository, token } = await setupLibrary();
    const response = await call(token, ["manifest.json"], repository);
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(response.headers.get("cache-control")).toBe("private, no-store");

    const manifest = await response.json();
    expect(manifest).toMatchObject({
      id: "io.github.invinsiblesri.nuvio-directstream",
      version: "0.1.19",
      name: "Nuvio DirectStream",
      types: ["movie", "series"],
      // No idPrefixes: inject Add Direct Link into existing Nuvio titles too.
      resources: ["catalog", "meta", "stream"],
      catalogs: [
        {
          type: "movie",
          id: "direct-links",
          name: "Direct Links",
        },
        {
          type: "series",
          id: "directstream-playlist",
          name: "DirectStream Playlist",
        },
        {
          type: "series",
          id: "directstream-zip",
          name: "DirectStream ZIP",
        },
      ],
      behaviorHints: { configurable: true },
    });
    expect(manifest.behaviorHints.configurationRequired).toBeUndefined();
    expect(JSON.stringify(manifest)).not.toContain(token);
  });

  it("returns attached streams plus Add Direct Link for any existing movie/series id", async () => {
    const { repository, token, library } = await setupLibrary();
    const { addTitleStream } = await import("@/lib/title-streams");

    await addTitleStream(repository, library.id, {
      type: "movie",
      id: "tt1366182",
      url: `${server.origin}/video.mp4`,
    });
    await addTitleStream(repository, library.id, {
      type: "movie",
      id: "tt1366182",
      url: `${server.origin}/video.mp4`,
    });

    const movieResponse = await call(token, ["stream", "movie", "tt1366182.json"], repository);
    const movie = await movieResponse.json();
    expect(movie.streams).toHaveLength(2);
    expect(movie.streams[0]).toMatchObject({
      name: "video",
      url: `${server.origin}/video.mp4`,
    });
    expect(movie.streams[1]).toMatchObject({ title: "Add Direct Link" });
    expect(movie.streams[1].externalUrl).toContain(`/${token}/configure?`);
    expect(new URL(movie.streams[1].externalUrl).searchParams.get("id")).toBe("tt1366182");
    expect(new URL(movie.streams[1].externalUrl).searchParams.get("type")).toBe("movie");

    const seriesResponse = await call(token, ["stream", "series", "tt0000002%3A1%3A3.json"], repository);
    const series = await seriesResponse.json();
    expect(series.streams[0]).toMatchObject({ title: "Add Direct Link" });
    expect(new URL(series.streams[0].externalUrl).searchParams.get("id")).toBe("tt0000002:1:3");
    expect(new URL(series.streams[0].externalUrl).searchParams.get("type")).toBe("series");
  });

  it("adds a link, then lists it in the catalog and meta", async () => {
    const { repository, token, library } = await setupLibrary();
    const link = await addLink(repository, library.id, {
      url: `${server.origin}/video.mp4`,
    });

    const catalogResponse = await call(token, ["catalog", "movie", "direct-links.json"], repository);
    const catalog = await catalogResponse.json();
    expect(catalog.metas).toHaveLength(1);
    expect(catalog.metas[0]).toMatchObject({
      id: `directstream:${link.id}`,
      type: "movie",
      name: link.displayName,
    });
    expect(JSON.stringify(catalog)).not.toContain(link.originalUrl);

    const metaResponse = await call(
      token,
      ["meta", "movie", `${encodeURIComponent(directStreamId(link.id))}.json`],
      repository,
    );
    const meta = await metaResponse.json();
    expect(meta.meta.id).toBe(`directstream:${link.id}`);
    expect(meta.meta.description).toContain("Source host:");
    expect(meta.meta.description).toContain("Codecs, audio tracks, and subtitles were not inspected.");
  });

  it("returns the direct URL in the stream response by default", async () => {
    const { repository, token, library } = await setupLibrary();
    const link = await addLink(repository, library.id, {
      url: `${server.origin}/video.mp4`,
    });

    const response = await call(
      token,
      ["stream", "movie", `${encodeURIComponent(directStreamId(link.id))}.json`],
      repository,
    );
    const stream = await response.json();
    expect(stream.streams).toHaveLength(1);
    expect(stream.streams[0].url).toBe(link.originalUrl);
    expect(stream.streams[0].name).toBe("video");
  });

  it("supports skip pagination", async () => {
    const { repository, token, library } = await setupLibrary();
    const first = await addLink(repository, library.id, { url: `${server.origin}/video1.mp4` });
    await addLink(repository, library.id, { url: `${server.origin}/video2.mp4` });

    const page = await call(
      token,
      ["catalog", "movie", "direct-links", "skip=1.json"],
      repository,
    );
    const body = await page.json();
    expect(body.metas).toHaveLength(1);
    expect(body.metas[0].id).toBe(`directstream:${first.id}`);
  });

  it("returns an identical 404 for unknown tokens on every route", async () => {
    const { repository } = await setupLibrary();
    const unknown = generateToken();
    const paths = [
      ["manifest.json"],
      ["catalog", "movie", "direct-links.json"],
      ["meta", "movie", "directstream:00000000-0000-4000-8000-000000000000.json"],
      ["stream", "movie", "directstream:00000000-0000-4000-8000-000000000000.json"],
      ["play", "00000000-0000-4000-8000-000000000000"],
      ["not-a-route"],
    ];

    const bodies: string[] = [];
    for (const path of paths) {
      const response = await call(unknown, path, repository);
      expect(response.status).toBe(404);
      expect(response.headers.get("access-control-allow-origin")).toBe("*");
      bodies.push(await response.text());
    }
    expect(new Set(bodies).size).toBe(1);
    expect(bodies[0]).toBe(JSON.stringify({ error: "not_found" }));
  });

  it("returns 404 when the token is missing", async () => {
    const { repository } = await setupLibrary();
    const response = await call(null, ["manifest.json"], repository);
    expect(response.status).toBe(404);
    expect(await response.text()).toBe(JSON.stringify({ error: "not_found" }));
  });

  it("invalidates the old token after rotation", async () => {
    const { repository, token, library } = await setupLibrary();
    const next = generateToken();
    await repository.rotateToken(library.id, hashToken(next));

    expect((await call(token, ["manifest.json"], repository)).status).toBe(404);
    expect((await call(next, ["manifest.json"], repository)).status).toBe(200);
  });

  it("handles CORS preflight and methods", async () => {
    const { repository, token } = await setupLibrary();
    const options = await call(token, ["manifest.json"], repository, "OPTIONS");
    expect(options.status).toBe(204);
    expect(options.headers.get("access-control-allow-origin")).toBe("*");
    expect(options.headers.get("access-control-allow-methods")).toContain("OPTIONS");

    const post = await call(token, ["manifest.json"], repository, "POST");
    expect(post.status).toBe(405);
  });

  it("never returns stored headers in config DTOs or default addon responses", async () => {
    const { repository, token, library } = await setupLibrary();
    const secret = "Bearer this-must-not-leak";
    const link = await addLink(repository, library.id, {
      url: `${server.origin}/secret.mp4`,
      headers: { Authorization: secret },
    });

    const dto = JSON.stringify(linkToDto(link));
    expect(dto).not.toContain(secret);
    expect(dto).not.toContain("encryptedHeaders");

    const meta = await (
      await call(token, ["meta", "movie", `${encodeURIComponent(directStreamId(link.id))}.json`], repository)
    ).text();
    const stream = await (
      await call(token, ["stream", "movie", `${encodeURIComponent(directStreamId(link.id))}.json`], repository)
    ).text();

    expect(meta).not.toContain(secret);
    expect(stream).not.toContain(secret);
    expect(stream).toContain("compatibility proxy");
  });

  it("only exposes headers when the user explicitly enables player headers", async () => {
    const { repository, token, library } = await setupLibrary();
    const secret = "Bearer explicit-opt-in";
    const link = await addLink(repository, library.id, {
      url: `${server.origin}/secret2.mp4`,
      headers: { Authorization: secret },
      exposeHeaders: true,
    });

    const stream = await (
      await call(token, ["stream", "movie", `${encodeURIComponent(directStreamId(link.id))}.json`], repository)
    ).json();

    expect(stream.streams[0].behaviorHints.proxyHeaders.request).toEqual({
      authorization: secret,
    });
    expect(stream.streams[0].behaviorHints.notWebReady).toBe(true);
    expect(JSON.stringify(linkToDto(link))).not.toContain(secret);
  });

  it("returns the token-scoped proxy URL when proxy mode is enabled", async () => {
    const { repository, token, library } = await setupLibrary();
    const link = await addLink(repository, library.id, {
      url: `${server.origin}/proxy.mp4`,
      proxyEnabled: true,
    });

    const stream = await (
      await call(token, ["stream", "movie", `${encodeURIComponent(directStreamId(link.id))}.json`], repository)
    ).json();

    expect(stream.streams[0].url).toBe(
      `https://addon.example/${encodeURIComponent(token)}/play/${link.id}`,
    );
    expect(stream.streams[0].name).toBe("proxy");
  });
});
