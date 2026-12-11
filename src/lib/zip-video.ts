import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { createInflateRaw } from "node:zlib";
import { safeRequest } from "@/lib/http";
import { shortenReleaseName } from "@/lib/release-name";

const VIDEO_EXTENSIONS = new Set([
  ".mkv",
  ".mp4",
  ".m4v",
  ".webm",
  ".mov",
  ".avi",
  ".wmv",
  ".flv",
  ".ts",
  ".m2ts",
  ".m2t",
  ".mpg",
  ".mpeg",
]);

export interface ZipVideoEntry {
  name: string;
  baseName: string;
  title: string;
  method: number;
  compressedSize: number;
  uncompressedSize: number;
  localOffset: number;
  dataOffset: number;
  season: number;
  episode: number;
}

export class ZipRangeUnsupportedError extends Error {
  constructor(message = "The ZIP source must support HTTP byte ranges.") {
    super(message);
    this.name = "ZipRangeUnsupportedError";
  }
}

export class ZipFormatError extends Error {
  constructor(message = "The source isn’t a supported standard ZIP or single-disk ZIP64 archive.") {
    super(message);
    this.name = "ZipFormatError";
  }
}

function u16(buffer: Buffer, offset: number): number {
  return buffer.readUInt16LE(offset);
}

function u32(buffer: Buffer, offset: number): number {
  return buffer.readUInt32LE(offset);
}

function u64(buffer: Buffer, offset: number): number {
  const value = buffer.readBigUInt64LE(offset);
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new ZipFormatError("ZIP64 value exceeds safe integer range.");
  return Number(value);
}

function zip64CentralExtra(
  extra: Buffer,
  needUncompressedSize: boolean,
  needCompressedSize: boolean,
  needLocalOffset: boolean,
  needDiskStart: boolean,
): { uncompressedSize?: number; compressedSize?: number; localOffset?: number; diskStart?: number } {
  let offset = 0;
  while (offset + 4 <= extra.length) {
    const id = u16(extra, offset);
    const size = u16(extra, offset + 2);
    const dataStart = offset + 4;
    const dataEnd = dataStart + size;
    if (dataEnd > extra.length) break;
    if (id === 0x0001) {
      let cursor = dataStart;
      const result: { uncompressedSize?: number; compressedSize?: number; localOffset?: number; diskStart?: number } = {};
      const read64 = (field: keyof Pick<typeof result, "uncompressedSize" | "compressedSize" | "localOffset">) => {
        if (cursor + 8 > dataEnd) throw new ZipFormatError("Truncated ZIP64 extra field.");
        result[field] = u64(extra, cursor);
        cursor += 8;
      };
      if (needUncompressedSize) read64("uncompressedSize");
      if (needCompressedSize) read64("compressedSize");
      if (needLocalOffset) read64("localOffset");
      if (needDiskStart) {
        if (cursor + 4 > dataEnd) throw new ZipFormatError("Truncated ZIP64 disk-number field.");
        result.diskStart = u32(extra, cursor);
      }
      return result;
    }
    offset = dataEnd;
  }
  throw new ZipFormatError("Missing required ZIP64 per-entry extra field.");
}

function assertContentRange(value: string | undefined, start: number, end: number): void {
  const match = /^bytes\s+(\d+)-(\d+)\/(\d+|\*)\s*$/i.exec(value?.trim() ?? "");
  if (!match || Number(match[1]) !== start || Number(match[2]) !== end) {
    throw new ZipFormatError("ZIP source returned a mismatched Content-Range.");
  }
}

