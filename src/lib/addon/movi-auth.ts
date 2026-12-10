import { hashToken, safeEqualHex } from "@/lib/token";
import type { Repository } from "@/lib/repository/interface";
import type { LinkRow } from "@/lib/types";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface AuthorizedMoviLink {
  repository: Repository;
  link: LinkRow;
}

/**
 * Authenticate a token-scoped Movi page/stream without revealing whether a
 * token, link id, or title exists. Media URLs always come from the saved row.
 */
export async function authorizeMoviLink(
  token: string | null,
  id: string | null,
  repository: Repository | null,
): Promise<AuthorizedMoviLink | null> {
  if (!repository) return null;
  if (!token || token.length === 0 || token.length > 256) return null;
  if (!id || !UUID_RE.test(id)) return null;

  const digest = hashToken(token);
  const library = await repository.findLibraryByTokenHash(digest);
  if (!library) return null;
  if (!safeEqualHex(library.tokenHash, digest)) return null;

  const link = await repository.getLink(library.id, id);
  if (!link) return null;
  if (link.headerCount > 0 && !link.proxyEnabled && !link.exposeHeaders) return null;

  return { repository, link };
}
