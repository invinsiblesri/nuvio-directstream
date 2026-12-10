import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MoviViewer } from "@/components/movi-viewer";
import { authorizeMoviLink } from "@/lib/addon/movi-auth";
import { shortenReleaseName } from "@/lib/release-name";
import { getRepository } from "@/lib/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

interface MoviPageProps {
  params: Promise<{ token: string; id: string }>;
}

export async function generateMetadata({ params }: MoviPageProps): Promise<Metadata> {
  const { token, id } = await params;
  const authorized = await authorizeMoviLink(token, id, getRepository());
  if (!authorized) return { title: "Not found", robots: { index: false, follow: false } };
  return {
    title: shortenReleaseName(authorized.link.displayName),
    robots: { index: false, follow: false },
  };
}

export default async function MoviPage({ params }: MoviPageProps) {
  const { token, id } = await params;
  const authorized = await authorizeMoviLink(token, id, getRepository());
  if (!authorized) notFound();

  const title = shortenReleaseName(authorized.link.displayName);
  const src = `/${encodeURIComponent(token)}/movi-play/${encodeURIComponent(id)}`;

  return (
    <main
      style={{
        boxSizing: "border-box",
        width: "100%",
        maxWidth: "1200px",
        minHeight: "100dvh",
        margin: "0 auto",
        padding: "clamp(12px, 3vw, 32px)",
        color: "#f4f7ff",
      }}
    >
      <header style={{ minWidth: 0, marginBottom: "1rem" }}>
        <p style={{ margin: 0, color: "#9bb4d1", fontSize: "0.875rem" }}>DirectStream Movi</p>
        <h1
          style={{
            margin: "0.25rem 0 0",
            fontSize: "clamp(1.25rem, 4vw, 2rem)",
            lineHeight: 1.2,
            overflowWrap: "anywhere",
          }}
        >
          {title || "High bitrate video"}
        </h1>
      </header>
      <MoviViewer src={src} title={title || "High bitrate video"} />
      <p style={{ color: "#9bb4d1", fontSize: "0.875rem", lineHeight: 1.5 }}>
        Original quality is streamed, not downloaded or transcoded. Playback
        requires sufficient network speed and browser/device codec, container,
        audio, and HDR support.
      </p>
    </main>
  );
}
