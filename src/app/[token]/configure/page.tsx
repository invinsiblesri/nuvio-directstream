import { getRepository } from "@/lib/repository";
import { hashToken, safeEqualHex } from "@/lib/token";
import { notFound } from "next/navigation";
import { AddonConfigureForm } from "@/components/addon-configure-form";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AddonConfigurePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  if (!token || token.length > 256) notFound();

  const repository = getRepository();
  if (!repository) notFound();

  const digest = hashToken(token);
  const library = await repository.findLibraryByTokenHash(digest);

  if (!library || !safeEqualHex(library.tokenHash, digest)) {
    notFound();
  }

  return <AddonConfigureForm token={token} />;
}
