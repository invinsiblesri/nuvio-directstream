import { randomUUID } from "node:crypto";
import { DuplicateLinkError } from "@/lib/errors";
import { resolveHubSourceUrl } from "@/lib/hub-source";
import { addLink } from "@/lib/links";
import type { Repository } from "@/lib/repository/interface";
import type { LinkRow, TitleStreamType } from "@/lib/types";
import { normalizeUrlForHash, sanitizeDisplayName } from "@/lib/url";

export interface AddTitleStreamInput {
  type: TitleStreamType;
  id: string;
  url: string;
  displayName?: string;
}

export function cleanTargetId(value: string): string {
  return value.trim().slice(0, 512);
}

async function findSavedLink(
  repository: Repository,
  libraryId: string,
  originalUrl: string,
  displayName?: string,
): Promise<LinkRow> {
  const original = normalizeUrlForHash(originalUrl);
  const originalHash = original.hash;
  const sourceUrl = original.url.toString();

  const existing = await repository.findLinkByUrlHash(libraryId, originalHash);
  if (existing) return existing;

  try {
    return await addLink(repository, libraryId, {
      url: sourceUrl,
      displayName: displayName ? sanitizeDisplayName(displayName) : undefined,
    });
  } catch (error) {
    if (!(error instanceof DuplicateLinkError)) throw error;

    const originalRace = await repository.findLinkByUrlHash(libraryId, originalHash);
    if (originalRace) return originalRace;

    // `addLink` checks both original + generated output URLs. Mirror that
    // duplicate recovery for per-title and per-episode `Add Direct Link`.
    const resolvedUrl = await resolveHubSourceUrl(sourceUrl);
    const resolvedHash = normalizeUrlForHash(resolvedUrl).hash;
    const resolvedRace = await repository.findLinkByUrlHash(libraryId, resolvedHash);
    if (resolvedRace) return resolvedRace;
    throw error;
  }
}

export async function addTitleStream(
  repository: Repository,
  libraryId: string,
  input: AddTitleStreamInput,
): Promise<void> {
  const targetId = cleanTargetId(input.id);
  if (!targetId) throw new Error("A Nuvio title/episode id is required.");

  const link = await findSavedLink(repository, libraryId, input.url, input.displayName);

  await repository.attachTitleStream({
    id: randomUUID(),
    libraryId,
    targetType: input.type,
    targetId,
    linkId: link.id,
  });
}
