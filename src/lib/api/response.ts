import { AppError, DatabaseNotConfiguredError, isAppError } from "@/lib/errors";
import { logError } from "@/lib/logger";

const API_HEADERS = {
  "cache-control": "no-store",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
};

export function apiJson(
  body: unknown,
  status = 200,
  extra: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...API_HEADERS,
      "content-type": "application/json; charset=utf-8",
      ...extra,
    },
  });
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    diagnostics?: string[];
  };
}

export function errorToApiBody(error: unknown): { status: number; body: ApiErrorBody } {
  if (error instanceof DatabaseNotConfiguredError) {
    return {
      status: error.status,
      body: {
        error: {
          code: error.code,
          message: error.message,
          diagnostics: error.diagnostics,
        },
      },
    };
  }

  if (isAppError(error)) {
    return {
      status: error.status,
      body: {
        error: {
          code: error.code,
          message: error.message,
          ...(error.diagnostics.length ? { diagnostics: error.diagnostics } : {}),
        },
      },
    };
  }

  return {
    status: 500,
    body: {
      error: {
        code: "server_error",
        message: "Something went wrong. The server did not expose internal details.",
      },
    },
  };
}

export function apiError(error: unknown): Response {
  const { status, body } = errorToApiBody(error);
  if (!(error instanceof AppError)) {
    logError("api.unhandled", { errorType: typeof error });
  }
  return apiJson(body, status);
}

export function assertDatabase(repository: unknown): asserts repository {
  if (!repository) throw new DatabaseNotConfiguredError();
}
