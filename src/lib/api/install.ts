import { requireLibrary } from "@/lib/api/auth";
import { apiJson } from "@/lib/api/response";
import { buildInstallUrls } from "@/lib/install";
import { getRepository } from "@/lib/repository";
import { getRequestOrigin } from "@/lib/request";

/**
 * Returns the token-scoped install URLs for the authenticated library.
 *
 * The token itself is never returned as a standalone field here: it is only
 * embedded inside the URLs the user explicitly asked to copy. The session
 * cookie remains the authentication mechanism.
 */
export async function getInstallHandler(request: Request): Promise<Response> {
  const repository = getRepository();
  const auth = await requireLibrary(request, repository);
  const token = auth.token;
  const urls = buildInstallUrls(getRequestOrigin(request), token);

  return apiJson({
    installUrl: urls.manifestUrl,
    deepLink: urls.deepLink,
    manifestPath: new URL(urls.manifestUrl).pathname,
  });
}
