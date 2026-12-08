import { describe, expect, it } from "vitest";
import {
  decryptHeaders,
  encryptHeaders,
  hasValidEncryptionKey,
  headersAad,
  parseEncryptionKey,
} from "@/lib/crypto/headers";
import { HeaderDecryptionError } from "@/lib/errors";

const KEY = `base64:${Buffer.alloc(32, 3).toString("base64")}`;

describe("AES-256-GCM request header storage", () => {
  it("round-trips headers", () => {
    const headers = {
      authorization: "Bearer very-secret",
      "x-api-key": "abc123",
      "user-agent": "Example/1.0",
    };
    const blob = encryptHeaders(headers, headersAad("link-1"), KEY);
    expect(blob.startsWith("v1.")).toBe(true);
    expect(blob).not.toContain("very-secret");
    expect(decryptHeaders(blob, headersAad("link-1"), KEY)).toEqual(headers);
  });

  it("fails if the ciphertext is tampered with", () => {
    const blob = encryptHeaders({ authorization: "secret" }, headersAad("link-1"), KEY);
    const parts = blob.split(".");
    // Flip the first ciphertext character. Replacing trailing base64 characters
    // can decode to the same bytes because of unused padding bits.
    const first = parts[3][0] === "A" ? "B" : "A";
    const tampered = `${parts[0]}.${parts[1]}.${parts[2]}.${first}${parts[3].slice(1)}`;
    expect(() => decryptHeaders(tampered, headersAad("link-1"), KEY)).toThrow(
      HeaderDecryptionError,
    );
  });

  it("fails with a different AAD (ciphertext swap between links)", () => {
    const blob = encryptHeaders({ authorization: "secret" }, headersAad("link-1"), KEY);
    expect(() => decryptHeaders(blob, headersAad("link-2"), KEY)).toThrow(
      HeaderDecryptionError,
    );
  });

  it("fails with the wrong key", () => {
    const blob = encryptHeaders({ authorization: "secret" }, headersAad("link-1"), KEY);
    const otherKey = `base64:${Buffer.alloc(32, 4).toString("base64")}`;
    expect(() => decryptHeaders(blob, headersAad("link-1"), otherKey)).toThrow(
      HeaderDecryptionError,
    );
  });

  it("validates key length and formats", () => {
    expect(parseEncryptionKey(KEY)).toHaveLength(32);
    expect(parseEncryptionKey(Buffer.alloc(32, 9).toString("hex"))).toHaveLength(32);
    expect(hasValidEncryptionKey(KEY)).toBe(true);
    expect(hasValidEncryptionKey("not-a-key")).toBe(false);
    expect(hasValidEncryptionKey("")).toBe(false);
  });
});
