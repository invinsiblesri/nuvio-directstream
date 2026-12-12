export const PUBLIC_SHARED_TOKEN = "public";

export const PUBLIC_SHARED_MANIFEST_URL =
  "https://nuvio-directstream.vercel.app/public/manifest.json";

export function isPublicSharedToken(token: string | null): boolean {
  return token === PUBLIC_SHARED_TOKEN;
}