function inferEpisode(name: string): { season: number; episode: number } {
  const base = name.replace(/\\/g, "/").split("/").pop() ?? name;
  const match = /\bS(\d{1,3})[ ._-]*E(\d{1,3})\b/i.exec(base);
  if (match) return { season: Number(match[1]), episode: Number(match[2]) };

  const alternate = /\b(\d{1,3})x(\d{1,3})\b/i.exec(base);
  if (alternate) return { season: Number(alternate[1]), episode: Number(alternate[2]) };

  const seasonMatch = /\bSeason[ ._-]*(\d{1,3})\b/i.exec(base);
  const season = seasonMatch ? Number(seasonMatch[1]) : 1;
  const episodeMatch = /\b(?:episode|ep|e)[ ._-]*(\d{1,3})\b/i.exec(base);
  if (episodeMatch) return { season, episode: Number(episodeMatch[1]) };

  return { season, episode: 0 };
}

function innerTitle(name: string, episode: number): string {
  const base = (name.replace(/\\/g, "/").split("/").pop() ?? name).replace(/\.[a-z0-9]{2,5}$/i, "");
  const beforeEpisode = /^(.*?)\s*(?:S\d+[ ._-]*E\d+|\d+x\d+|Season[ ._-]*\d+.*?Episode[ ._-]*\d+|Episode[ ._-]*\d+|Ep[ ._-]*\d+|E[ ._-]*\d+)/i.exec(base);
  const release = (beforeEpisode?.[1] ?? base).replace(/^\[[^\]]+\]\s*/, "").trim();
  const title = shortenReleaseName(release).replace(/^\[[^\]]+\]\s*/, "").trim();
  return title || `Episode ${episode || 1}`;
}

async function readRange(
  url: string,
  headers: Record<string, string>,
  start: number,
  end: number,
): Promise<Buffer> {
  const expected = Math.max(0, end - start + 1);
  if (expected === 0) return Buffer.alloc(0);

  const response = await safeRequest(url, {
    method: "GET",
    headers: { ...headers, range: `bytes=${start}-${end}` },
    connectTimeoutMs: 8_000,
    headersTimeoutMs: 15_000,
    bodyTimeoutMs: 30_000,
    totalTimeoutMs: 60_000,
  });

  try {
    if (response.status === 200) throw new ZipRangeUnsupportedError();
    if (response.status !== 206) throw new ZipFormatError(`ZIP source returned HTTP ${response.status}.`);
    assertContentRange(response.headers["content-range"], start, end);

    const chunks: Buffer[] = [];
    let received = 0;
    for await (const chunk of response.body) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      const take = Math.min(buffer.length, expected - received);
      if (take > 0) {
        chunks.push(buffer.subarray(0, take));
        received += take;
      }
      if (received >= expected) break;
    }
    if (received !== expected) throw new ZipFormatError("ZIP source returned a truncated byte range.");
    return Buffer.concat(chunks, received);
  } finally {
    response.close();
  }
}

async function totalRemoteSize(url: string, headers: Record<string, string>): Promise<number> {
  const response = await safeRequest(url, {
    method: "GET",
    headers: { ...headers, range: "bytes=0-0" },
    connectTimeoutMs: 8_000,
    headersTimeoutMs: 15_000,
    bodyTimeoutMs: 15_000,
    totalTimeoutMs: 30_000,
  });
  try {
    if (response.status === 200) throw new ZipRangeUnsupportedError();
    if (response.status !== 206) throw new ZipFormatError(`ZIP source returned HTTP ${response.status}.`);
    const contentRange = response.headers["content-range"] ?? "";
    const match = /bytes\s+(\d+)-(\d+)\/(\d+|\*)/i.exec(contentRange);
    if (!match || match[1] !== "0" || match[2] !== "0") throw new ZipFormatError("Mismatched Content-Range.");
    const total = match[3] && match[3] !== "*" ? Number(match[3]) : Number.NaN;
    // Consume nothing; close the one-byte response.
    response.body.destroy();
    if (!Number.isSafeInteger(total) || total < 22) throw new ZipFormatError("Could not determine ZIP length.");
    return total;
  } finally {
    response.close();
  }
}

