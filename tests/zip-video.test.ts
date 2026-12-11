import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import { deflateRawSync } from "node:zlib";
import type { AddressInfo } from "node:net";
import { scanZipVideoEntries, zipOutputStream, type ZipVideoEntry } from "@/lib/zip-video";
import { allowOrigins } from "./helpers/server";

function u16(value: number): Buffer { const b = Buffer.alloc(2); b.writeUInt16LE(value, 0); return b; }
function u32(value: number): Buffer { const b = Buffer.alloc(4); b.writeUInt32LE(value >>> 0, 0); return b; }
function u64(value: number): Buffer { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(value), 0); return b; }

function makeZip(entries: Array<{ name: string; data: Buffer; method?: number }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;
  for (const item of entries) {
    const name = Buffer.from(item.name, "utf8");
    const method = item.method ?? 8;
    const compressed = method === 8 ? deflateRawSync(item.data) : item.data;
    const local = Buffer.concat([
      u32(0x04034b50), u16(20), u16(0), u16(method), u16(0), u16(0), u32(0),
      u32(compressed.length), u32(item.data.length), u16(name.length), u16(0), name, compressed,
    ]);
    localParts.push(local);
    centralParts.push(Buffer.concat([
      u32(0x02014b50), u16(20), u16(20), u16(0), u16(method), u16(0), u16(0), u32(0),
      u32(compressed.length), u32(item.data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset), name,
    ]));
    offset += local.length;
  }
  const localData = Buffer.concat(localParts);
  const central = Buffer.concat(centralParts);
  const eocd = Buffer.concat([
    u32(0x06054b50), u16(0), u16(0), u16(entries.length), u16(entries.length),
    u32(central.length), u32(localData.length), u16(0),
  ]);
  return Buffer.concat([localData, central, eocd]);
}

function makeZip64Stored(name: string, data: Buffer): Buffer {
  const nameBytes = Buffer.from(name, "utf8");
  const local = Buffer.concat([
    u32(0x04034b50), u16(45), u16(0), u16(0), u16(0), u16(0), u32(0),
    u32(data.length), u32(data.length), u16(nameBytes.length), u16(0), nameBytes, data,
  ]);
  const zip64Extra = Buffer.concat([u16(0x0001), u16(24), u64(data.length), u64(data.length), u64(0)]);
  const central = Buffer.concat([
    u32(0x02014b50), u16(45), u16(45), u16(0), u16(0), u16(0), u16(0), u32(0),
    u32(0xffffffff), u32(0xffffffff), u16(nameBytes.length), u16(zip64Extra.length), u16(0),
    u16(0), u16(0), u32(0), u32(0xffffffff), nameBytes, zip64Extra,
  ]);
  const centralOffset = local.length;
  const centralSize = central.length;
  const zip64EocdOffset = centralOffset + centralSize;
  const zip64Eocd = Buffer.concat([
    u32(0x06064b50), u64(44), u16(45), u16(45), u32(0), u32(0), u64(1), u64(1),
    u64(centralSize), u64(centralOffset),
  ]);
  const locator = Buffer.concat([u32(0x07064b50), u32(0), u64(zip64EocdOffset), u32(1)]);
  const classicEocd = Buffer.concat([
    u32(0x06054b50), u16(0), u16(0), u16(0xffff), u16(0xffff),
    u32(0xffffffff), u32(0xffffffff), u16(0),
  ]);
  return Buffer.concat([local, central, zip64Eocd, locator, classicEocd]);
}

async function readAll(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks);
}

let server: Server;
let baseUrl = "";
let archives = new Map<string, Buffer>();

