import { randomUUID } from "node:crypto";
import { DuplicateLinkError } from "@/lib/errors";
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
  const { url, hash } = normalizeUrlForHash(originalUrl);

  const existing = await repository.findLinkByUrlHash(libraryId, hash);
  if (existing) return existing;

  try {
    return await addLink(repository, libraryId, {
      url: url.toString(),
      displayName: displayName ? sanitizeDisplayName(displayName) : undefined,
    });
  } catch (error) {
    if (!(error instanceof DuplicateLinkError)) throw error;
    const raced = await repository.findLinkByUrlHash(libraryId, hash);
    if (raced) return raced;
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