function parseCentralDirectory(central: Buffer): Array<Omit<ZipVideoEntry, "dataOffset">> {
  const entries: Array<Omit<ZipVideoEntry, "dataOffset">> = [];
  let offset = 0;

  while (offset + 46 <= central.length) {
    if (u32(central, offset) !== 0x02014b50) break;
    const flags = u16(central, offset + 8);
    const method = u16(central, offset + 10);
    const compressedRaw = u32(central, offset + 20);
    const uncompressedRaw = u32(central, offset + 24);
    const nameLength = u16(central, offset + 28);
    const extraLength = u16(central, offset + 30);
    const commentLength = u16(central, offset + 32);
    const diskStartRaw = u16(central, offset + 34);
    const localOffsetRaw = u32(central, offset + 42);
    const nameStart = offset + 46;
    const name = central.subarray(nameStart, nameStart + nameLength).toString("utf8").replace(/\0/g, "");
    const extraStart = nameStart + nameLength;
    const extra = central.subarray(extraStart, extraStart + extraLength);
    offset = extraStart + extraLength + commentLength;

    const dot = name.lastIndexOf(".");
    const extension = dot >= 0 ? name.slice(dot).toLowerCase() : "";
    const inferred = inferEpisode(name);
    const videoCandidate =
      !name.endsWith("/") &&
      VIDEO_EXTENSIONS.has(extension) &&
      (flags & 1) === 0 &&
      (method === 0 || method === 8);
    if (!videoCandidate) continue;

    const needUncompressedSize = uncompressedRaw === 0xffffffff;
    const needCompressedSize = compressedRaw === 0xffffffff;
    const needLocalOffset = localOffsetRaw === 0xffffffff;
    const needDiskStart = diskStartRaw === 0xffffffff;
    const zip64 = needUncompressedSize || needCompressedSize || needLocalOffset || needDiskStart
      ? zip64CentralExtra(extra, needUncompressedSize, needCompressedSize, needLocalOffset, needDiskStart)
      : {};
    const uncompressedSize = needUncompressedSize ? zip64.uncompressedSize : uncompressedRaw;
    const compressedSize = needCompressedSize ? zip64.compressedSize : compressedRaw;
    const localOffset = needLocalOffset ? zip64.localOffset : localOffsetRaw;
    const diskStart = needDiskStart ? zip64.diskStart : diskStartRaw;

    if (
      compressedSize !== undefined &&
      uncompressedSize !== undefined &&
      localOffset !== undefined &&
      diskStart === 0 &&
      compressedSize > 0 &&
      uncompressedSize > 0
    ) {
      const episode = inferred.episode;
      entries.push({
        name,
        baseName: name.replace(/\\/g, "/").split("/").pop() ?? name,
        title: innerTitle(name, episode),
        method,
        compressedSize,
        uncompressedSize,
        localOffset,
        season: inferred.season || 1,
        episode,
      });
    }
  }

  return entries;
}

const ZIP_DIRECTORY_CACHE_TTL_MS = 30_000;
const zipDirectoryCache = new Map<string, { expiresAt: number; entries: ZipVideoEntry[] }>();

function zipDirectoryCacheKey(url: string, headers: Record<string, string>): string {
  const normalizedHeaders = Object.entries(headers)
    .map(([name, value]) => [name.toLowerCase(), value] as const)
    .sort(([a], [b]) => a.localeCompare(b));
  return createHash("sha256")
    .update(url)
    .update("\0")
    .update(JSON.stringify(normalizedHeaders))
    .digest("hex");
}

function cloneZipEntries(entries: ZipVideoEntry[]): ZipVideoEntry[] {
  return entries.map((entry) => ({ ...entry }));
}

