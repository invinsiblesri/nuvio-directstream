export function nuvioMovieUrl(linkId: string): string {
  return `nuvio://movie/${encodeURIComponent(`directstream:${linkId}`)}`;
}

export function nuvioSeriesUrl(seriesId: string): string {
  return `nuvio://series/${encodeURIComponent(seriesId)}`;
}

export interface NuvioSavedLinkTarget {
  id: string;
  originalUrl?: string;
  filename?: string | null;
  mime?: string | null;
  displayName?: string;
  name?: string;
}

export function savedLinkIsZip(link: NuvioSavedLinkTarget): boolean {
  if (link.mime?.toLowerCase().includes("zip")) return true;
  if (link.filename?.toLowerCase().endsWith(".zip")) return true;
  if ((link.displayName ?? link.name ?? "").toLowerCase().endsWith(".zip")) return true;
  if (!link.originalUrl) return false;
  try {
    return new URL(link.originalUrl).pathname.toLowerCase().endsWith(".zip");
  } catch {
    return /\.zip(?:$|[?#])/i.test(link.originalUrl);
  }
}

export function nuvioLinkFor(link: NuvioSavedLinkTarget): string {
  return savedLinkIsZip(link)
    ? nuvioSeriesUrl(`directstream-zip:${link.id}`)
    : nuvioMovieUrl(link.id);
}

export function nuvioReturnUrl(type: "movie" | "series", id: string): string {
  if (type === "movie") return `nuvio://movie/${encodeURIComponent(id)}`;

  // Nuvio series stream ids are normally `<seriesId>:<season>:<episode>`.
  const match = /^(.*):(\d+):(\d+)$/.exec(id);
  const seriesId = match?.[1] || id;
  return `nuvio://series/${encodeURIComponent(seriesId)}`;
}
