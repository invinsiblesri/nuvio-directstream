export function sslConfigFor(connectionString) {
  const mode = (process.env.DATABASE_SSL ?? "auto").toLowerCase();
  if (mode === "disable" || mode === "false") return false;
  if (mode === "no-verify") return { rejectUnauthorized: false };
  if (mode === "require" || mode === "true") return { rejectUnauthorized: true };

  try {
    const url = new URL(connectionString ?? "");
    if (url.searchParams.get("sslmode") === "disable") return false;
    if (["localhost", "127.0.0.1", "::1"].includes(url.hostname)) return false;
  } catch {
    // Use TLS for unknown connection strings.
  }
  return { rejectUnauthorized: true };
}

export function safeHost(connectionString) {
  try {
    return new URL(connectionString).host;
  } catch {
    return "unknown host";
  }
}
