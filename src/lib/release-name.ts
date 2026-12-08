const QUALITY_TOKENS = new Set([
  "4k",
  "uhd",
  "fhd",
  "hd",
  "ds4k",
  "rm4k",
  "remaster",
  "edition",
  "sd",
  "hq",
  "hdrip",
  "hdtv",
  "hdtvrip",
  "webrip",
  "webdl",
  "web",
  "web-dl",
  "bluray",
  "blu-ray",
  "brrip",
  "bdrip",
  "bdmv",
  "dvdrip",
  "dvd",
  "dvdscr",
  "cam",
  "camrip",
  "ts",
  "tc",
  "screener",
  "x264",
  "x265",
  "h264",
  "h265",
  "hevc",
  "av1",
  "xvid",
  "divx",
  "mpeg",
  "mpeg4",
  "10bit",
  "8bit",
  "12bit",
  "hdr",
  "hdr10",
  "hdr10+",
  "dv",
  "dolby",
  "atmos",
  "aac",
  "aac5",
  "ac3",
  "eac3",
  "dts",
  "dtshd",
  "dd",
  "ddp",
  "truehd",
  "flac",
  "5.1",
  "7.1",
  "2.0",
  "remux",
  "proper",
  "repack",
  "rerip",
  "extended",
  "unrated",
  "uncut",
  "multi",
  "dual",
  "sub",
  "subs",
  "esub",
  "esubs",
  "hc",
  "image",
  "img",
  "thumb",
  "thumbnail",
  "cover",
  "internal",
  "retail",
  "limited",
]);

export interface ParsedReleaseName {
  title: string;
  year: number | null;
  name: string;
}

function cleanToken(token: string): string {
  return token.toLowerCase().replace(/^[._\-[\]()]+|[._\-[\]()]+$/g, "");
}

function isQualityToken(token: string): boolean {
  const cleaned = cleanToken(token);
  if (QUALITY_TOKENS.has(cleaned)) return true;
  if (/^\d{3,4}p$/i.test(cleaned)) return true; // 480p, 720p, 1080p, 2160p
  if (/^\d{3,4}i$/i.test(cleaned)) return true; // 1080i
  if (/^\d+bit$/i.test(cleaned)) return true;
  if (/^\d+\.\d+$/.test(cleaned)) return true; // audio channel counts such as 5.1
  if (/^\[?[a-f0-9]{8}\]?$/i.test(cleaned)) return true; // release-group hashes
  return false;
}

export function parseReleaseName(rawInput: string): ParsedReleaseName {
  const raw = rawInput.trim();
  if (!raw) return { title: "", year: null, name: "" };

  const noExtension = raw.replace(/\.[a-z0-9]{2,5}$/i, "");
  const codecNormalized = noExtension
    .replace(/\b(?:H|x)[._-]?265\b/gi, "h265")
    .replace(/\b(?:H|x)[._-]?264\b/gi, "h264");
  const tokens = codecNormalized
    .replace(/[._]+/g, " ")
    .replace(/-((?:19|20)\d{2})/g, " $1")
    .replace(/[\[\]()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);

  let year: number | null = null;
  let yearIndex = -1;
  for (let index = 0; index < tokens.length; index += 1) {
    const match = /^((?:19|20)\d{2})$/.exec(tokens[index]);
    if (match) {
      year = Number(match[1]);
      yearIndex = index;
      break;
    }
  }

  let titleTokens: string[];
  if (yearIndex > 0) {
    titleTokens = tokens.slice(0, yearIndex).filter((token) => !isQualityToken(token));
  } else {
    titleTokens = tokens.filter((token, index) => {
      if (index === yearIndex) return false;
      return !isQualityToken(token);
    });
  }

  // When a year comes first, still scrape anything after it back to title only
  // if no title was found before it.
  if (yearIndex === 0) {
    titleTokens = tokens.slice(1).filter((token) => !isQualityToken(token));
    // Keep only leading title tokens; quality usually follows the year.
    titleTokens = titleTokens.filter((token) => !isQualityToken(token));
  }

  const title = titleTokens
    .join(" ")
    .replace(/\s+/g, " ")
    .replace(/[\s,_\-.]+$/g, "")
    .trim();

  const name = [title, year].filter((part) => part !== null && part !== "").join(" ");
  return { title, year, name: name || raw };
}

export function shortenReleaseName(rawInput: string): string {
  const parsed = parseReleaseName(rawInput);
  return parsed.name || rawInput.trim();
}

export function playbackFilename(link: { displayName: string; filename: string | null }): string | null {
  if (!link.filename) return null;
  const match = /\.([a-z0-9]{2,5})$/i.exec(link.filename);
  const extension = match ? `.${match[1].toLowerCase()}` : "";
  const base = shortenReleaseName(link.displayName) || "DirectStream";
  return `${base}${extension}`;
}
