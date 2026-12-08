import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * 32 random bytes, base64url encoded, is 43 characters with no padding.
 * The raw token is only ever shown once. Only its SHA-256 hash is stored.
 */
export const TOKEN_BYTE_LENGTH = 32;
export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function generateToken(): string {
  return randomBytes(TOKEN_BYTE_LENGTH).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function isValidTokenFormat(token: string): boolean {
  return TOKEN_PATTERN.test(token);
}

/**
 * Constant-time comparison for two hex digests.
 *
 * Why this matters: a normal string comparison can return early on the first
 * differing byte. Over enough requests that timing difference can leak
 * information about the stored value. `timingSafeEqual` compares the whole
 * buffer in constant time. It requires equal lengths, so we check the length
 * first (the length of a SHA-256 hex digest is not secret).
 */
export function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const left = Buffer.from(a, "hex");
  const right = Buffer.from(b, "hex");
  if (left.length !== right.length || left.length === 0) return false;
  return timingSafeEqual(left, right);
}
