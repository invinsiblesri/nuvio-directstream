/**
 * Logging policy:
 *   - never log a full media URL
 *   - never log query strings (they often contain signed credentials)
 *   - never log request/response header values
 *
 * Our own logs only use `hostForLog()`. Note that hosting platforms may keep
 * their own access logs that include request paths; the token lives in the
 * path by design, so use a log drain with redaction if that matters to you.
 */
export function hostForLog(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    return url.host;
  } catch {
    return "invalid-host";
  }
}

export function logInfo(message: string, fields: Record<string, string | number | boolean | null> = {}): void {
  console.info(JSON.stringify({ level: "info", message, ...fields }));
}

export function logWarn(message: string, fields: Record<string, string | number | boolean | null> = {}): void {
  console.warn(JSON.stringify({ level: "warn", message, ...fields }));
}

export function logError(message: string, fields: Record<string, string | number | boolean | null> = {}): void {
  console.error(JSON.stringify({ level: "error", message, ...fields }));
}
