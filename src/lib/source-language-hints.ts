export interface SourceLanguageHint {
  name: string;
  flagCode: string;
  flag: string;
  audio: boolean;
  subtitles: boolean;
}

interface LanguageAlias {
  name: string;
  flagCode: string;
  flag: string;
  patterns: RegExp[];
}

const LANGUAGE_ALIASES: LanguageAlias[] = [
  { name: "English", flagCode: "gb", flag: "🇬🇧", patterns: [/\b(?:eng|english|en)\b/i, /\ben[-_.](?:us|gb|in|au|ca)\b/i, /\benglish\b/i] },
  { name: "Hindi", flagCode: "in", flag: "🇮🇳", patterns: [/\b(?:hin|hindi|hi)\b/i, /\bhi[-_.]in\b/i] },
  { name: "Tamil", flagCode: "in", flag: "🇮🇳", patterns: [/\b(?:tam|tamil|ta)\b/i, /\bta[-_.]in\b/i] },
  { name: "Telugu", flagCode: "in", flag: "🇮🇳", patterns: [/\b(?:tel|telugu|te)\b/i, /\bte[-_.]in\b/i] },
  { name: "Malayalam", flagCode: "in", flag: "🇮🇳", patterns: [/\b(?:mal|malayalam|ml)\b/i, /\bml[-_.]in\b/i] },
  { name: "Kannada", flagCode: "in", flag: "🇮🇳", patterns: [/\b(?:kan|kannada|kn)\b/i, /\bkn[-_.]in\b/i] },
  { name: "Marathi", flagCode: "in", flag: "🇮🇳", patterns: [/\b(?:mar|marathi|mr)\b/i, /\bmr[-_.]in\b/i] },
  { name: "Bengali", flagCode: "in", flag: "🇮🇳", patterns: [/\b(?:ben|bengali|bn)\b/i, /\bbn[-_.]in\b/i] },
  { name: "Punjabi", flagCode: "in", flag: "🇮🇳", patterns: [/\b(?:pan|punjabi|pa)\b/i, /\bpa[-_.]in\b/i] },
  { name: "Gujarati", flagCode: "in", flag: "🇮🇳", patterns: [/\b(?:guj|gujarati|gu)\b/i, /\bgu[-_.]in\b/i] },
  { name: "Urdu", flagCode: "pk", flag: "🇵🇰", patterns: [/\b(?:urd|urdu|ur)\b/i, /\bur[-_.](?:pk|in)\b/i] },
  { name: "Spanish", flagCode: "es", flag: "🇪🇸", patterns: [/\b(?:spa|spanish|es)\b/i, /\bes[-_.](?:es|mx|us|419)\b/i, /\bcastellano\b/i] },
  { name: "French", flagCode: "fr", flag: "🇫🇷", patterns: [/\b(?:fre|fra|french|fr)\b/i, /\bfr[-_.](?:fr|ca)\b/i] },
  { name: "German", flagCode: "de", flag: "🇩🇪", patterns: [/\b(?:ger|deu|german|de)\b/i, /\bde[-_.](?:de|at|ch)\b/i] },
  { name: "Italian", flagCode: "it", flag: "🇮🇹", patterns: [/\b(?:ita|italian|it)\b/i, /\bit[-_.]it\b/i] },
  { name: "Portuguese", flagCode: "pt", flag: "🇵🇹", patterns: [/\b(?:por|portuguese|pt)\b/i, /\bpt[-_.](?:pt|br)\b/i] },
  { name: "Japanese", flagCode: "jp", flag: "🇯🇵", patterns: [/\b(?:jpn|japanese|ja)\b/i, /\bja[-_.]jp\b/i] },
  { name: "Korean", flagCode: "kr", flag: "🇰🇷", patterns: [/\b(?:kor|korean|ko)\b/i, /\bko[-_.]kr\b/i] },
  { name: "Chinese", flagCode: "cn", flag: "🇨🇳", patterns: [/\b(?:chi|zho|chinese|zh)\b/i, /\bzh[-_.](?:cn|tw|hk)\b/i] },
  { name: "Arabic", flagCode: "sa", flag: "🇸🇦", patterns: [/\b(?:ara|arabic|ar)\b/i] },
  { name: "Russian", flagCode: "ru", flag: "🇷🇺", patterns: [/\b(?:rus|russian|ru)\b/i, /\bru[-_.]ru\b/i] },
  { name: "Turkish", flagCode: "tr", flag: "🇹🇷", patterns: [/\b(?:tur|turkish|tr)\b/i, /\btr[-_.]tr\b/i] },
  { name: "Dutch", flagCode: "nl", flag: "🇳🇱", patterns: [/\b(?:dut|nld|dutch|nl)\b/i, /\bnl[-_.]nl\b/i] },
  { name: "Swedish", flagCode: "se", flag: "🇸🇪", patterns: [/\b(?:swe|swedish|sv)\b/i, /\bsv[-_.]se\b/i] },
  { name: "Polish", flagCode: "pl", flag: "🇵🇱", patterns: [/\b(?:pol|polish|pl)\b/i, /\bpl[-_.]pl\b/i] },
];

