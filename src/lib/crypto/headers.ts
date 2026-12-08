import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";
import { HeaderDecryptionError, EncryptionKeyError } from "@/lib/errors";

const ALGORITHM = "aes-256-gcm";
const VERSION = "v1";
const IV_BYTES = 12; // 96-bit nonce is the recommended size for GCM.
const KEY_BYTES = 32;

/**
 * Parse HEADERS_ENCRYPTION_KEY.
 *
 * Accepted forms:
 *   - `base64:<value>` (recommended, printed by `npm run gen:key`)
 *   - 64 hex characters
 *   - plain base64 that decodes to exactly 32 bytes
 *
 * The key must be 32 bytes because AES-256 requires a 256-bit key.
 */
export function parseEncryptionKey(raw: string | undefined): Buffer {
  if (!raw || raw.trim() === "") {
    throw new EncryptionKeyError(
      "Request headers cannot be saved because HEADERS_ENCRYPTION_KEY is not set.",
    );
  }

  const value = raw.trim();
  let key: Buffer;

  if (value.startsWith("base64:")) {
    key = Buffer.from(value.slice("base64:".length), "base64");
  } else if (/^[0-9a-fA-F]{64}$/.test(value)) {
    key = Buffer.from(value, "hex");
  } else {
    key = Buffer.from(value, "base64");
  }

  if (key.length !== KEY_BYTES) {
    throw new EncryptionKeyError(
      "HEADERS_ENCRYPTION_KEY must decode to exactly 32 bytes.",
    );
  }

  return key;
}

export function hasValidEncryptionKey(
  raw: string | undefined = process.env.HEADERS_ENCRYPTION_KEY,
): boolean {
  try {
    parseEncryptionKey(raw);
    return true;
  } catch {
    return false;
  }
}

/**
 * Encrypt the user's request headers at rest with AES-256-GCM.
 *
 * The additional authenticated data (AAD) binds the ciphertext to a specific
 * link ID. Copying an encrypted header blob from one link row to another will
 * make decryption fail, which prevents a database-level ciphertext swap.
 *
 * Format: v1.<iv>.<authTag>.<ciphertext>, all base64url.
 */
export function encryptHeaders(
  headers: Record<string, string>,
  aad: string,
  rawKey: string | undefined = process.env.HEADERS_ENCRYPTION_KEY,
): string {
  const key = parseEncryptionKey(rawKey);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  cipher.setAAD(Buffer.from(aad, "utf8"));

  const plaintext = Buffer.from(JSON.stringify(headers), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [
    VERSION,
    iv.toString("base64url"),
    tag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(".");
}

export function decryptHeaders(
  blob: string,
  aad: string,
  rawKey: string | undefined = process.env.HEADERS_ENCRYPTION_KEY,
): Record<string, string> {
  const key = parseEncryptionKey(rawKey);
  const parts = blob.split(".");

  if (parts.length !== 4 || parts[0] !== VERSION) {
    throw new HeaderDecryptionError();
  }

  const [, ivPart, tagPart, ciphertextPart] = parts;

  try {
    const iv = Buffer.from(ivPart, "base64url");
    const tag = Buffer.from(tagPart, "base64url");
    const ciphertext = Buffer.from(ciphertextPart, "base64url");
    const decipher = createDecipheriv(ALGORITHM, key, iv);
    decipher.setAAD(Buffer.from(aad, "utf8"));
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    const parsed: unknown = JSON.parse(plaintext.toString("utf8"));

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new HeaderDecryptionError();
    }

    const result: Record<string, string> = {};
    for (const [name, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value !== "string") throw new HeaderDecryptionError();
      result[name] = value;
    }
    return result;
  } catch (error) {
    if (error instanceof EncryptionKeyError) throw error;
    throw new HeaderDecryptionError();
  }
}

export function headersAad(linkId: string): string {
  return `nuvio-directstream:headers:${linkId}`;
}
