import { DatabaseNotConfiguredError, UnauthorizedError } from "@/lib/errors";
import { isPublicSharedToken } from "@/lib/public-shared";
import { hashToken, safeEqualHex } from "@/lib/token";
import type { Repository } from "@/lib/repository/interface";
import type { LibraryRow } from "@/lib/types";
import {
  isSameOriginRequest,
  tokenFromRequest,
} from "@/lib/request";

export interface AuthenticatedLibrary {
  library: LibraryRow;
  token: string;
  source: "header" | "cookie";
}

/**
 * Config-site authentication uses the same token as the addon URL.
 *
 * Accepted locations: `Authorization: Bearer <token>` or the httpOnly session
 * cookie. A token in the query string is deliberately ignored.
 */
export async function requireLibrary(
  request: Request,
  repository: Repository | null,
): Promise<AuthenticatedLibrary> {
  if (!repository) throw new DatabaseNotConfiguredError();

  const { token, source } = tokenFromRequest(request);
  if (!token || !source) throw new UnauthorizedError();

  const digest = hashToken(token);
  const library = await repository.findLibraryByTokenHash(digest);
  if (!library || !safeEqualHex(library.tokenHash, digest)) {
    throw new UnauthorizedError();
  }

  return { library, token, source };
}

export async function requireMutableLibrary(
  request: Request,
  repository: Repository | null,
): Promise<AuthenticatedLibrary> {
  const auth = await requireLibrary(request, repository);
  if (isPublicSharedToken(auth.token)) {
    throw new UnauthorizedError("The shared public library is read-only.");
  }
  return auth;
}

/**
 * Cookie-authenticated mutations need a same-origin check. Bearer-token
 * clients are not vulnerable to CSRF because a browser will not attach the
 * Authorization header automatically.
 */
export function assertMutationOrigin(
  request: Request,
  auth: AuthenticatedLibrary,
): void {
  if (auth.source !== "cookie") return;

  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");

  if (origin) {
    if (!isSameOriginRequest(request)) {
      throw new UnauthorizedError("This request came from a different origin.");
    }
    return;
  }

  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    throw new UnauthorizedError("Cross-site cookie requests are not allowed.");
  }
}
