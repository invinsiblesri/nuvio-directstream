import { APP_VERSION, MAX_PAGE_SIZE } from "@/lib/constants";
import {
  BlockedUrlError,
  DatabaseNotConfiguredError,
  EncryptionKeyError,
  NotFoundError,
  RateLimitError,
  UnauthorizedError,
  ValidationError,
} from "@/lib/errors";
import { assertMutationOrigin, requireLibrary, requireMutableLibrary } from "@/lib/api/auth";
import { apiJson } from "@/lib/api/response";
import {
  addLinkSchema,
  addTitleStreamSchema,
  parseJsonBody,
  parseListQuery,
  sessionSchema,
  testLinkSchema,
  updateLinkSchema,
} from "@/lib/api/validation";
import { inspectionToDto, linkToDto } from "@/lib/api/dto";
import { buildInstallUrls } from "@/lib/install";
import { addLink, addOrReuseLink, deleteSavedLink, inspectSavedLink, updateSavedLink } from "@/lib/links";
import {
  getRepository,
  isDatabaseConfigured,
  isDevMemoryEnabled,
} from "@/lib/repository";
import type { Repository } from "@/lib/repository/interface";
import { generateToken, hashToken, safeEqualHex } from "@/lib/token";
import { PUBLIC_SHARED_TOKEN } from "@/lib/public-shared";
import { inspectUrl } from "@/lib/inspect";
import { addTitleStream } from "@/lib/title-streams";
import { sanitizeRequestHeaders } from "@/lib/headers-policy";
import { hasValidEncryptionKey } from "@/lib/crypto/headers";
import {
  clearSessionCookie,
  clientIpHash,
  getRequestOrigin,
  isSecureRequest,
  sessionCookie,
} from "@/lib/request";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function requireUuid(id: string): string {
  if (!UUID_PATTERN.test(id)) throw new NotFoundError("That link does not exist.");
  return id;
}

