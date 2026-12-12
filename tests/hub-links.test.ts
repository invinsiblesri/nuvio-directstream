import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { addOrReuseLink } from "@/lib/links";
import { MemoryRepository } from "@/lib/repository/memory";
import { addTitleStream } from "@/lib/title-streams";
import { allowOrigins, startTestServer, type TestServer } from "./helpers/server";

let source: TestServer | null = null;
let origin = "";

afterEach(async () => {
  await source?.close();
  source = null;
  origin = "";
});

async function startAuthorizedSource(): Promise<string> {
  source = await startTestServer((request, response) => {
    const requestUrl = request.url ?? "";
    if (requestUrl.startsWith("/hubcloud.php")) {
      response.writeHead(200, { "Content-Type": "text/html" });
      response.end(`<html><a href="${origin}/download/movie.mp4">Direct Download</a></html>`);
      return;
    }
    if (requestUrl === "/download/movie.mp4") {
      const common = {
        "Content-Type": "video/mp4",
        "Content-Disposition": 'attachment; filename="movie.mp4"',
        "Accept-Ranges": "bytes",
      };
      if (request.method === "HEAD") {
        response.writeHead(200, { ...common, "Content-Length": "1000" });
        response.end();
        return;
      }
      if (request.headers.range === "bytes=0-0") {
        response.writeHead(206, {
          ...common,
          "Content-Length": "1",
          "Content-Range": "bytes 0-0/1000",
        });
        response.end("x");
        return;
      }
      response.writeHead(416, { ...common, "Content-Range": "bytes */1000" });
      response.end();
      return;
    }
    response.writeHead(404); response.end();
  });
  origin = source.origin;
  allowOrigins(origin);
  return `${origin}/hubcloud.php`;
}

async function repositoryWithLibrary(): Promise<{ repository: MemoryRepository; libraryId: string }> {
  const repository = new MemoryRepository();
  const library = await repository.createLibrary(randomUUID());
  return { repository, libraryId: library.id };
}

describe("HubCloud + HubDrive source adapter integration", () => {
  it("stores generated output for regular adds + reuses resolved output instead of re-scanning source", async () => {
    const originalUrl = await startAuthorizedSource();
    const { repository, libraryId } = await repositoryWithLibrary();

    const first = await addOrReuseLink(repository, libraryId, { url: originalUrl });
    expect(first.reused).toBe(false);
    expect(first.link.originalUrl).toBe(`${origin}/download/movie.mp4`);

    // Existing generated output uses the original-URL fast path + reuses it.
    const second = await addOrReuseLink(repository, libraryId, { url: first.link.originalUrl });
    expect(second.reused).toBe(true);
    expect(second.link.id).toBe(first.link.id);
  });

  it("routes per-title + per-episode Add Direct Link through generated output", async () => {
    const originalUrl = await startAuthorizedSource();
    const { repository, libraryId } = await repositoryWithLibrary();

    await addTitleStream(repository, libraryId, {
      type: "movie",
      id: "movie:test",
      url: originalUrl,
      displayName: "Test Movie",
    });
    await addTitleStream(repository, libraryId, {
      type: "series",
      id: "series:test:1:1",
      url: originalUrl,
      displayName: "Test Episode",
    });

    const links = (await repository.listLinks(libraryId, { limit: 10, offset: 0 })).links;
    expect(links).toHaveLength(1);
    expect(links[0]?.originalUrl).toBe(`${origin}/download/movie.mp4`);

    const movie = await repository.listTitleStreams(libraryId, "movie", "movie:test");
    const episode = await repository.listTitleStreams(libraryId, "series", "series:test:1:1");
    expect(movie[0]?.originalUrl).toBe(`${origin}/download/movie.mp4`);
    expect(episode[0]?.originalUrl).toBe(`${origin}/download/movie.mp4`);
  });
});
