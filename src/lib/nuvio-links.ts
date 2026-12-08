export function nuvioMovieUrl(linkId: string): string {
  return `nuvio://movie/${encodeURIComponent(`directstream:${linkId}`)}`;
}