async function enforceRateLimit(
  repository: Repository,
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<void> {
  const result = await repository.consumeRateLimit(key, limit, windowSeconds);
  if (!result.allowed) throw new RateLimitError(result.retryAfterSeconds);
}

function cookieHeaders(cookie: string): Record<string, string> {
  return { "set-cookie": cookie };
}

export async function healthHandler(
  repositoryOverride?: Repository | null,
): Promise<Response> {
  const repository = repositoryOverride === undefined ? getRepository() : repositoryOverride;
  const databaseConfigured = isDatabaseConfigured();
  let databaseReachable: boolean | null = null;

  if (repository) {
    try {
      await repository.ping();
      databaseReachable = true;
    } catch {
      databaseReachable = false;
    }
  }

  const encryptionConfigured = hasValidEncryptionKey();
  const tmdbConfigured = Boolean(
    process.env.TMDB_API_KEY?.trim() || process.env.TMDB_API_TOKEN?.trim(),
  );
  const diagnostics: string[] = [];

  if (!databaseConfigured) {
    diagnostics.push(
      "DATABASE_URL is not set. Add it in your hosting environment, then run `npm run db:migrate`.",
    );
  } else if (databaseReachable === false) {
    diagnostics.push(
      "DATABASE_URL is set, but the database did not answer. Check the connection string, SSL mode, and network access.",
    );
  }

  if (!encryptionConfigured) {
    diagnostics.push(
      "HEADERS_ENCRYPTION_KEY is missing or invalid. Links without custom headers still work; saved headers do not.",
    );
  }

  const healthy = databaseConfigured && databaseReachable === true;

  return apiJson(
    {
      status: healthy ? "ok" : "degraded",
      version: APP_VERSION,
      runtime: "nodejs",
      database: {
        configured: databaseConfigured,
        reachable: databaseReachable,
        mode: isDevMemoryEnabled() ? "memory-preview" : "postgres",
      },
      headersEncryption: {
        configured: encryptionConfigured,
      },
      tmdb: {
        configured: tmdbConfigured,
      },
      appUrl: process.env.APP_URL ?? null,
      proxyTimeoutMs: Number(process.env.PROXY_TIMEOUT_MS) || 280_000,
      time: new Date().toISOString(),
      ...(diagnostics.length ? { diagnostics } : {}),
    },
    healthy ? 200 : 503,
  );
}

export async function createLibraryHandler(
  request: Request,
  repositoryOverride?: Repository | null,
): Promise<Response> {
  const repository = repositoryOverride === undefined ? getRepository() : repositoryOverride;
  if (!repository) throw new DatabaseNotConfiguredError();

  await enforceRateLimit(
    repository,
    `create:${clientIpHash(request)}`,
    5,
    3600,
  );

  const token = generateToken();
  const library = await repository.createLibrary(hashToken(token));
  const urls = buildInstallUrls(getRequestOrigin(request), token);

  return apiJson(
    {
      libraryId: library.id,
      token,
      installUrl: urls.manifestUrl,
      deepLink: urls.deepLink,
      createdAt: library.createdAt.toISOString(),
    },
    201,
    cookieHeaders(sessionCookie(token, isSecureRequest(request))),
  );
}

export async function signInHandler(
  request: Request,
  repositoryOverride?: Repository | null,
): Promise<Response> {
  const repository = repositoryOverride === undefined ? getRepository() : repositoryOverride;
  if (!repository) throw new DatabaseNotConfiguredError();

  await enforceRateLimit(
    repository,
    `session:${clientIpHash(request)}`,
    20,
    900,
  );

  const { token } = await parseJsonBody(request, sessionSchema);
  const digest = hashToken(token);
  const library = await repository.findLibraryByTokenHash(digest);

  if (!library || !safeEqualHex(library.tokenHash, digest)) {
    throw new UnauthorizedError("That token is not valid.");
  }

  const urls = buildInstallUrls(getRequestOrigin(request), token);

  return apiJson(
    {
      ok: true,
      libraryId: library.id,
      installUrl: urls.manifestUrl,
      deepLink: urls.deepLink,
    },
    200,
    cookieHeaders(sessionCookie(token, isSecureRequest(request))),
  );
}

export async function logoutHandler(request: Request): Promise<Response> {
  return apiJson(
    { ok: true },
    200,
    cookieHeaders(clearSessionCookie(isSecureRequest(request))),
  );
}

export async function getLibraryHandler(
  request: Request,
  repositoryOverride?: Repository | null,
): Promise<Response> {
  const repository = repositoryOverride === undefined ? getRepository() : repositoryOverride;
  const auth = await requireLibrary(request, repository);
  const stats = await repository!.getStats(auth.library.id);

  return apiJson({
    library: {
      id: auth.library.id,
      createdAt: auth.library.createdAt.toISOString(),
      tokenMasked: "••••••••••••",
      stats,
    },
  });
}

export async function listLinksHandler(
  request: Request,
  repositoryOverride?: Repository | null,
): Promise<Response> {
  const repository = repositoryOverride === undefined ? getRepository() : repositoryOverride;
  const auth = await requireLibrary(request, repository);
  const url = new URL(request.url);
  const query = parseListQuery(url.searchParams);
  const offset = (query.page - 1) * query.limit;

  const { links, total } = await repository!.listLinks(auth.library.id, {
    limit: Math.min(query.limit, MAX_PAGE_SIZE),
    offset,
    status: query.status,
    query: query.query,
    sort: query.sort,
  });

  return apiJson({
    links: links.map(linkToDto),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  });
}

export async function createLinkHandler(
  request: Request,
  repositoryOverride?: Repository | null,
): Promise<Response> {
  const repository = repositoryOverride === undefined ? getRepository() : repositoryOverride;
  const auth = await requireMutableLibrary(request, repository);
  assertMutationOrigin(request, auth);

  await enforceRateLimit(repository!, `add:${auth.library.id}`, 30, 3600);
  await enforceRateLimit(repository!, `add-ip:${clientIpHash(request)}`, 60, 3600);

  const input = await parseJsonBody(request, addLinkSchema);
  const result = input.reuseExisting
    ? await addOrReuseLink(repository!, auth.library.id, input)
    : { link: await addLink(repository!, auth.library.id, input), reused: false };

  return apiJson(
    { link: linkToDto(result.link), reused: result.reused },
    result.reused ? 200 : 201,
  );
}

export async function addTitleStreamHandler(
  request: Request,
  repositoryOverride?: Repository | null,
): Promise<Response> {
  const repository = repositoryOverride === undefined ? getRepository() : repositoryOverride;
  const auth = await requireMutableLibrary(request, repository);
  assertMutationOrigin(request, auth);

  await enforceRateLimit(repository!, `title-stream:${auth.library.id}`, 60, 3600);
  await enforceRateLimit(repository!, `title-stream-ip:${clientIpHash(request)}`, 120, 3600);

  const input = await parseJsonBody(request, addTitleStreamSchema);
  await addTitleStream(repository!, auth.library.id, input);

  return apiJson({ ok: true, type: input.type, id: input.id }, 201);
}

export async function getLinkHandler(
  request: Request,
  id: string,
  repositoryOverride?: Repository | null,
): Promise<Response> {
  const repository = repositoryOverride === undefined ? getRepository() : repositoryOverride;
  const auth = await requireLibrary(request, repository);
  const link = await repository!.getLink(auth.library.id, requireUuid(id));
  if (!link) throw new NotFoundError("That link does not exist.");
  return apiJson({ link: linkToDto(link) });
}

export async function updateLinkHandler(
  request: Request,
  id: string,
  repositoryOverride?: Repository | null,
): Promise<Response> {
  const repository = repositoryOverride === undefined ? getRepository() : repositoryOverride;
  const auth = await requireMutableLibrary(request, repository);
  assertMutationOrigin(request, auth);

  await enforceRateLimit(repository!, `update:${auth.library.id}`, 120, 3600);

  const input = await parseJsonBody(request, updateLinkSchema);
  const link = await updateSavedLink(
    repository!,
    auth.library.id,
    requireUuid(id),
    input,
  );
  if (!link) throw new NotFoundError("That link does not exist.");
  return apiJson({ link: linkToDto(link) });
}

export async function deleteLinkHandler(
  request: Request,
  id: string,
  repositoryOverride?: Repository | null,
): Promise<Response> {
  const repository = repositoryOverride === undefined ? getRepository() : repositoryOverride;
  const auth = await requireMutableLibrary(request, repository);
  assertMutationOrigin(request, auth);

  const deleted = await deleteSavedLink(
    repository!,
    auth.library.id,
    requireUuid(id),
  );
  if (!deleted) throw new NotFoundError("That link does not exist.");
  return apiJson({ ok: true });
}

export async function inspectLinkHandler(
  request: Request,
  id: string,
  repositoryOverride?: Repository | null,
): Promise<Response> {
  const repository = repositoryOverride === undefined ? getRepository() : repositoryOverride;
  const auth = await requireMutableLibrary(request, repository);
  assertMutationOrigin(request, auth);

  await enforceRateLimit(repository!, `inspect:${auth.library.id}`, 60, 3600);

  const link = await repository!.getLink(auth.library.id, requireUuid(id));
  if (!link) throw new NotFoundError("That link does not exist.");

  const updated = await inspectSavedLink(repository!, link);
  return apiJson({ link: linkToDto(updated) });
}

export async function testLinkHandler(
  request: Request,
  repositoryOverride?: Repository | null,
): Promise<Response> {
  const repository = repositoryOverride === undefined ? getRepository() : repositoryOverride;
  const auth = await requireMutableLibrary(request, repository);
  assertMutationOrigin(request, auth);

  await enforceRateLimit(repository!, `test:${auth.library.id}`, 60, 3600);
  await enforceRateLimit(repository!, `test-ip:${clientIpHash(request)}`, 120, 3600);

  const input = await parseJsonBody(request, testLinkSchema);
  const headers = sanitizeRequestHeaders(input.headers);

  let inspection;
  try {
    inspection = await inspectUrl({ url: input.url, headers });
  } catch (error) {
    if (error instanceof BlockedUrlError) throw error;
    throw error;
  }

  return apiJson({ inspection: inspectionToDto(inspection) });
}

export async function rotateTokenHandler(
  request: Request,
  repositoryOverride?: Repository | null,
): Promise<Response> {
  const repository = repositoryOverride === undefined ? getRepository() : repositoryOverride;
  const auth = await requireMutableLibrary(request, repository);
  assertMutationOrigin(request, auth);

  if (auth.library.tokenHash === hashToken(PUBLIC_SHARED_TOKEN)) {
    throw new UnauthorizedError("The shared public token cannot be rotated.");
  }

  await enforceRateLimit(repository!, `rotate:${auth.library.id}`, 5, 3600);

  const token = generateToken();
  await repository!.rotateToken(auth.library.id, hashToken(token));
  const urls = buildInstallUrls(getRequestOrigin(request), token);

  return apiJson(
    {
      token,
      installUrl: urls.manifestUrl,
      deepLink: urls.deepLink,
    },
    200,
    cookieHeaders(sessionCookie(token, isSecureRequest(request))),
  );
}

export function encryptionWarning(): EncryptionKeyError | null {
  return hasValidEncryptionKey() ? null : new EncryptionKeyError();
}

export function validationHint(message: string): ValidationError {
  return new ValidationError(message);
}
