import { describe, expect, it } from "vitest";
import {
  blockedIpReason,
  createPinnedLookup,
  resolveAndValidate,
} from "@/lib/ssrf";
import { BlockedUrlError } from "@/lib/errors";

const BLOCKED_URLS = [
  "http://127.0.0.1/",
  "http://127.1/",
  "http://10.0.0.1/",
  "http://172.16.0.1/",
  "http://192.168.1.1/",
  "http://169.254.169.254/latest/meta-data",
  "http://100.64.0.1/",
  "http://192.0.2.10/",
  "http://198.51.100.7/",
  "http://203.0.113.9/",
  "http://224.0.0.1/",
  "http://255.255.255.255/",
  "http://0.0.0.0/",
  "http://[::1]/",
  "http://[::]/",
  "http://[fe80::1]/",
  "http://[fc00::1]/",
  "http://[ff02::1]/",
  "http://[::ffff:127.0.0.1]/",
  "http://[::ffff:8.8.8.8]/",
  "http://[64:ff9b::7f00:1]/",
  "http://[2002:7f00:1::]/",
  "http://[2001:db8::1]/",
  "http://2130706433/",
  "http://0x7f000001/",
  "http://0177.0.0.1/",
  "http://localhost/",
  "http://foo.localhost/",
  "http://printer.internal/",
  "http://user:pass@example.com/",
];

describe("SSRF address validation", () => {
  it.each(BLOCKED_URLS)("blocks %s", async (url) => {
    await expect(resolveAndValidate(url)).rejects.toBeInstanceOf(BlockedUrlError);
  });

  it("allows public IPv4 and IPv6 literals", async () => {
    await expect(resolveAndValidate("http://8.8.8.8/")).resolves.toMatchObject({
      address: "8.8.8.8",
      family: 4,
    });
    await expect(
      resolveAndValidate("http://[2606:4700:4700::1111]/"),
    ).resolves.toMatchObject({ family: 6 });
  });

  it("classifies individual addresses", () => {
    expect(blockedIpReason("8.8.8.8")).toBeNull();
    expect(blockedIpReason("1.1.1.1")).toBeNull();
    expect(blockedIpReason("169.254.169.254")).toMatch(/blocked/);
    expect(blockedIpReason("::1")).toMatch(/loopback/);
    expect(blockedIpReason("fe80::1")).toMatch(/link-local/);
    expect(blockedIpReason("fd00::1")).toMatch(/unique-local/);
    expect(blockedIpReason("::ffff:127.0.0.1")).toMatch(/mapped/);
    expect(blockedIpReason("64:ff9b::808:808")).toMatch(/NAT64/);
    expect(blockedIpReason("2002:0808:0808::")).toMatch(/6to4/);
  });

  it("rejects a hostname if any DNS answer is private", async () => {
    await expect(
      resolveAndValidate("https://mixed.example/", async () => [
        { address: "93.184.216.34", family: 4 },
        { address: "127.0.0.1", family: 4 },
      ]),
    ).rejects.toBeInstanceOf(BlockedUrlError);
  });

  it("pins the validated IP so a second DNS answer cannot win (rebinding)", async () => {
    let lookups = 0;
    const target = await resolveAndValidate("https://rebind.example/", async () => {
      lookups += 1;
      return [{ address: "93.184.216.34", family: 4 }];
    });

    const pinned = createPinnedLookup(target, () => {
      throw new Error("fallback resolver must not be called");
    });

    const answer = await new Promise<{ address: string | unknown; family?: number }>(
      (resolve, reject) => {
        pinned("rebind.example", { all: false }, (error, address, family) => {
          if (error) reject(error);
          else resolve({ address, family });
        });
      },
    );

    expect(lookups).toBe(1);
    expect(answer.address).toBe("93.184.216.34");
    expect(answer.family).toBe(4);
  });

  it("only allows the exact test origin, and only in the test environment", async () => {
    process.env.SSRF_TEST_ALLOW_ORIGINS = "http://127.0.0.1:43210";
    await expect(resolveAndValidate("http://127.0.0.1:43210/video")).resolves.toMatchObject({
      testAllowlisted: true,
    });
    await expect(resolveAndValidate("http://127.0.0.1:43211/video")).rejects.toBeInstanceOf(
      BlockedUrlError,
    );
  });
});
