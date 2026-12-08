import { getRepository } from "@/lib/repository";
import { hashToken, safeEqualHex } from "@/lib/token";
import { notFound } from "next/navigation";
import {
  AddonConfigureForm,
  type AddonConfigureTarget,
  type AddonTargetType,
} from "@/components/addon-configure-form";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function stringValue(value: string | string[] | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, 512) : null;
}

export default async function AddonConfigurePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token } = await params;
  const query = (await searchParams) ?? {};

  if (!token || token.length > 256) notFound();

  const repository = getRepository();
  if (!repository) notFound();

  const digest = hashToken(token);
  const library = await repository.findLibraryByTokenHash(digest);

  if (!library || !safeEqualHex(library.tokenHash, digest)) {
    notFound();
  }

  const rawType = stringValue(query.type);
  const targetType: AddonTargetType | null =
    rawType === "movie" || rawType === "series" ? rawType : null;
  const targetId = stringValue(query.id);

  const target: AddonConfigureTarget | undefined =
    targetType && targetId
      ? {
          type: targetType,
          id: targetId,
          title: stringValue(query.title) ?? stringValue(query.name) ?? undefined,
        }
      : undefined;

  return <AddonConfigureForm token={token} target={target} />;
}
