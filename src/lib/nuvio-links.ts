export function nuvioMovieUrl(linkId: string): string {
  return `nuvio://movie/${encodeURIComponent(`directstream:${linkId}`)}`;
}

export function nuvioSeriesUrl(seriesId: string): string {
  return `nuvio://series/${encodeURIComponent(seriesId)}`;
}

export function nuvioReturnUrl(type: "movie" | "series", id: string): string {
  if (type === "movie") return `nuvio://movie/${encodeURIComponent(id)}`;

  // Nuvio series stream ids are normally `<seriesId>:<season>:<episode>`.
  const match = /^(.*):(\d+):(\d+)$/.exec(id);
  const seriesId = match?.[1] || id;
  return `nuvio://series/${encodeURIComponent(seriesId)}`;
}
