import { lookup as nodeLookup } from "node:dns";
import { lookup as resolveLookup } from "node:dns/promises";
import { isIP, type LookupFunction } from "node:net";
import { BlockedUrlError } from "@/lib/errors";
import { parseMediaUrl } from "@/lib/url";

export interface ResolvedAddress {
  address: string;
  family: 4 | 6;
}

export interface ValidatedTarget {
  url: URL;
  hostname: string;
  port: number;
  address: string;
  family: 4 | 6;
  testAllowlisted: boolean;
}

export type Resolver = (hostname: string) => Promise<ResolvedAddress[]>;

/**
 * TEST-ONLY HOOK.
 *
 * Integration tests need to talk to a local HTTP server. This hook is only
 * active when NODE_ENV is exactly "test", which Next.js sets to "production"
 * for a production build/runtime. There is no environment variable that can
 * turn it on in production, even if an attacker controls the environment.
 *
 * It allow-lists one exact origin (scheme + host + port), not all loopback.
 * A redirect from the allowed test server to another private address is still
 * blocked.
 */
function isTestAllowlisted(url: URL): boolean {
  if (process.env.NODE_ENV !== "test") return false;
  const allow = (process.env.SSRF_TEST_ALLOW_ORIGINS ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  return allow.includes(url.origin);
}

const BLOCKED_IPV4_RANGES: Array<[string, number]> = [
  ["0.0.0.0", 8], // "this network"
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // CGNAT
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local, includes cloud metadata
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // IETF protocol assignments
  ["192.0.2.0", 24], // TEST-NET-1
  ["192.88.99.0", 24], // 6to4 relay anycast
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // TEST-NET-2
  ["203.0.113.0", 24], // TEST-NET-3
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved
  ["255.255.255.255", 32], // broadcast
];

function parseIPv4(address: string): number[] | null {
  const parts = address.split(".");
  if (parts.length !== 4) return null;
  const octets: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    if (part.length > 1 && part.startsWith("0")) return null;
    const value = Number(part);
    if (!Number.isInteger(value) || value < 0 || value > 255) return null;
    octets.push(value);
  }
  return octets;
}

function ipv4ToInt(octets: number[]): number {
  return (
    ((octets[0] << 24) >>> 0) +
    (octets[1] << 16) +
    (octets[2] << 8) +
    octets[3]
  ) >>> 0;
}

function ipv4InRange(octets: number[], network: string, bits: number): boolean {
  const base = parseIPv4(network);
  if (!base) return false;
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return (ipv4ToInt(octets) & mask) === (ipv4ToInt(base) & mask);
}

/**
 * Parse an IPv6 string into 8 hextets. Handles `::` compression and embedded
 * dotted-quad IPv4 (for example ::ffff:127.0.0.1).
 */
function parseIPv6(input: string): number[] | null {
  let value = input;
  const zone = value.indexOf("%");
  if (zone !== -1) value = value.slice(0, zone);
  value = value.toLowerCase();
  if (value === "") return null;

  const halves = value.split("::");
  if (halves.length > 2) return null;

  const expand = (part: string): number[] | null => {
    if (part === "") return [];
    const pieces = part.split(":");
    const out: number[] = [];

    for (let i = 0; i < pieces.length; i += 1) {
      const piece = pieces[i];
      if (piece === "") return null;

      if (piece.includes(".")) {
        if (i !== pieces.length - 1) return null;
        const v4 = parseIPv4(piece);
        if (!v4) return null;
        out.push((v4[0] << 8) | v4[1], (v4[2] << 8) | v4[3]);
        continue;
      }

      if (!/^[0-9a-f]{1,4}$/.test(piece)) return null;
      out.push(parseInt(piece, 16));
    }
    return out;
  };

  const head = expand(halves[0]);
  const tail = halves.length === 2 ? expand(halves[1]) : [];
  if (!head || !tail) return null;

  if (halves.length === 2) {
    if (head.length + tail.length > 7) return null;
    return [...head, ...new Array(8 - head.length - tail.length).fill(0), ...tail];
  }

  return head.length === 8 ? head : null;
}

/**
 * Returns a human-readable reason when an IP is not safe to connect to.
 * `null` means the address is public.
 */