const MULTI_AUDIO_RE = /\b(?:multi(?:[-_. ]?(?:audio|lang|language|dub))?|multilingual|dual(?:[-_. ]?audio)?|dual|multi)\b/i;
const SUBTITLE_RE = /\b(?:subs?|subtitles?|subtitle|esubs?|hc|captions?|srt|vtt|multi[-_. ]?subs?|multisubs?)\b/i;
const MULTI_SUBTITLE_RE = /\b(?:multi[-_. ]?subs?|multisubs?|multi[-_. ]?subtitles?)\b/i;

function tokens(value: string): string {
  return value.replace(/[._[\]()]+/g, " ").replace(/-/g, " ");
}

export function detectReleaseLanguageHints(rawValues: Array<string | null | undefined>): {
  audioLanguages: string[];
  subtitleLanguages: string[];
  hasSubtitleTag: boolean;
  hasMultiAudioTag: boolean;
  hasMultiSubtitleTag: boolean;
} {
  const raw = rawValues.filter((value): value is string => Boolean(value?.trim())).join(" ");
  const normalized = tokens(raw);
  const audio = new Set<string>();
  const subtitles = new Set<string>();

  for (const language of LANGUAGE_ALIASES) {
    if (language.patterns.some((pattern) => pattern.test(raw) || pattern.test(normalized))) {
      audio.add(language.name);
    }
  }

  if (MULTI_AUDIO_RE.test(raw) || MULTI_AUDIO_RE.test(normalized)) audio.add("Multi-language");
  const hasMultiSubtitleTag = MULTI_SUBTITLE_RE.test(raw) || MULTI_SUBTITLE_RE.test(normalized);
  if (hasMultiSubtitleTag) subtitles.add("Multi-language");

  return {
    audioLanguages: [...audio].sort(),
    subtitleLanguages: [...subtitles].sort(),
    hasSubtitleTag: SUBTITLE_RE.test(raw) || SUBTITLE_RE.test(normalized),
    hasMultiAudioTag: MULTI_AUDIO_RE.test(raw) || MULTI_AUDIO_RE.test(normalized),
    hasMultiSubtitleTag,
  };
}

export function languageFlagUrl(language: string): string | null {
  if (language === "Multi-language") return "https://flagcdn.com/w40/un.png";
  const alias = LANGUAGE_ALIASES.find((item) => item.name === language);
  return alias ? `https://flagcdn.com/w40/${alias.flagCode}.png` : null;
}

export function languageFlag(language: string): string {
  if (language === "Multi-language") return "🌐";
  return LANGUAGE_ALIASES.find((item) => item.name === language)?.flag ?? "🌐";
}
