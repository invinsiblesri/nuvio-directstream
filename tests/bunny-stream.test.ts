import { afterEach, describe, expect, it, vi } from "vitest";
import { buildStream } from "@/lib/addon/builders";
import {
  enqueueBunnyTranscode,
  getBunnyVideo,
  hasBunnyStreamConfig,
} from "@/lib/bunny-stream";
import { MemoryRepository } from "@/lib/repository/memory";
import { ensureTranscode } from "@/lib/transcode";
import type { LinkRow, NewLinkRow } from "@/lib/types";

const ENV_KEYS = [
  "BUNNY_STREAM_API_KEY",
  "BUNNY_API_KEY",
  "BUNNY_VIDEO_LIBRARY_ID",
  "BUNNY_LIBRARY_ID",
  "BUNNY_CDN_HOSTNAME",
  "CLOUDFLARE_STREAM_API_TOKEN",
  "CLOUDFLARE_API_TOKEN",
  "CLOUDFLARE_ACCOUNT_ID",
  "CLOUDFLARE_STREAM_ACCOUNT_ID",
  "CF_ACCOUNT_ID",
] as const;

function clearEnv() {
  for (const key of ENV_KEYS) delete process.env[key];
}

function setBunnyEnv() {
  clearEnv();
  process.env.BUNNY_STREAM_API_KEY = "test-bunny-key";
  process.env.BUNNY_VIDEO_LIBRARY_ID = "837027";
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
  clearEnv();
});

describe("Bunny Stream client", () => {
  it("stays inert without Bunny env configuration", async () => {
    clearEnv();
    const fetchSpy = vi.fn(async () => {
      throw new Error("fetch should not be called");
    });
    vi.stubGlobal("fetch", fetchSpy);

    expect(hasBunnyStreamConfig()).toBe(false);
    await expect(
      enqueueBunnyTranscode({ url: "https://cdn.example/movie.mkv", name: "Movie" }),
    ).rejects.toThrow(/not configured/i);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("fetches from URL via POST /videos/fetch and normalizes processing state", async () => {
    setBunnyEnv();
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url = input instanceof Request ? input.url : input.toString();
        calls.push({ url, init });
        if (url.endsWith("/videos/fetch")) {
          return new Response(JSON.stringify({ id: "bunny-guid-1", success: true, message: "OK" }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({
            guid: "bunny-guid-1",
            status: 3,
            encodeProgress: 42,
            outputCodecs: "x264",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }),
    );

    const result = await enqueueBunnyTranscode({
      url: "https://cdn.example/movie.mkv",
      name: "Movie 2026",
    });

    expect(result).toEqual({ videoId: "bunny-guid-1", status: "processing", playbackUrl: null, error: null });
    expect(calls.map((c) => c.url)).toEqual([
      "https://video.bunnycdn.com/library/837027/videos/fetch",
      "https://video.bunnycdn.com/library/837027/videos/bunny-guid-1",
    ]);
    expect(new Headers(calls[0].init?.headers).get("AccessKey")).toBe("test-bunny-key");
    expect(JSON.parse(String(calls[0].init?.body))).toMatchObject({
      url: "https://cdn.example/movie.mkv",
      title: "Movie 2026",
    });
  });

  it("returns the API playlistUrl when finished and constructs a fallback otherwise", async () => {
    setBunnyEnv();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            guid: "bunny-guid-1",
            status: 4,
            playlistUrl: "https://vz-custom.b-cdn.net/bunny-guid-1/playlist.m3u8",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ),
    );
    await expect(getBunnyVideo("bunny-guid-1")).resolves.toMatchObject({
      status: "ready",
      playbackUrl: "https://vz-custom.b-cdn.net/bunny-guid-1/playlist.m3u8",
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ guid: "bunny-guid-2", status: 4 }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    await expect(getBunnyVideo("bunny-guid-2")).resolves.toMatchObject({
      status: "ready",
      playbackUrl: "https://vz-837027.b-cdn.net/bunny-guid-2/playlist.m3u8",
    });
  });
});

describe("Bunny transcode lifecycle", () => {
  it("prefers Bunny over Cloudflare and emits a Bunny transcode stream when ready", async () => {
    setBunnyEnv();
    process.env.CLOUDFLARE_STREAM_API_TOKEN = "cf-token";
    process.env.CLOUDFLARE_ACCOUNT_ID = "cf-account";

    const repository = new MemoryRepository();
    const library = await repository.createLibrary("hash-a");
    const link = await repository.createLink(storedLinkInput(library.id));

    let phase: "fetch" | "ready" = "fetch";
    const fetchSpy = vi.fn(async (input: string | URL | Request) => {
      const url = input instanceof Request ? input.url : input.toString();
      expect(url).not.toContain("api.cloudflare.com");
      if (url.endsWith("/videos/fetch")) {
        return new Response(JSON.stringify({ id: "bunny-guid-9", success: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (phase === "fetch") {
        return new Response(JSON.stringify({ guid: "bunny-guid-9", status: 2 }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(
        JSON.stringify({
          guid: "bunny-guid-9",
          status: 4,
          playlistUrl: "https://vz-test.b-cdn.net/bunny-guid-9/playlist.m3u8",
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchSpy);

    const queued = await ensureTranscode(repository, link);
    expect(queued.transcodeProvider).toBe("bunny");
    expect(queued.transcodeVideoId).toBe("bunny-guid-9");
    expect(queued.transcodeStatus).toBe("processing");

    phase = "ready";
    await repository.updateLink(library.id, link.id, {
      transcodeUpdatedAt: new Date(Date.now() - 60_000),
    });
    const current = await repository.getLink(library.id, link.id);
    const ready = await ensureTranscode(repository, current as LinkRow);
    expect(ready.transcodeStatus).toBe("ready");

    const streams = buildStream(ready, { origin: "https://addon.example", token: "tok" }).streams;
    expect(streams).toHaveLength(3);
    expect(streams[1]).toMatchObject({ name: "DirectStream Movi" });
    expect(streams[2]).toMatchObject({
      name: "DirectStream Transcode",
      url: "https://vz-test.b-cdn.net/bunny-guid-9/playlist.m3u8",
    });
    expect(streams[2].description).toContain("Bunny Stream");
    expect(streams[2].description).toContain("1080p H.264/AAC");
  });

  it("skips header-protected links without forwarding saved headers", async () => {
    setBunnyEnv();
    const fetchSpy = vi.fn(async () => {
      throw new Error("fetch should not be called");
    });
    vi.stubGlobal("fetch", fetchSpy);
    const repository = new MemoryRepository();
    const library = await repository.createLibrary("hash-a");
    const link = await repository.createLink(
      storedLinkInput(library.id, { headerCount: 1, encryptedHeaders: "enc" }),
    );

    const result = await ensureTranscode(repository, link);
    expect(result.transcodeVideoId).toBeUndefined();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