export async function scanZipVideoEntries(
  url: string,
  headers: Record<string, string> = {},
): Promise<ZipVideoEntry[]> {
  const key = zipDirectoryCacheKey(url, headers);
  const cached = zipDirectoryCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cloneZipEntries(cached.entries);
  if (cached) zipDirectoryCache.delete(key);

  try {
    const entries = await scanZipVideoEntriesFresh(url, headers);
    if (zipDirectoryCache.size >= 100) {
      const now = Date.now();
      for (const [cacheKey, value] of zipDirectoryCache) {
        if (value.expiresAt <= now) zipDirectoryCache.delete(cacheKey);
      }
      if (zipDirectoryCache.size >= 100) zipDirectoryCache.delete(zipDirectoryCache.keys().next().value ?? "");
    }
    zipDirectoryCache.set(key, { expiresAt: Date.now() + ZIP_DIRECTORY_CACHE_TTL_MS, entries: cloneZipEntries(entries) });
    return cloneZipEntries(entries);
  } catch (error) {
    zipDirectoryCache.delete(key);
    throw error;
  }
}

async function scanZipVideoEntriesFresh(
  url: string,
  headers: Record<string, string>,
): Promise<ZipVideoEntry[]> {
  const totalLength = await totalRemoteSize(url, headers);
  const tailLength = Math.min(totalLength, 65_557);
  const tailStart = totalLength - tailLength;
  const tail = await readRange(url, headers, tailStart, totalLength - 1);

  let eocdOffset = -1;
  for (let i = tail.length - 22; i >= 0; i -= 1) {
    if (u32(tail, i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new ZipFormatError("No standard ZIP end-of-central-directory record was found.");

  if (u16(tail, eocdOffset + 4) !== 0 || u16(tail, eocdOffset + 6) !== 0) {
    throw new ZipFormatError("Multi-disk ZIP archives aren’t supported.");
  }

  let totalEntries = u16(tail, eocdOffset + 10);
  let centralDirectorySize = u32(tail, eocdOffset + 12);
  let centralDirectoryOffset = u32(tail, eocdOffset + 16);
  const needsZip64 =
    totalEntries === 0xffff ||
    centralDirectorySize === 0xffffffff ||
    centralDirectoryOffset === 0xffffffff;

  if (needsZip64) {
    const eocdAbsoluteOffset = tailStart + eocdOffset;
    let locator: Buffer;
    if (eocdOffset >= 20) {
      locator = tail.subarray(eocdOffset - 20, eocdOffset);
    } else {
      locator = await readRange(url, headers, eocdAbsoluteOffset - 20, eocdAbsoluteOffset - 1);
    }
    if (u32(locator, 0) !== 0x07064b50) throw new ZipFormatError("ZIP64 locator is missing.");
    if (u32(locator, 4) !== 0 || u32(locator, 16) !== 1) throw new ZipFormatError("Multi-disk ZIP64 isn’t supported.");

    const zip64EocdOffset = u64(locator, 8);
    const zip64TailOffset = zip64EocdOffset - tailStart;
    const zip64Eocd = zip64TailOffset >= 0 && zip64TailOffset + 56 <= tail.length
      ? tail.subarray(zip64TailOffset, zip64TailOffset + 56)
      : await readRange(url, headers, zip64EocdOffset, zip64EocdOffset + 55);
    if (u32(zip64Eocd, 0) !== 0x06064b50) throw new ZipFormatError("ZIP64 end-of-central-directory record is invalid.");
    if (u64(zip64Eocd, 4) < 44) throw new ZipFormatError("ZIP64 end-of-central-directory record is truncated.");
    if (u32(zip64Eocd, 16) !== 0 || u32(zip64Eocd, 20) !== 0) {
      throw new ZipFormatError("Multi-disk ZIP64 isn’t supported.");
    }

    totalEntries = u64(zip64Eocd, 32);
    centralDirectorySize = u64(zip64Eocd, 40);
    centralDirectoryOffset = u64(zip64Eocd, 48);
  }

  if (centralDirectoryOffset + centralDirectorySize > totalLength) throw new ZipFormatError("ZIP directory is truncated.");
  if (centralDirectorySize === 0) throw new ZipFormatError("ZIP directory is empty.");

  const central = await readRange(url, headers, centralDirectoryOffset, centralDirectoryOffset + centralDirectorySize - 1);
  const partial = parseCentralDirectory(central);
  const result: ZipVideoEntry[] = await Promise.all(
    partial.map(async (entry) => {
      const localHeader = await readRange(url, headers, entry.localOffset, entry.localOffset + 29);
      if (u32(localHeader, 0) !== 0x04034b50) throw new ZipFormatError("ZIP local file header is invalid.");
      const nameLength = u16(localHeader, 26);
      const extraLength = u16(localHeader, 28);
      return { ...entry, dataOffset: entry.localOffset + 30 + nameLength + extraLength };
    }),
  );

  const inferred = result.some((entry) => entry.episode > 0);
  if (inferred) {
    result.sort((a, b) => a.season - b.season || a.episode - b.episode || a.name.localeCompare(b.name, undefined, { numeric: true }));

    const reserved = new Set(
      result.filter((entry) => entry.episode > 0).map((entry) => `${entry.season}:${entry.episode}`),
    );
    for (const entry of result.filter((item) => item.episode === 0)) {
      let next = 1;
      while (reserved.has(`${entry.season}:${next}`)) next += 1;
      entry.episode = next;
      reserved.add(`${entry.season}:${next}`);
    }
    result.sort((a, b) => a.season - b.season || a.episode - b.episode || a.name.localeCompare(b.name, undefined, { numeric: true }));
  } else {
    result.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    result.forEach((entry, index) => { entry.episode = index + 1; });
  }

  if (result.length === 0) {
    throw new ZipFormatError(
      "No supported individual video episodes were found. Supported entries are uncompressed (stored) or DEFLATE video files; encrypted entries, other compression, multi-disk/truncated ZIP, and separate audio/video aren’t supported.",
    );
  }

  // Normalize duplicate/missing episode numbers without dropping real episodes.
  const seen = new Set<string>();

  for (const entry of result) {
    let key = `${entry.season}:${entry.episode}`;
    if (seen.has(key)) {
      let next = 1;
      while (seen.has(`${entry.season}:${next}`)) next += 1;
      entry.episode = next;
      key = `${entry.season}:${next}`;
    }
    seen.add(key);
  }

  return result;
}

export function zipEpisodeMimeType(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith(".mp4") || lower.endsWith(".m4v")) return "video/mp4";
  if (lower.endsWith(".webm")) return "video/webm";
  if (lower.endsWith(".mov")) return "video/quicktime";
  if (lower.endsWith(".avi")) return "video/x-msvideo";
  if (lower.endsWith(".mpg") || lower.endsWith(".mpeg")) return "video/mpeg";
  if (lower.endsWith(".ts") || lower.endsWith(".m2ts") || lower.endsWith(".m2t")) return "video/mp2t";
  if (lower.endsWith(".flv")) return "video/x-flv";
  if (lower.endsWith(".wmv")) return "video/x-ms-wmv";
  return "video/x-matroska";
}

async function* inflatedOutputRange(
  url: string,
  headers: Record<string, string>,
  entry: ZipVideoEntry,
  outputStart: number,
  outputLength: number,
): AsyncGenerator<Buffer> {
  const compressedEnd = entry.dataOffset + entry.compressedSize - 1;
  const response = await safeRequest(url, {
    method: "GET",
    headers: { ...headers, range: `bytes=${entry.dataOffset}-${compressedEnd}` },
    connectTimeoutMs: 8_000,
    headersTimeoutMs: 15_000,
    bodyTimeoutMs: 30_000,
    totalTimeoutMs: 300_000,
  });

  if (response.status !== 206) {
    response.close();
    if (response.status === 200) throw new ZipRangeUnsupportedError();
    throw new ZipFormatError(`ZIP episode returned HTTP ${response.status}.`);
  }
  assertContentRange(response.headers["content-range"], entry.dataOffset, compressedEnd);

  const inflated = response.body.pipe(createInflateRaw());
  let outputPosition = 0;
  let emitted = 0;
  const outputEndExclusive = outputStart + outputLength;

  const onError = () => inflated.destroy();
  response.body.on("error", onError);

  try {
    for await (const chunk of inflated) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      const chunkStart = outputPosition;
      const chunkEnd = outputPosition + buffer.length;
      outputPosition = chunkEnd;

      if (chunkEnd <= outputStart) continue;
      if (chunkStart >= outputEndExclusive) break;

      const sliceStart = Math.max(0, outputStart - chunkStart);
      const available = Math.min(buffer.length - sliceStart, outputEndExclusive - Math.max(outputStart, chunkStart));
      const sliceEnd = Math.min(buffer.length, sliceStart + Math.max(0, available));
      const output = buffer.subarray(sliceStart, sliceEnd);
      if (output.length) {
        emitted += output.length;
        yield output;
      }
      if (emitted >= outputLength) break;
    }
    if (emitted !== outputLength) {
      throw new ZipFormatError("The compressed episode ended before the requested output range.");
    }
  } finally {
    response.body.destroy();
    inflated.destroy();
    response.close();
  }
}

async function* storedOutputRange(
  url: string,
  headers: Record<string, string>,
  entry: ZipVideoEntry,
  outputStart: number,
  outputLength: number,
): AsyncGenerator<Buffer> {
  const outputEnd = outputStart + outputLength - 1;
  const response = await safeRequest(url, {
    method: "GET",
    headers: { ...headers, range: `bytes=${entry.dataOffset + outputStart}-${entry.dataOffset + outputEnd}` },
    connectTimeoutMs: 8_000,
    headersTimeoutMs: 15_000,
    bodyTimeoutMs: 30_000,
    totalTimeoutMs: 300_000,
  });

  if (response.status !== 206) {
    response.close();
    if (response.status === 200) throw new ZipRangeUnsupportedError();
    throw new ZipFormatError(`ZIP episode returned HTTP ${response.status}.`);
  }
  const requestedStart = entry.dataOffset + outputStart;
  assertContentRange(response.headers["content-range"], requestedStart, requestedStart + outputLength - 1);

  let emitted = 0;
  try {
    for await (const chunk of response.body) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      const take = Math.min(buffer.length, outputLength - emitted);
      if (take > 0) {
        emitted += take;
        yield buffer.subarray(0, take);
      }
      if (emitted >= outputLength) break;
    }
    if (emitted !== outputLength) throw new ZipFormatError("The stored episode ended before the requested output range.");
  } finally {
    response.close();
  }
}

export interface ZipRangeRequest {
  header: string | null;
  size: number;
}

export interface ParsedRange {
  start: number;
  end: number;
  length: number;
  partial: boolean;
}

export function parseZipOutputRange(header: string | null, size: number): ParsedRange | null | "invalid" {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (!match) return "invalid";
  if (match[1] === "" && match[2] === "") return "invalid";

  let start: number;
  let end: number;
  if (match[1] === "") {
    const suffixLength = Number(match[2]);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) return "invalid";
    start = Math.max(0, size - suffixLength);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === "" ? size - 1 : Number(match[2]);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)) return "invalid";
    end = Math.min(end, size - 1);
  }

  if (start < 0 || start >= size || end < start) return "invalid";
  return { start, end, length: end - start + 1, partial: true };
}

export function zipOutputStream(
  url: string,
  headers: Record<string, string>,
  entry: ZipVideoEntry,
  range: ParsedRange,
): Readable {
  if (entry.method === 0) return Readable.from(storedOutputRange(url, headers, entry, range.start, range.length));
  return Readable.from(inflatedOutputRange(url, headers, entry, range.start, range.length));
}
