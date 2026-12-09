import type {
  InspectionResult,
  LibraryStats,
  LinkSort,
  LinkStatus,
  PlaybackMode,
} from "@/lib/types";

export interface LinkDto {
  id: string;
  displayName: string;
  originalUrl: string;
  host: string;
  status: LinkStatus;
  statusDetail: string | null;
  httpStatus: number | null;
  inspectedAt: string | null;
  size: number | null;
  mime: string | null;
  rangeSupported: boolean | null;
  authRequired: boolean | null;
  filename: string | null;
  finalHost: string | null;
  hasHeaders: boolean;
  headerCount: number;
  proxyEnabled: boolean;
  exposeHeaders: boolean;
  playbackMode: PlaybackMode;
  needsProxy: boolean;
  transcodeStatus?: string | null;
  transcodeReady?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InstallUrls {
  installUrl: string;
  deepLink: string;
}

export interface LibraryResponse {
  library: {
    id: string;
    createdAt: string;
    tokenMasked: string;
    stats: LibraryStats;
  };
}

export interface LinksResponse {
  links: LinkDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CreateLibraryResponse extends InstallUrls {
  libraryId: string;
  token: string;
  createdAt: string;
}

export interface SignInResponse extends InstallUrls {
  ok: boolean;
  libraryId: string;
}

export interface RotateResponse extends InstallUrls {
  token: string;
}

export interface InspectionDto {
  status: LinkStatus;
  statusDetail: string;
  httpStatus: number | null;
  finalHost: string | null;
  mime: string | null;
  size: number | null;
  rangeSupported: boolean | null;
  authRequired: boolean;
  filename: string | null;
  redirects: number;
  checkedWithHeaders: boolean;
  checkedAt: string;
}

export interface HealthResponse {
  status: "ok" | "degraded";
  version: string;
  runtime: string;
  database: { configured: boolean; reachable: boolean | null; mode?: string };
  headersEncryption: { configured: boolean };
  appUrl: string | null;
  proxyTimeoutMs: number;
  time: string;
  diagnostics?: string[];
}

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number;
  readonly diagnostics: string[];

  constructor(code: string, message: string, status: number, diagnostics: string[] = []) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
    this.diagnostics = diagnostics;
  }
}

interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    diagnostics?: string[];
  };
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers,
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ApiClientError(
      "network_error",
      "The app could not reach its own API. Check your connection and try again.",
      0,
    );
  }

  const text = await response.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }

  if (!response.ok) {
    const error = (body as ApiErrorBody | null)?.error;
    throw new ApiClientError(
      error?.code ?? "request_failed",
      error?.message ?? `The server returned ${response.status}.`,
      response.status,
      error?.diagnostics ?? [],
    );
  }

  return body as T;
}

export const api = {
  health: () => request<HealthResponse>("/api/health"),

  createLibrary: () =>
    request<CreateLibraryResponse>("/api/libraries", { method: "POST" }),

  signIn: (token: string) =>
    request<SignInResponse>("/api/library/session", {
      method: "POST",
      body: JSON.stringify({ token }),
    }),

  logout: () => request<{ ok: true }>("/api/library/logout", { method: "POST" }),

  getLibrary: () => request<LibraryResponse>("/api/library"),

  getInstall: () => request<InstallUrls & { manifestPath: string }>("/api/library/install"),

  listLinks: (params: {
    page?: number;
    limit?: number;
    status?: LinkStatus | "";
    q?: string;
    sort?: LinkSort;
  } = {}) => {
    const search = new URLSearchParams();
    if (params.page) search.set("page", String(params.page));
    if (params.limit) search.set("limit", String(params.limit));
    if (params.status) search.set("status", params.status);
    if (params.q) search.set("q", params.q);
    if (params.sort) search.set("sort", params.sort);
    const suffix = search.toString() ? `?${search.toString()}` : "";
    return request<LinksResponse>(`/api/links${suffix}`);
  },

  createLink: (input: {
    url: string;
    displayName?: string;
    headers?: Record<string, string>;
    proxyEnabled?: boolean;
    exposeHeaders?: boolean;
    reuseExisting?: boolean;
  }) =>
    request<{ link: LinkDto; reused?: boolean }>("/api/links", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  getLink: (id: string) => request<{ link: LinkDto }>(`/api/links/${id}`),

  updateLink: (
    id: string,
    input: {
      url?: string;
      displayName?: string;
      headers?: Record<string, string> | null;
      proxyEnabled?: boolean;
      exposeHeaders?: boolean;
    },
  ) =>
    request<{ link: LinkDto }>(`/api/links/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),

  deleteLink: (id: string) =>
    request<{ ok: true }>(`/api/links/${id}`, { method: "DELETE" }),

  inspectLink: (id: string) =>
    request<{ link: LinkDto }>(`/api/links/${id}/inspect`, { method: "POST" }),

  testLink: (input: { url: string; headers?: Record<string, string> }) =>
    request<{ inspection: InspectionDto }>("/api/test-link", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  rotateToken: () => request<RotateResponse>("/api/library/rotate", { method: "POST" }),
};

export type TestInspection = InspectionDto;

export function isInspectionResult(value: unknown): value is InspectionResult {
  return Boolean(value && typeof value === "object" && "status" in value);
}
