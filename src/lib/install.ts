import { APP_ID } from "@/lib/constants";

export interface InstallUrls {
  manifestUrl: string;
  deepLink: string;
}

/**
 * Nuvio's docs verify `nuvio://host/.../manifest.json` as an install deep
 * link that maps to https://host/.../manifest.json. We do not emit a
 * stremio:// link because the docs we verified only cover nuvio://.
 */
export function buildInstallUrls(origin: string, token: string): InstallUrls {
  const base = origin.replace(/\/$/, "");
  const manifestUrl = `${base}/${encodeURIComponent(token)}/manifest.json`;
  const url = new URL(manifestUrl);
  return {
    manifestUrl,
    deepLink: `nuvio://${url.host}${url.pathname}`,
  };
}

export function manifestId(): string {
  return APP_ID;
}
