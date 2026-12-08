import { describe, expect, it } from "vitest";
import {
  TOKEN_PATTERN,
  generateToken,
  hashToken,
  isValidTokenFormat,
  safeEqualHex,
} from "@/lib/token";

describe("library tokens", () => {
  it("generates 32 random bytes as a 43-character base64url token", () => {
    const token = generateToken();
    expect(token).toHaveLength(43);
    expect(token).toMatch(TOKEN_PATTERN);
    expect(isValidTokenFormat(token)).toBe(true);
    expect(generateToken()).not.toBe(token);
  });

  it("stores only a deterministic SHA-256 hash", () => {
    const token = "A".repeat(43);
    expect(hashToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(token)).toBe(hashToken(token));
    expect(hashToken(token)).not.toBe(hashToken("B".repeat(43)));
  });

  it("compares digests in constant time and rejects mismatches", () => {
    const a = hashToken("token-a");
    const b = hashToken("token-a");
    const c = hashToken("token-b");
    expect(safeEqualHex(a, b)).toBe(true);
    expect(safeEqualHex(a, c)).toBe(false);
    expect(safeEqualHex(a, a.slice(0, -2))).toBe(false);
  });

  it("rejects tokens with padding or the wrong alphabet", () => {
    expect(isValidTokenFormat("a".repeat(42) + "=")).toBe(false);
    expect(isValidTokenFormat("a".repeat(43) + "!")).toBe(false);
    expect(isValidTokenFormat("short")).toBe(false);
  });
});