export function blockedIpReason(address: string): string | null {
  const version = isIP(address);
  if (version === 4) {
    const octets = parseIPv4(address);
    if (!octets) return "Malformed IPv4 address";
    for (const [network, bits] of BLOCKED_IPV4_RANGES) {
      if (ipv4InRange(octets, network, bits)) {
        return `IPv4 address is in a blocked range (${network}/${bits})`;
      }
    }
    return null;
  }

  if (version === 6) {
    const groups = parseIPv6(address);
    if (!groups) return "Malformed IPv6 address";

    const allZero = groups.every((group) => group === 0);

    if (allZero) return "IPv6 unspecified address";
    if (groups.slice(0, 7).every((group) => group === 0) && groups[7] === 1) {
      return "IPv6 loopback address";
    }
    if ((groups[0] & 0xffc0) === 0xfe80) return "IPv6 link-local address";
    if ((groups[0] & 0xffc0) === 0xfec0) return "IPv6 site-local address";
    if ((groups[0] & 0xfe00) === 0xfc00) return "IPv6 unique-local address";
    if ((groups[0] & 0xff00) === 0xff00) return "IPv6 multicast address";

    // ::ffff:0:0/96 — IPv4-mapped. Blocked even when the embedded IPv4 is public.
    if (groups.slice(0, 5).every((group) => group === 0) && groups[5] === 0xffff) {
      return "IPv6 IPv4-mapped address";
    }

    // IPv4-compatible (deprecated) ::a.b.c.d
    if (groups.slice(0, 6).every((group) => group === 0) && !allZero) {
      return "IPv6 IPv4-compatible address";
    }

    // NAT64 64:ff9b::/96 and the local-use 64:ff9b:1::/48 block.
    if (groups[0] === 0x0064 && groups[1] === 0xff9b) {
      return "IPv6 NAT64 address";
    }

    // 6to4 2002::/16
    if (groups[0] === 0x2002) return "IPv6 6to4 address";

    // Teredo 2001::/32
    if (groups[0] === 0x2001 && groups[1] === 0x0000) return "IPv6 Teredo address";

    // Documentation 2001:db8::/32
    if (groups[0] === 0x2001 && groups[1] === 0x0db8) {
      return "IPv6 documentation range";
    }

    // ORCHID 2001:10::/28 and 2001:20::/28
    if (groups[0] === 0x2001 && [0x0010, 0x0020].includes(groups[1] & 0xfff0)) {
      return "IPv6 ORCHID range";
    }

    // Discard-only 100::/64
    if (groups[0] === 0x0100 && groups[1] === 0 && groups[2] === 0 && groups[3] === 0) {
      return "IPv6 discard-only range";
    }

    return null;
  }

  return "Not an IP address";
}

async function defaultResolver(hostname: string): Promise<ResolvedAddress[]> {
  const rows = await resolveLookup(hostname, { all: true, verbatim: true });
  return rows.map((row) => ({
    address: row.address,
    family: row.family === 6 ? 6 : 4,
  }));
}

/**
 * Resolve and validate a URL.
 *
 * Every address returned by DNS must be public. We reject the whole host if any
 * answer is blocked, which prevents a "mixed public/private" DNS answer from
 * being used for rebinding. The caller then pins a connection to the returned
 * address so a second DNS lookup cannot change the answer.
 */
export async function resolveAndValidate(
  input: string | URL,
  resolver: Resolver = defaultResolver,
): Promise<ValidatedTarget> {
  const url = input instanceof URL ? new URL(input.toString()) : parseMediaUrl(input);
  // WHATWG URL keeps IPv6 brackets in .hostname. Strip them for IP validation
  // and for the socket-layer lookup callback.
  const hostname =
    url.hostname.startsWith("[") && url.hostname.endsWith("]")
      ? url.hostname.slice(1, -1)
      : url.hostname;
  const port = Number(url.port || (url.protocol === "https:" ? 443 : 80));
  const allowlisted = isTestAllowlisted(url);

  const literalVersion = isIP(hostname);

  if (literalVersion !== 0) {
    const family = literalVersion as 4 | 6;
    if (!allowlisted) {
      const reason = blockedIpReason(hostname);
      if (reason) throw new BlockedUrlError(reason);
    }
    return {
      url,
      hostname,
      port,
      address: hostname,
      family,
      testAllowlisted: allowlisted,
    };
  }

  let addresses: ResolvedAddress[];
  try {
    addresses = await resolver(hostname);
  } catch {
    throw new BlockedUrlError("The host could not be resolved.");
  }

  if (!addresses.length) {
    throw new BlockedUrlError("The host did not resolve to any address.");
  }

  if (!allowlisted) {
    for (const entry of addresses) {
      const reason = blockedIpReason(entry.address);
      if (reason) throw new BlockedUrlError(reason);
    }
  }

  const chosen = addresses[0];
  const family = chosen.family === 6 ? 6 : 4;

  return {
    url,
    hostname,
    port,
    address: chosen.address,
    family,
    testAllowlisted: allowlisted,
  };
}

/**
 * Build the `connect.lookup` callback for an undici Agent.
 *
 * This is the DNS-rebinding defense: the guard already resolved the hostname
 * and validated every answer. This callback returns only that validated address,
 * so the socket layer never performs a fresh attacker-controlled DNS lookup.
 */
export function createPinnedLookup(
  target: ValidatedTarget,
  fallback: LookupFunction = nodeLookup as LookupFunction,
): LookupFunction {
  return (hostname, options, callback) => {
    const normalized = hostname
      .replace(/^\[|\]$/g, "")
      .replace(/\.$/, "")
      .toLowerCase();
    const expected = target.hostname
      .replace(/^\[|\]$/g, "")
      .replace(/\.$/, "")
      .toLowerCase();
    if (normalized !== expected) {
      // A per-request Agent should only ever see its own hostname. Falling back
      // to the system resolver is safer than guessing an address.
      fallback(hostname, options, callback);
      return;
    }

    if (options.all) {
      callback(null, [{ address: target.address, family: target.family }], target.family);
      return;
    }

    callback(null, target.address, target.family);
  };
}
