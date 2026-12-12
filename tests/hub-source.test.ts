import { afterEach, describe, expect, it } from "vitest";
import { BlockedUrlError } from "@/lib/errors";
import { resolveHubSourceUrl } from "@/lib/hub-source";
import { allowOrigins, startTestServer, type TestServer } from "./helpers/server";

let source: TestServer | null = null;
let origin = "";
let requestedRanges: string[] = [];
let outputReads = 0;

afterEach(async () => {
  await source?.close();
  source = null;
  origin = "";
  requestedRanges = [];
  outputReads = 0;
});

describe("authorized HubCloud source adapter", () => {
  it("finds an emitted generated source + verifies only one output byte + safe range before rewriting", async () => {
    source = await startTestServer((request, response) => {
      if (request.url === "/hubcloud.php") {
        response.writeHead(200, { "Content-Type": "text/html" });
        response.end(`<html><a href="${origin}/download/movie.mkv">Direct Download</a></html>`);
        return;
      }
      if (request.url === "/download/movie.mkv") {
        const range = request.headers.range;
        requestedRanges.push(range ?? "");
        outputReads += 1;
        if (range !== "bytes=0-0") { response.writeHead(416); response.end(); return; }
        response.writeHead(206, {
          "Content-Type": "video/x-matroska",
          "Content-Disposition": 'attachment; filename="movie.mkv"',
          "Content-Length": "1",
          "Content-Range": "bytes 0-0/1000",
          "Accept-Ranges": "bytes",
        });
        response.end("x");
        return;
      }
      response.writeHead(404); response.end();
    });
    origin = source.origin;
    allowOrigins(origin);

    const result = await resolveHubSourceUrl(`${origin}/hubcloud.php`, { referer: origin });
    expect(result).toBe(`${origin}/download/movie.mkv`);
    expect(requestedRanges).toEqual(["bytes=0-0"]);
    expect(outputReads).toBe(1);
  });

  it("finds source-emitted HubDrive → HubCloud → generated output links", async () => {
    source = await startTestServer((request, response) => {
      const requestUrl = request.url ?? "";
      if (requestUrl.startsWith("/file/movie")) {
        response.writeHead(200, { "Content-Type": "text/html" });
        response.end(`<html><a href="${origin}/hubcloud.php?id=1">Download HubCloud</a></html>`);
        return;
      }
      if (requestUrl.startsWith("/hubcloud.php")) {
        response.writeHead(200, { "Content-Type": "text/html" });
        response.end(`<html><a href="${origin}/download/movie.mp4">Direct Download</a></html>`);
        return;
      }
      if (requestUrl === "/download/movie.mp4") {
        if (request.headers.range !== "bytes=0-0") { response.writeHead(416); response.end(); return; }
        response.writeHead(206, {
          "Content-Type": "video/mp4",
          "Content-Disposition": 'attachment; filename="movie.mp4"',
          "Content-Length": "1",
          "Content-Range": "bytes 0-0/1000",
          "Accept-Ranges": "bytes",
        });
        response.end("x");
        return;
      }
      response.writeHead(404); response.end();
    });
    origin = source.origin;
    allowOrigins(origin);

    expect(await resolveHubSourceUrl(`${origin}/file/movie`, {})).toBe(`${origin}/download/movie.mp4`);
  });

  it.each([
    "Generate", "Download Link", "Download HubCloud", "Download&nbsp;HubCloud", "hubcloud", "hubcloud.php", "Download HubDrive",
  ])(
    "recognizes safe source-exposed %s HubCloud targets",
    async (label) => {
      source = await startTestServer((request, response) => {
        if (request.url === "/file") {
          response.writeHead(200, { "Content-Type": "text/html" });
          response.end(`<html><a href="${origin}/hubcloud.php">${label}</a></html>`);
          return;
        }
        if (request.url === "/hubcloud.php") {
          response.writeHead(200, { "Content-Type": "text/html" });
          response.end(`<html><a href="${origin}/download/movie.mp4">Direct Download</a></html>`);
          return;
        }
        if (request.url === "/download/movie.mp4") {
          response.writeHead(206, {
            "Content-Type": "video/mp4",
            "Content-Disposition": 'attachment; filename="movie.mp4"',
            "Content-Length": "1",
            "Content-Range": "bytes 0-0/1000",
            "Accept-Ranges": "bytes",
          });
          response.end("x");
          return;
        }
        response.writeHead(404); response.end();
      });
      origin = source.origin;
      allowOrigins(origin);

      expect(await resolveHubSourceUrl(`${origin}/file`)).toBe(`${origin}/download/movie.mp4`);
    },
  );

  it.each([
    ".mkv", ".mp4", ".m4v", ".webm", ".mov", ".avi", ".wmv", ".flv",
    ".ts", ".m2ts", ".m2t", ".mpg", ".mpeg", ".zip",
  ])("accepts independently verified supported output %s", async (extension) => {
    source = await startTestServer((request, response) => {
      if (request.url === "/hubcloud.php") {
        response.writeHead(200, { "Content-Type": "text/html" });
        response.end(`<html><a href="${origin}/download/movie${extension}">Direct Download</a></html>`);
        return;
      }
      if (request.url === `/download/movie${extension}`) {
        if (request.headers.range !== "bytes=0-0") { response.writeHead(416); response.end(); return; }
        response.writeHead(206, {
          "Content-Type": extension === ".zip" ? "application/zip" : "application/octet-stream",
          "Content-Disposition": `attachment; filename="movie${extension}"`,
          "Content-Length": "1",
          "Content-Range": "bytes 0-0/1000",
          "Accept-Ranges": "bytes",
        });
        response.end("x");
        return;
      }
      response.writeHead(404); response.end();
    });
    origin = source.origin;
    allowOrigins(origin);

    const original = `${origin}/hubcloud.php`;
    expect(await resolveHubSourceUrl(original)).toBe(`${origin}/download/movie${extension}`);
  });

  it.each([".rar", ".7z", ".nzb", ".torrent", ".iso", ".m3u8", ".mpd", ".m4s"])(
    "leaves unsupported %s output untouched",
    async (extension) => {
      source = await startTestServer((request, response) => {
        if (request.url === "/hubcloud.php") {
          response.writeHead(200, { "Content-Type": "text/html" });
          response.end(`<html><a href="${origin}/download/movie${extension}">Direct Download</a></html>`);
          return;
        }
        if (request.url === `/download/movie${extension}`) {
          response.writeHead(206, {
            "Content-Type": "application/octet-stream",
            "Content-Disposition": `attachment; filename="movie${extension}"`,
            "Content-Length": "1",
            "Content-Range": "bytes 0-0/1000",
            "Accept-Ranges": "bytes",
          });
          response.end("x");
          return;
        }
        response.writeHead(404); response.end();
      });
      origin = source.origin;
      allowOrigins(origin);

      const original = `${origin}/hubcloud.php`;
      expect(await resolveHubSourceUrl(original)).toBe(original);
    },
  );

  it("rejects incorrect range totals + missing required verification headers + incompatible output names", async () => {
    source = await startTestServer((request, response) => {
      if (request.url === "/hubcloud.php") {
        response.writeHead(200, { "Content-Type": "text/html" });
        response.end(`<html><a href="${origin}/download/movie.mp4">Direct Download</a></html>`);
        return;
      }
      if (request.url === "/download/movie.mp4") {
        response.writeHead(206, {
          "Content-Type": "video/mp4",
          "Content-Disposition": 'attachment; filename="movie.mp4"',
          "Content-Length": "1",
          // `*` + missing totals cannot prove a correct range response.
          "Content-Range": "bytes 0-0/*",
          "Accept-Ranges": "not-bytes",
        });
        response.end("x");
        return;
      }
      response.writeHead(404); response.end();
    });
    origin = source.origin;
    allowOrigins(origin);

    const original = `${origin}/hubcloud.php`;
    expect(await resolveHubSourceUrl(original)).toBe(original);
  });

  it.each([
    "http://2130706433/",
    "http://0x7f.0.0.1/",
    "http://0177.0.0.1/",
    "http://127.1/",
    "http://127.0.0.1@evil.example/",
    "http://evil.example@127.0.0.1/",
    "http://127.0.0.1\\@evil.example/",
    "http://localhost/",
  ])("rejects ambiguous/protected raw host forms %s", async (url) => {
    await expect(resolveHubSourceUrl(url)).rejects.toBeInstanceOf(BlockedUrlError);
  });

  it("leaves ordinary + unverified + unsupported sources untouched + doesn’t scan output", async () => {
    source = await startTestServer((request, response) => {
      response.writeHead(200, { "Content-Type": "video/mp4", "Content-Length": "100" });
      response.end("not called output reads");
    });
    origin = source.origin;
    allowOrigins(origin);

    const sourceUrl = `${origin}/movie.mp4`;
    expect(await resolveHubSourceUrl(sourceUrl)).toBe(sourceUrl);
    expect(outputReads).toBe(0);
  });
});
