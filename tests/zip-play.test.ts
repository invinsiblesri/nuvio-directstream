import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { deflateRawSync } from "node:zlib";
import { handleZipPlay } from "@/lib/addon/zip-play";
import { addonNotFound } from "@/lib/addon/headers";
import { MemoryRepository } from "@/lib/repository/memory";
import type { TestServer } from "./helpers/server";
import { allowOrigins, startTestServer } from "./helpers/server";

function u16(value: number): Buffer { const b = Buffer.alloc(2); b.writeUInt16LE(value, 0); return b; }
function u32(value: number): Buffer { const b = Buffer.alloc(4); b.writeUInt32LE(value >>> 0, 0); return b; }

function makeZip(name: string, data: Buffer, method = 8): Buffer {
  const nameBytes = Buffer.from(name, "utf8");
  const compressed = method === 8 ? deflateRawSync(data) : data;
  const local = Buffer.concat([
    u32(0x04034b50), u16(20), u16(0), u16(method), u16(0), u16(0), u32(0),
    u32(compressed.length), u32(data.length), u16(nameBytes.length), u16(0), nameBytes, compressed,
  ]);
  const central = Buffer.concat([
    u32(0x02014b50), u16(20), u16(20), u16(0), u16(method), u16(0), u16(0), u32(0),
    u32(compressed.length), u32(data.length), u16(nameBytes.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(0), nameBytes,
  ]);
  const eocd = Buffer.concat([
    u32(0x06054b50), u16(0), u16(0), u16(1), u16(1), u32(central.length), u32(local.length), u16(0),
  ]);
  return Buffer.concat([local, central, eocd]);
}

let source: TestServer | null = null;
let rangeRequests: Array<[number, number]> = [];

afterEach(async () => {
  await source?.close();
  source = null;
  rangeRequests = [];
});

async function setup(method = 8) {
  const data = Buffer.alloc(4096);
  for (let i = 0; i < data.length; i++) data[i] = i % 251;
  const archive = makeZip("Show.S01E01.mkv", data, method);
  rangeRequests = [];

  source = await startTestServer((request, response) => {
    const range = request.headers.range ?? "";
    const match = /^bytes=(\d+)-(\d+)$/.exec(range);
    if (!match) { response.writeHead(416); response.end(); return; }
    const start = Number(match[1]);
    const requestedEnd = Number(match[2]);
    const end = Math.min(requestedEnd, archive.length - 1);
    rangeRequests.push([start, requestedEnd]);
    if (start >= archive.length || end < start) { response.writeHead(416); response.end(); return; }
    const body = archive.subarray(start, end + 1);
    response.writeHead(206, {
      "Content-Range": `bytes ${start}-${end}/${archive.length}`,
      "Content-Length": String(body.length),
      "Accept-Ranges": "bytes",
      "Content-Type": "application/octet-stream",
    });
    response.end(body);
  });
  allowOrigins(source.origin);

  const repository = new MemoryRepository();
  const library = await repository.createLibrary(randomUUID());
  const id = randomUUID();
  const link = await repository.createLink({
    id,
    libraryId: library.id,
    originalUrl: `${source.origin}/pack.zip`,
    normalizedUrlHash: `zip-play-${id}`,
    displayName: "Show",
    host: "127.0.0.1",
    status: "possibly_compatible",
    statusDetail: "ZIP",
    httpStatus: 206,
    inspectedAt: new Date(),
    size: archive.length,
    mime: "application/zip",
    rangeSupported: true,
    authRequired: false,
    filename: "pack.zip",
    finalHost: "127.0.0.1",
    encryptedHeaders: null,
    headerCount: 0,
    proxyEnabled: false,
    exposeHeaders: false,
    posterUrl: null,
    logoUrl: null,
    backgroundUrl: null,
    releaseYear: null,
  });

  return { repository, link, data };
}

describe("DirectStream ZIP episode HTTP responses", () => {
  it.each([8, 0])("returns exact ranges, safe headers, HEAD, 416, and 404 for method %s", async (method) => {
    const { repository, link, data } = await setup(method);

    const response = await handleZipPlay({
      repository,
      link,
      seasonNumber: 1,
      episodeNumber: 1,
      method: "GET",
      requestHeaders: new Headers({ range: "bytes=100-199" }),
    });

    expect(response.status).toBe(206);
    expect(response.headers.get("content-range")).toBe("bytes 100-199/4096");
    expect(response.headers.get("content-length")).toBe("100");
    expect(response.headers.get("accept-ranges")).toBe("bytes");
    expect(response.headers.get("content-type")).toBe("video/x-matroska");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("content-disposition")).toContain("inline");
    expect(response.headers.get("content-disposition")).toContain("Show.S01E01.mkv");
    const output = Buffer.from(await response.arrayBuffer());
    expect(output.equals(data.subarray(100, 200))).toBe(true);
    expect(JSON.stringify([...response.headers])).not.toContain(source!.origin);

    const head = await handleZipPlay({
      repository,
      link,
      seasonNumber: 1,
      episodeNumber: 1,
      method: "HEAD",
      requestHeaders: new Headers({ range: "bytes=100-199" }),
    });
    expect(head.status).toBe(206);
    expect(head.headers.get("content-length")).toBe("100");
    expect(head.headers.get("content-range")).toBe("bytes 100-199/4096");
    expect((await head.arrayBuffer()).byteLength).toBe(0);

    const invalid = await handleZipPlay({
      repository,
      link,
      seasonNumber: 1,
      episodeNumber: 1,
      method: "GET",
      requestHeaders: new Headers({ range: "bytes=999999-" }),
    });
    expect(invalid.status).toBe(416);
    expect(invalid.headers.get("content-range")).toBe("bytes */4096");
    expect(invalid.headers.get("accept-ranges")).toBe("bytes");
    expect(invalid.headers.get("cache-control")).toBe("private, no-store");
    await invalid.arrayBuffer();

    const missing = await handleZipPlay({
      repository,
      link,
      seasonNumber: 1,
      episodeNumber: 99,
      method: "GET",
      requestHeaders: new Headers(),
    });
    const unknown = addonNotFound();
    expect(missing.status).toBe(404);
    expect(await missing.text()).toBe(await unknown.text());
    expect(missing.headers.get("cache-control")).toBe(unknown.headers.get("cache-control"));
  });
});
