export interface SourceQualityTag {
  label: string;
  slug: string;
  accent: string;
  patterns: RegExp[];
}

function tag(label: string, slug: string, accent: string, patterns: RegExp[]): SourceQualityTag {
  return { label, slug, accent, patterns };
}

function word(source: string): RegExp {
  return new RegExp(`\\b${source}\\b`, "i");
}

export const SOURCE_QUALITY_TAGS: SourceQualityTag[] = [
  // Resolution + frame size
  tag("4320p", "4320p", "#ff6b8a", [word("4320p"), word("4320"), /\b7680[x×]4320\b/i]),
  tag("8K", "8k", "#ff6b8a", [word("8k"), word("8kuhd")]),
  tag("2160p", "2160p", "#4ddcff", [word("2160p"), word("2160"), /\b3840[x×]2160\b/i]),
  tag("4K", "4k", "#4ddcff", [word("4k"), word("4kuhd"), word("uhd"), /\b3840[x×]2160\b/i]),
  tag("2K", "2k", "#4ddcff", [word("2k"), word("2kqhd"), /\b2560[x×]1440\b/i]),
  tag("1440p", "1440p", "#4ddcff", [word("1440p"), word("1440"), word("qhd"), /\b2560[x×]1440\b/i]),
  tag("1080p", "1080p", "#2189ff", [word("1080p"), word("1080"), word("1080i"), word("fhd"), /\b1920[x×]1080\b/i]),
  tag("720p", "720p", "#2189ff", [word("720p"), word("720"), word("720i"), /\b1280[x×]720\b/i]),
  tag("576p", "576p", "#9aa8ff", [word("576p"), word("576i"), /\b720[x×]576\b/i]),
  tag("480p", "480p", "#9aa8ff", [word("480p"), word("480i"), /\b(?:640[x×]480|720[x×]480)\b/i]),
  tag("360p", "360p", "#9aa8ff", [word("360p"), word("360i"), /\b640[x×]360\b/i]),
  tag("240p", "240p", "#9aa8ff", [word("240p"), word("240i"), /\b426[x×]240\b/i]),
  tag("HD", "hd", "#2189ff", [word("hd"), word("hdrip"), word("hdtv"), word("hdcam")]),
  tag("FHD", "fhd", "#2189ff", [word("fhd")]),
  tag("UHD", "uhd", "#4ddcff", [word("uhd")]),
  tag("SD", "sd", "#9aa8ff", [word("sd"), word("dvdrip"), word("dvd"), word("sdrip")]),
  // 4K / high-end release tags
  tag("DS4k", "ds4k", "#ff4f78", [word("ds4k"), /\bds[-_. ]?4k\b/i]),
  tag("RM4k", "rm4k", "#ff4f78", [word("rm4k"), /\brm[-_. ]?4k\b/i]),
  tag("Remux", "remux", "#ff4f78", [word("remux")]),
  tag("BluRay", "bluray", "#2189ff", [word("bluray"), word("blu-ray"), word("brrip"), word("bdrip"), word("bdmv"), word("bdr")]),
  tag("WEB-DL", "web-dl", "#2189ff", [word("web-dl"), word("webdl"), word("web dl"), /\bweb[-_. ]dl\b/i]),
  tag("WEBRip", "webrip", "#2189ff", [word("webrip"), word("web-rip"), word("web rip"), /\bweb[-_. ]rip\b/i]),
  tag("WEB", "web", "#2189ff", [word("web")]),
  tag("HDR", "hdr", "#ffc86b", [word("hdr"), /\bhdr[-_. ]?\d+\b/i]),
  tag("HDR10", "hdr10", "#ffc86b", [word("hdr10"), /\bhdr10[-_. ]?\+?\b/i]),
  tag("HDR10+", "hdr10-plus", "#ffc86b", [word("hdr10+"), /\bhdr10[-_. ]?\+\b/i]),
  tag("Dolby Vision", "dolby-vision", "#ffc86b", [word("dv"), /\bdolby[-_. ]vision\b/i, /\bdovi\b/i, /\bdv[-_. ]hdr\b/i]),
  tag("HLG", "hlg", "#ffc86b", [word("hlg")]),
  tag("SDR", "sdr", "#9aa8ff", [word("sdr")]),
  tag("10-bit", "10-bit", "#4ddcff", [word("10bit"), /\b10[-_. ]bit\b/i, /\b10bit\b/i]),
  tag("12-bit", "12-bit", "#4ddcff", [word("12bit"), /\b12[-_. ]bit\b/i, /\b12bit\b/i]),
  tag("8-bit", "8-bit", "#9aa8ff", [word("8bit"), /\b8[-_. ]bit\b/i, /\b8bit\b/i]),
  tag("H.265", "h-265", "#4ddcff", [/\bh[._]?265\b/i, /\bh[._-]?265\b/i]),
  tag("x265", "x265", "#4ddcff", [word("x265"), /\bx[._-]?265\b/i]),
  tag("HEVC", "hevc", "#4ddcff", [word("hevc"), word("h265")]),
  tag("H.264", "h-264", "#2189ff", [/\bh[._]?264\b/i, /\bh[._-]?264\b/i]),
  tag("x264", "x264", "#2189ff", [word("x264"), /\bx[._-]?264\b/i]),
  tag("AVC", "avc", "#2189ff", [word("avc"), word("h264")]),
  tag("AV1", "av1", "#4ddcff", [word("av1")]),
  tag("VP9", "vp9", "#4ddcff", [word("vp9")]),
  tag("VP8", "vp8", "#9aa8ff", [word("vp8")]),
  tag("XviD", "xvid", "#9aa8ff", [word("xvid")]),
  tag("DivX", "divx", "#9aa8ff", [word("divx")]),
  tag("MPEG-2", "mpeg-2", "#9aa8ff", [word("mpeg2"), /\bmpeg[-_. ]?2\b/i]),
  tag("MPEG-4", "mpeg-4", "#9aa8ff", [word("mpeg4"), /\bmpeg[-_. ]?4\b/i]),
  // Audio
  tag("DDP5.1", "ddp5-1", "#ffc86b", [word("ddp5.1"), /\bddp[-_. ]?5[._-]1\b/i, /\bddp51\b/i]),
  tag("DD5.1", "dd5-1", "#ffc86b", [word("dd5.1"), /\bdd[-_. ]?5[._-]1\b/i, /\bdd51\b/i]),
  tag("DTS-HD", "dts-hd", "#ffc86b", [word("dts-hd"), word("dtshd"), /\bdts[-_. ]hd\b/i, /\bdts[-_. ]hd[-_. ]ma\b/i]),
  tag("DTS", "dts", "#ffc86b", [word("dts")]),
  tag("TrueHD", "truehd", "#ffc86b", [word("truehd"), /\btrue[-_. ]hd\b/i]),
  tag("Atmos", "atmos", "#ffc86b", [word("atmos"), /\bdolby[-_. ]atmos\b/i]),
  tag("E-AC3", "e-ac3", "#ffc86b", [word("eac3"), word("e-ac3"), /\be[-_. ]ac3\b/i]),
  tag("AC3", "ac3", "#ffc86b", [word("ac3")]),
  tag("AAC", "aac", "#2189ff", [word("aac"), /\baac[-_. ]?\d(?:[._-]\d)?\b/i]),
  tag("FLAC", "flac", "#4ddcff", [word("flac")]),
  tag("Opus", "opus", "#4ddcff", [word("opus")]),
  tag("MP3", "mp3", "#9aa8ff", [word("mp3")]),
  tag("PCM", "pcm", "#4ddcff", [word("pcm")]),
  // Release + multilingual
  tag("MULTi", "multi", "#ff4f78", [word("multi"), word("multilingual"), /\bmulti[-_. ]audio\b/i, /\bmulti[-_. ]language\b/i]),
  tag("Dual Audio", "dual-audio", "#ff4f78", [word("dual"), /\bdual[-_. ]audio\b/i, /\bdualaudio\b/i]),
  tag("Extended", "extended", "#ffc86b", [word("extended"), word("ext")]),
  tag("Unrated", "unrated", "#ff4f78", [word("unrated"), word("uncut"), word("uncensored")]),
  tag("Remastered", "remastered", "#ffc86b", [word("remastered"), word("remaster"), /\bdigital[-_. ]remaster\b/i]),
  tag("Proper", "proper", "#4ddcff", [word("proper")]),
  tag("Repack", "repack", "#4ddcff", [word("repack"), word("repk")]),
  tag("Director's Cut", "directors-cut", "#ffc86b", [/\bdirector'?s[-_. ]cut\b/i, word("directorscut")]),
  tag("Criterion", "criterion", "#ffc86b", [word("criterion"), /\bcriterion[-_. ]collection\b/i]),
  tag("IMAX", "imax", "#4ddcff", [word("imax")]),
  tag("3D", "3d", "#ff4f78", [word("3d"), word("sbs"), word("hsbs"), word("hou")]),
  tag("Hardsub", "hardsub", "#ff4f78", [word("hc"), word("hardsub"), word("hardcoded")]),
];

export function detectSourceQualityTags(rawValues: Array<string | null | undefined>): SourceQualityTag[] {
  const raw = rawValues.filter((value): value is string => Boolean(value?.trim())).join(" ");
  const normalized = raw.replace(/[._[\]()]+/g, " ").replace(/-/g, " ");
  if (!raw.trim()) return [];

  return SOURCE_QUALITY_TAGS.filter((quality) =>
    quality.patterns.some((pattern) => pattern.test(raw) || pattern.test(normalized)),
  );
}

export function qualityBadgeImageUrl(origin: string, quality: SourceQualityTag): string {
  return `${origin.replace(/\/$/, "")}/brand/badges/${quality.slug}-glow.png`;
}
