import { afterEach } from "vitest";

// Deterministic 32-byte key for encryption tests.
process.env.HEADERS_ENCRYPTION_KEY = `base64:${Buffer.alloc(32, 7).toString("base64")}`;
delete process.env.APP_URL;

afterEach(() => {
  delete process.env.SSRF_TEST_ALLOW_ORIGINS;
  delete process.env.TEST_HEADERS;
});
