import { afterEach, describe, expect, it, vi } from "vitest";
import { buildStream } from "@/lib/addon/builders";
import {
  copyCloudflareVideoFromUrl,
  getCloudflareVideo,
  hasCloudflareStreamConfig,
} from "@/lib/cloudflare-stream";
import { MemoryRepository } from "@/lib/repository/memory";
import { ensureCloudflareTranscode } from "@/lib/transcode";
import type { LinkRow, NewLinkRow } from "@/lib/types";

const ENV_KEYS = [
  "CLOUDFLARE_STREAM_API_TOKEN",
  "CLOUDFLARE_API_TOKEN",
  "CLOUDFLARE_ACCOUNT_ID",
  "CLOUDFLARE_STREAM_ACCOUNT_ID",
  "CF_ACCOUNT_ID",
] as const;

function clearCloudflareEnv() {
  for (const key of ENV_KEYS) delete process.env[key];
}

function setCloudflareEnv() {
  clearCloudflareEnv();
  process.env.CLOUDFLARE_STREAM_API_TOKEN = "test-cloudflare-token";
  process.env.CLOUDFLARE_ACCOUNT_ID = "test-account-id";
}

function storedLinkInput(libraryId: string, overrides: Partial<NewLinkRow> = {}): NewLinkRow {
  return {
    id: "9f8c8a18-1234-4abc-8def-1234567890ab",
    libraryId,
    originalUrl: "https://cdn.example/movie.mkv",
    normalizedUrlHash: "hash-1",
    displayName: "Movie 2026",
    host: "cdn.example",
    status: "ready",
    statusDetail: "The origin declared a video media type.",
    httpStatus: 200,
    inspectedAt: new Date(),
    size: 1000,
    mime: "video/x-matroska",
    rangeSupported: true,
    authRequired: false,
    filename: "Movie.2026.HEVC.mkv",
    finalHost: "cdn.example",
    encryptedHeaders: null,
    headerCount: 0,
    proxyEnabled: false,
    exposeHeaders: false,
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  clearCloudflareEnv();
});

describe("Cloudflare Stream client", () => {
  it("stays inert without Stream env configuration", async () => {
    clearCloudflareEnv();
    const fetchSpy = vi.fn(async () => {
      throw new Error("fetch should not be called");
    });
    vi.stubGlobal("fetch", fetchSpy);

    expect(hasCloudflareStreamConfig()).toBe(false);
    await expect(
      copyCloudflareVideoFromUrl({ url: "https://cdn.example/movie.mkv", name: "Movie", linkId: "id" }),
    ).rejects.toThrow(/not configured/i);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("copies from URL with Stream Write auth and normalizes queued state", async () => {
    setCloudflareEnv();
    let seenUrl = "";
    let seenInit: RequestInit | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        seenUrl = input instanceof Request ? input.url : input.toString();
        seenInit = init;
        return new Response(
          JSON.stringify({
            success: true,
            errors: [],
            result: {
              uid: "cf-video-123",
              readyToStream: false,
              status: { state: "queued" },
              playback: { hls: "https://customer-test.cloudflarestream.com/cf-video-123/manifest/video.m3u8" },
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }),
    );

    const result = await copyCloudflareVideoFromUrl({
      url: "https://cdn.example/movie.mkv",
      name: "Movie 2026",
      linkId: "9f8c8a18-1234-4abc-8def-1234567890ab",
    });

    expect(result).toEqual({
      videoId: "cf-video-123",
      status: "queued",
      playbackUrl: null,
      error: null,
    });
    expect(seenUrl).toBe(
      "https://api.cloudflare.com/client/v4/accounts/test-account-id/stream/copy",
    );
    const headers = new Headers(seenInit?.headers);
    expect(headers.get("authorization")).toBe("Bearer test-cloudflare-token");
    const body = JSON.parse(String(seenInit?.body)) as Record<string, unknown>;
    expect(body).toMatchObject({
      input: "https://cdn.example/movie.mkv",
      name: "Movie 2026",
      requireSignedURLs: false,
    });
    expect(body.meta).toMatchObject({ linkId: "9f8c8a18-1234-4abc-8def-1234567890ab" });
  });

  it("reads a ready video and returns its HLS playback URL", async () => {
    setCloudflareEnv();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            success: true,
            result: {
              uid: "cf-video-123",
              readyToStream: true,
              status: { state: "ready" },
              playback: {
                hls: "https://customer-test.cloudflarestream.com/cf-video-123/manifest/video.m3u8",
              },
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ),
    );

    await expect(getCloudflareVideo("cf-video-123")).resolves.toEqual({
      videoId: "cf-video-123",
      status: "ready",
      playbackUrl: "https://customer-test.cloudflarestream.com/cf-video-123/manifest/video.m3u8",
      error: null,
    });
  });
});

describe("Cloudflare transcode lifecycle", () => {
  it("enqueues on add and refreshes to a ready transcode stream", async () => {
    setCloudflareEnv();
    const repository = new MemoryRepository();
    const library = await repository.createLibrary("hash-a");
    const link = await repository.createLink(storedLinkInput(library.id));

    let copyCalls = 0;
    let getCalls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request) => {
        const url = input instanceof Request ? input.url : input.toString();
        if (url.endsWith("/stream/copy")) {
          copyCalls += 1;
          return new Response(
            JSON.stringify({
              success: true,
              result: { uid: "cf-video-123", status: { state: "queued" } },
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        getCalls += 1;
        return new Response(
          JSON.stringify({
            success: true,
            result: {
              uid: "cf-video-123",
              readyToStream: true,
              status: { state: "ready" },
              playback: {
                hls: "https://customer-test.cloudflarestream.com/cf-video-123/manifest/video.m3u8",
              },
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }),
    );

    const queued = await ensureCloudflareTranscode(repository, link);
    expect(copyCalls).toBe(1);
    expect(queued.transcodeStatus).toBe("queued");
    expect(buildStream(queued, { origin: "https://addon.example", token: "tok" }).streams).toHaveLength(2);

    await repository.updateLink(library.id, link.id, {
      transcodeUpdatedAt: new Date(Date.now() - 60_000),
    });
    const current = await repository.getLink(library.id, link.id);
    expect(current).not.toBeNull();
    const ready = await ensureCloudflareTranscode(repository, current as LinkRow);
    expect(getCalls).toBe(1);
    expect(ready.transcodeStatus).toBe("ready");

    const streams = buildStream(ready, { origin: "https://addon.example", token: "tok" }).streams;
    expect(streams).toHaveLength(3);
    expect(streams[1]).toMatchObject({ name: "DirectStream Movi" });
    expect(streams[2]).toMatchObject({
      name: "DirectStream Transcode",
      url: "https://customer-test.cloudflarestream.com/cf-video-123/manifest/video.m3u8",
    });
    expect(streams[2].description).toContain("1080p H.264/AAC");
  });

  it("skips links that require saved headers", async () => {
    setCloudflareEnv();
    const fetchSpy = vi.fn(async () => {
      throw new Error("fetch should not be called");
    });
    vi.stubGlobal("fetch", fetchSpy);
    const repository = new MemoryRepository();
    const library = await repository.createLibrary("hash-a");
    const link = await repository.createLink(
      storedLinkInput(library.id, { headerCount: 1, encryptedHeaders: "enc" }),
    );

    const result = await ensureCloudflareTranscode(repository, link);
    expect(result.transcodeVideoId).toBeUndefined();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