beforeAll(async () => {
  server = createServer((req, res) => {
    const archive = archives.get(req.url ?? "") ?? Buffer.alloc(0);
    const range = req.headers.range;
    if (!range) { res.statusCode = 200; res.end(archive); return; }
    const match = /^bytes=(\d+)-(\d+)$/.exec(range);
    if (!match) { res.statusCode = 416; res.end(); return; }
    const start = Number(match[1]);
    const requestedEnd = Number(match[2]);
    const end = Math.min(requestedEnd, archive.length - 1);
    if (start >= archive.length || end < start) { res.statusCode = 416; res.end(); return; }
    const body = archive.subarray(start, end + 1);
    res.statusCode = 206;
    res.setHeader("Content-Range", `bytes ${start}-${end}/${archive.length}`);
    res.setHeader("Content-Length", body.length);
    res.end(req.method === "HEAD" ? undefined : body);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}`;
  allowOrigins(baseUrl);
});

afterAll(async () => { await new Promise<void>((resolve) => server.close(() => resolve())); });

async function scan(archiveName: string, archive: Buffer): Promise<ZipVideoEntry[]> {
  archives.set(`/${archiveName}`, archive);
  allowOrigins(baseUrl);
  return scanZipVideoEntries(`${baseUrl}/${archiveName}`);
}

describe("ZIP video scanner + individual episode streaming", () => {
  it.each([8, 0])("supports %s ZIP entries and range output", async (method) => {
    const first = Buffer.concat([Buffer.from([0x1a,0x45,0xdf,0xa3]), Buffer.from("first episode payload".repeat(20))]);
    const second = Buffer.from("second episode".repeat(20));
    const entries = await scan(`test-${method}.zip`, makeZip([
      { name: "Show.S01E02.mkv", data: second, method },
      { name: "Show.S01E01.mkv", data: first, method },
      { name: "notes.txt", data: Buffer.from("ignore"), method },
    ]));
    expect(entries).toHaveLength(2);
    expect(entries.map((entry) => entry.episode)).toEqual([1, 2]);
    expect(entries[0]?.title).toContain("Show");
    expect(entries[0]?.baseName).toBe("Show.S01E01.mkv");
    expect(entries[0]?.method).toBe(method);

    const output = await readAll(zipOutputStream(`${baseUrl}/test-${method}.zip`, {}, entries[0]!, { start: 0, end: 31, length: 32, partial: true }));
    expect(output.equals(first.subarray(0, 32))).toBe(true);
    expect(output.length).toBe(32);
  });

  it("supports single-disk ZIP64 EOCD + per-entry 64-bit sizes/offsets", async () => {
    const data = Buffer.from("payload".repeat(100));
    const entries = await scan("zip64.mkv.zip", makeZip64Stored("Show.S01E01.mkv", data));
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      season: 1,
      episode: 1,
      method: 0,
      compressedSize: data.length,
      uncompressedSize: data.length,
    });
  });

  it("supports suffix/inner ranges without reading another episode", async () => {
    const first = Buffer.alloc(4096);
    for (let i = 0; i < first.length; i++) first[i] = i % 251;
    const entries = await scan("ranges.zip", makeZip([{ name: "Show.S01E01.mkv", data: first, method: 0 }]));
    const entry = entries[0]!;
    const output = await readAll(zipOutputStream(`${baseUrl}/ranges.zip`, {}, entry, { start: 100, end: 199, length: 100, partial: true }));
    expect(output.equals(first.subarray(100, 200))).toBe(true);
  });

  it("recognizes common SxxEyy, 1x01, Episode, and Season + Episode names", async () => {
    const data = Buffer.from("payload".repeat(100));
    const entries = await scan("naming.zip", makeZip([
      { name: "Show.1x02.mkv", data, method: 0 },
      { name: "Show.S01.E01.mkv", data, method: 0 },
      { name: "Show.Season.1.Episode.3.mkv", data, method: 0 },
      { name: "Show.Episode.4.mkv", data, method: 0 },
      { name: "Show.E05.mkv", data, method: 0 },
    ]));
    expect(entries.map((entry) => [entry.season, entry.episode])).toEqual([[1,1],[1,2],[1,3],[1,4],[1,5]]);
  });

  it("fills unused slots in mixed explicitly numbered and unnumbered packs", async () => {
    const data = Buffer.from("payload".repeat(100));
    const entries = await scan("mixed-naming.zip", makeZip([
      { name: "Show extra.mkv", data, method: 0 },
      { name: "Show.S01E03.mkv", data, method: 0 },
      { name: "Show.S01E01.mkv", data, method: 0 },
    ]));
    expect(entries.map((entry) => entry.episode)).toEqual([1, 2, 3]);
    expect(entries.every((entry) => entry.episode > 0)).toBe(true);
  });

  it("inflates only the requested output range inside a DEFLATE episode", async () => {
    const first = Buffer.alloc(4096);
    for (let i = 0; i < first.length; i++) first[i] = i % 251;
    const entries = await scan("deflate-ranges.zip", makeZip([{ name: "Show.S01E01.mkv", data: first, method: 8 }]));
    const entry = entries[0]!;
    const output = await readAll(zipOutputStream(`${baseUrl}/deflate-ranges.zip`, {}, entry, { start: 100, end: 199, length: 100, partial: true }));
    expect(output.equals(first.subarray(100, 200))).toBe(true);
    expect(output).toHaveLength(100);
  });
});
