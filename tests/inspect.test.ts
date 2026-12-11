import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { inspectUrl } from "@/lib/inspect";
import { BlockedUrlError } from "@/lib/errors";
import { allowOrigins, startTestServer, type TestServer } from "./helpers/server";
import type { IncomingMessage, ServerResponse } from "node:http";

let server: TestServer;
let bigSent = 0;

function route(request: IncomingMessage, response: ServerResponse): void {
  const url = new URL(request.url ?? "/", "http://test.local");
  const path = url.pathname;
  const isHead = request.method === "HEAD";

  if (path === "/pack.zip") {
    response.writeHead(200, {
      "Content-Type": "application/zip",
      "Content-Length": "1000",
      "Accept-Ranges": "bytes",
      "Content-Disposition": 'attachment; filename="Season.One.zip"',
    });
    response.end(isHead ? undefined : Buffer.alloc(1000));
    return;
  }

  if (path === "/video.mp4") {
    response.writeHead(200, {
      "Content-Type": "video/mp4",
      "Content-Length": "1000",
      "Accept-Ranges": "bytes",
    });
    response.end(isHead ? undefined : Buffer.alloc(1000));
    return;
  }

  if (path === "/auth") {
    response.writeHead(401, { "WWW-Authenticate": 'Basic realm="media"' });
    response.end("auth required");
    return;
  }

  if (path === "/missing") {
    response.writeHead(404, { "Content-Type": "text/html" });
    response.end("<h1>gone</h1>");
    return;
  }

  if (path === "/html") {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.end("<html>not media</html>");
    return;
  }

  if (path === "/nolength") {
    response.writeHead(200, { "Content-Type": "video/mp4" });
    response.end(isHead ? undefined : Buffer.alloc(10));
    return;
  }

  if (path === "/hls.m3u8") {
    response.writeHead(200, { "Content-Type": "application/vnd.apple.mpegurl" });
    response.end("#EXTM3U");
    return;
  }

  if (path === "/range") {
    if (isHead) {
      response.writeHead(405);
      response.end();
      return;
    }
    response.writeHead(206, {
      "Content-Type": "video/mp4",
      "Content-Range": "bytes 0-0/12345",
      "Accept-Ranges": "bytes",
      "Content-Length": "1",
    });
    response.end("x");
    return;
  }

  if (path === "/disposition") {
    response.writeHead(200, {
      "Content-Type": "video/mp4",
      "Content-Disposition": 'attachment; filename="My Movie.mp4"',
    });
    response.end(isHead ? undefined : Buffer.alloc(10));
    return;
  }

  if (path === "/file.mp4") {
    response.writeHead(200, { "Content-Type": "application/octet-stream" });
    response.end(isHead ? undefined : Buffer.alloc(10));
    return;
  }

  if (path === "/file") {
    response.writeHead(200, { "Content-Type": "application/octet-stream" });
    response.end(isHead ? undefined : Buffer.alloc(10));
    return;
  }

  if (path === "/header-auth") {
    if (request.headers["x-test-auth"] !== "yes") {
      response.writeHead(401, { "WWW-Authenticate": "Bearer" });
      response.end("no");
      return;
    }
    response.writeHead(200, { "Content-Type": "video/mp4", "Content-Length": "10" });
    response.end(isHead ? undefined : Buffer.alloc(10));
    return;
  }

  if (path === "/redirect-public") {
    response.writeHead(302, { Location: "/video.mp4" });
    response.end();
    return;
  }

  if (path === "/redirect-private") {
    response.writeHead(302, { Location: "http://10.0.0.1/secret" });
    response.end();
    return;
  }

  if (path === "/redirect-downgrade") {
    response.writeHead(302, { Location: "http://example.com/plain" });
    response.end();
    return;
  }

  if (path === "/redirect-loop") {
    response.writeHead(302, { Location: "/redirect-loop" });
    response.end();
    return;
  }

  if (path === "/big") {
    if (isHead) {
      response.writeHead(200);
      response.end();
      return;
    }

    response.writeHead(200, {
      "Content-Type": "video/mp4",
      "Content-Length": String(10 * 1024 * 1024),
    });

    const chunk = Buffer.alloc(64 * 1024, 1);
    const timer = setInterval(() => {
      if (response.destroyed) {
        clearInterval(timer);
        return;
      }
      bigSent += chunk.length;
      response.write(chunk);
    }, 2);

    response.on("close", () => clearInterval(timer));
    return;
  }

  response.writeHead(500);
  response.end("unknown test route");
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

afterEach(() => {
  vi.restoreAllMocks();
  bigSent = 0;
});

describe("media inspection", () => {
  it("recognizes ZIP season packs without claiming their inner episodes are verified", async () => {
    const result = await inspectUrl({ url: `${server.origin}/pack.zip` });
    expect(result.status).toBe("possibly_compatible");
    expect(result.mime).toBe("application/zip");
    expect(result.filename).toBe("Season.One.zip");
    expect(result.size).toBe(1000);
    expect(result.rangeSupported).toBe(true);
    expect(result.statusDetail).toContain("stored or DEFLATE video entries");
    expect(result.statusDetail).toContain("aren’t verified yet");
  });

  it("marks a declared video media type Ready", async () => {
    const result = await inspectUrl({ url: `${server.origin}/video.mp4` });
    expect(result.status).toBe("ready");
    expect(result.mime).toBe("video/mp4");
    expect(result.size).toBe(1000);
    expect(result.rangeSupported).toBe(true);
    expect(result.httpStatus).toBe(200);
  });

  it("never marks HTML as Ready", async () => {
    const result = await inspectUrl({ url: `${server.origin}/html` });
    expect(result.status).toBe("unsupported");
    expect(result.statusDetail).toMatch(/web page|text document/i);
  });

  it("detects authentication challenges", async () => {
    const result = await inspectUrl({ url: `${server.origin}/auth` });
    expect(result.status).toBe("auth_required");
    expect(result.authRequired).toBe(true);
    expect(result.httpStatus).toBe(401);
  });

  it("classifies 404 as an expired link", async () => {
    const result = await inspectUrl({ url: `${server.origin}/missing` });
    expect(result.status).toBe("expired");
    expect(result.httpStatus).toBe(404);
  });

  it("treats HLS as Possibly Compatible, not Ready", async () => {
    const result = await inspectUrl({ url: `${server.origin}/hls.m3u8` });
    expect(result.status).toBe("possibly_compatible");
    expect(result.statusDetail).toMatch(/unverified/i);
  });

  it("accepts a response without Content-Length and reports size as unknown", async () => {
    const result = await inspectUrl({ url: `${server.origin}/nolength` });
    expect(result.status).toBe("ready");
    expect(result.mime).toBe("video/mp4");
    expect(result.size).toBeNull();
    expect(result.httpStatus).toBe(200);
  });

  it("falls back to a ranged GET when HEAD is rejected", async () => {
    const result = await inspectUrl({ url: `${server.origin}/range` });
    expect(result.httpStatus).toBe(206);
    expect(result.size).toBe(12345);
    expect(result.rangeSupported).toBe(true);
    expect(result.status).toBe("ready");
  });

  it("reads the filename from Content-Disposition", async () => {
    const result = await inspectUrl({ url: `${server.origin}/disposition` });
    expect(result.filename).toBe("My Movie.mp4");
  });

  it("treats an extension as a hint only", async () => {
    const withHint = await inspectUrl({ url: `${server.origin}/file.mp4` });
    const withoutHint = await inspectUrl({ url: `${server.origin}/file` });
    expect(withHint.status).toBe("possibly_compatible");
    expect(withoutHint.status).toBe("unknown");
  });

  it("uses saved headers during inspection", async () => {
    const without = await inspectUrl({ url: `${server.origin}/header-auth` });
    const withHeaders = await inspectUrl({
      url: `${server.origin}/header-auth`,
      headers: { "x-test-auth": "yes" },
    });
    expect(without.status).toBe("auth_required");
    expect(withHeaders.status).toBe("ready");
    expect(withHeaders.checkedWithHeaders).toBe(true);
  });

  it("re-runs the guard on redirects and blocks redirect-to-private", async () => {
    await expect(
      inspectUrl({ url: `${server.origin}/redirect-private` }),
    ).rejects.toBeInstanceOf(BlockedUrlError);
  });

  it("bounds redirect loops", async () => {
    await expect(
      inspectUrl({ url: `${server.origin}/redirect-loop` }),
    ).rejects.toBeInstanceOf(BlockedUrlError);
  });

  it("follows public redirects", async () => {
    const result = await inspectUrl({ url: `${server.origin}/redirect-public` });
    expect(result.status).toBe("ready");
    expect(result.redirects).toBe(1);
    expect(result.finalHost).toBe(new URL(server.origin).host);
  });

  it("caps a large GET fallback body", async () => {
    const result = await inspectUrl({ url: `${server.origin}/big` });
    expect(result.size).toBe(10 * 1024 * 1024);
    expect(bigSent).toBeLessThan(2 * 1024 * 1024);
  });

  it("never logs the full URL or path", async () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => undefined);
    await inspectUrl({ url: `${server.origin}/video.mp4?token=super-secret` });
    const logged = spy.mock.calls.map((call) => call.join(" ")).join("\n");
    expect(logged).not.toContain("http://");
    expect(logged).not.toContain("/video.mp4");
    expect(logged).not.toContain("super-secret");
    expect(logged).toContain(new URL(server.origin).host);
  });
});
