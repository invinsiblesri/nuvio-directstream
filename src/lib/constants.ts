export const APP_NAME = "Nuvio DirectStream";
export const APP_ID = "io.github.invinsiblesri.nuvio-directstream";
export const APP_VERSION = "0.1.23";
export const APP_DESCRIPTION =
  "Play authorized direct media links from your own library. Direct URLs, honest diagnostics, and an optional compatibility proxy.";

export const CATALOG_ID = "direct-links";
export const CATALOG_NAME = "Direct Links";
export const ID_PREFIX = "directstream:";
export const PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 100;

export const SESSION_COOKIE = "nd_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export const USER_AGENT = `NuvioDirectStream/${APP_VERSION} (+inspection)`;

export const MAX_URL_LENGTH = 8192;
export const MAX_DISPLAY_NAME_LENGTH = 200;
export const MAX_HEADER_COUNT = 20;
export const MAX_HEADER_VALUE_LENGTH = 4096;
export const MAX_HEADER_BYTES = 16 * 1024;

export const INSPECT_BODY_CAP_BYTES = 64 * 1024;
export const MAX_REDIRECTS = 5;
