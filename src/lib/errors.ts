export class AppError extends Error {
  readonly code: string;
  readonly status: number;
  readonly diagnostics: string[];

  constructor(
    code: string,
    message: string,
    status = 500,
    diagnostics: string[] = [],
  ) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
    this.diagnostics = diagnostics;
  }
}

export class DatabaseNotConfiguredError extends AppError {
  constructor() {
    super(
      "database_not_configured",
      "The database is not configured on this deployment.",
      503,
      [
        "Set DATABASE_URL to a Postgres connection string (Supabase free tier works).",
        "Run `npm run db:migrate` once against that database.",
        "Redeploy or restart the server so the new environment variable is loaded.",
      ],
    );
    this.name = "DatabaseNotConfiguredError";
  }
}

export class EncryptionKeyError extends AppError {
  constructor(message = "Header encryption is not configured correctly.") {
    super("encryption_key_missing", message, 503, [
      "Set HEADERS_ENCRYPTION_KEY to exactly 32 bytes, base64 or 64 hex characters.",
      "Generate one with `npm run gen:key`.",
      "Changing this key makes previously saved request headers unreadable.",
    ]);
    this.name = "EncryptionKeyError";
  }
}

export class HeaderDecryptionError extends AppError {
  constructor() {
    super(
      "headers_unreadable",
      "The saved request headers could not be decrypted. The encryption key may have changed.",
      500,
      [
        "Restore the previous HEADERS_ENCRYPTION_KEY, or replace the saved headers for this link.",
      ],
    );
    this.name = "HeaderDecryptionError";
  }
}

export class DuplicateLinkError extends AppError {
  constructor() {
    super(
      "duplicate_link",
      "That URL is already in this library.",
      409,
    );
    this.name = "DuplicateLinkError";
  }
}

export class RateLimitError extends AppError {
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    super(
      "rate_limited",
      "Too many requests. Try again shortly.",
      429,
      [`Retry in about ${Math.max(1, Math.ceil(retryAfterSeconds))} seconds.`],
    );
    this.name = "RateLimitError";
    this.retryAfterSeconds = Math.max(1, Math.ceil(retryAfterSeconds));
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Not found.") {
    super("not_found", message, 404);
    this.name = "NotFoundError";
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "A valid library token is required.") {
    super("unauthorized", message, 401);
    this.name = "UnauthorizedError";
  }
}

export class ValidationError extends AppError {
  constructor(message: string, diagnostics: string[] = []) {
    super("validation_error", message, 400, diagnostics);
    this.name = "ValidationError";
  }
}

export class BlockedUrlError extends AppError {
  constructor(message: string) {
    super("blocked_url", message, 400);
    this.name = "BlockedUrlError";
  }
}

export class UpstreamError extends AppError {
  constructor(message: string, status = 502) {
    super("upstream_error", message, status);
    this.name = "UpstreamError";
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
