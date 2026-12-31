import type { LanguageId } from '../types/music';

const YT_ID_EXACT_RE = /^[a-zA-Z0-9_-]{11}$/;
const YT_ID_URL_PATTERNS = [
  /ytimg\.com\/vi(?:_webp)?\/([a-zA-Z0-9_-]{11})/i,
  /[?&]v=([a-zA-Z0-9_-]{11})/i,
  /youtu\.be\/([a-zA-Z0-9_-]{11})/i,
  /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/i,
  /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/i,
  /^yt-([a-zA-Z0-9_-]{11})$/i,
];

/**
 * Extracts a canonical 11-character YouTube videoId from a raw ID, track ID (`yt-...`),
 * thumbnail URL, or watch/share URL.
 */
export function extractYouTubeVideoId(input?: string | null): string | null {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (YT_ID_EXACT_RE.test(trimmed)) return trimmed;
  for (const rx of YT_ID_URL_PATTERNS) {
    const m = rx.exec(trimmed);
    if (m?.[1] && YT_ID_EXACT_RE.test(m[1])) return m[1];
  }
  return null;
}

/**
 * Returns ultra-sharp YouTube cover candidates ordered from 4K/HD down to safe HQ fallback.
 * Never returns default.jpg or mqdefault.jpg.
 */
export function getYouTubeCoverCandidates(
  videoIdOrUrl?: string | null,
  fallbackSrc?: string | null
): string[] {
  const id = extractYouTubeVideoId(videoIdOrUrl) || extractYouTubeVideoId(fallbackSrc);
  if (id) {
    return [
      `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
      `https://i.ytimg.com/vi/${id}/sddefault.jpg`,
      `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    ];
  }
  if (fallbackSrc && typeof fallbackSrc === 'string') {
    return [fallbackSrc];
  }
  return [];
}

/**
 * Strips YouTube title clutter like `(From "...")`, `[From "..."]`, `| Official Video`,
 * `4K`, `8K`, `Lyrical`, `Full Video Song`, etc., so titles stay crisp like Apple Music / Spotify.
 */
export function cleanSongTitle(rawTitle?: string | null): string {
  if (!rawTitle || typeof rawTitle !== 'string') return '';
  let s = rawTitle
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/^@[a-zA-Z0-9._-]+\s*[-–—:|]\s*/g, '')
    .trim();

  // Drop pipe-delimited trailing noise (keep the main song title on the left)
  const pipeIdx = s.indexOf('|');
  if (pipeIdx > 2) {
    s = s.slice(0, pipeIdx).trim();
  }

  // Remove bracketed/parenthetical YouTube metadata clutter
  s = s.replace(/\s*\(\s*(?:from\b|official\b|lyrical?\b|full\s+video|full\s+audio|full\s+song|video\s+song|audio\s+song|music\s+video|hd\b|4k\b|8k\b|uhd\b|telugu\b|tamil\b|hindi\b|malayalam\b|kannada\b|punjabi\b|korean\b|english\b|ost\b|soundtrack\b|teaser\b|promo\b)[^)]*\)/gi, ' ');
  s = s.replace(/\s*\[\s*(?:from\b|official\b|lyrical?\b|full\s+video|full\s+audio|full\s+song|video\s+song|audio\s+song|music\s+video|hd\b|4k\b|8k\b|uhd\b|telugu\b|tamil\b|hindi\b|malayalam\b|kannada\b|punjabi\b|korean\b|english\b|ost\b|soundtrack\b|teaser\b|promo\b)[^\]]*\]/gi, ' ');

  // Remove trailing noise phrases after dash/hyphen
  s = s.replace(/\s*[-–—]\s*(?:official\s+(?:music\s+)?video|official\s+audio|official\s+lyrical?(?:\s+video)?|full\s+(?:hd\s+)?(?:4k\s+|8k\s+)?(?:video|audio)\s+song|full\s+song|video\s+song|audio\s+song|lyrical?\s+video|lyrical|4k\s*(?:video|song)?|8k\s*(?:video|song)?|hd\s*(?:video|song)?|music\s+video|motion\s+poster|promo|teaser|movie\s+song)\b.*$/gi, '');

  // Strip standalone inline clutter tokens
  s = s.replace(/\b(?:official\s+music\s+video|official\s+video|official\s+audio|full\s+video\s+song|full\s+audio\s+song|full\s+lyrical\s+video|lyrical\s+video|lyrical|music\s+video|video\s+song|audio\s+song|4k\s+video|8k\s+video|4k|8k|uhd)\b/gi, ' ');

  // Remove trailing orphaned dash/colon/slash/dot punctuation
  s = s
    .replace(/\s{2,}/g, ' ')
    .replace(/[\s\-–—:|/]+$/g, '')
    .replace(/^[\s\-–—:|/]+/g, '')
    .trim();

  return s || rawTitle.trim();
}

export const LANGUAGE_SCRIPT_REGEX: Record<Exclude<LanguageId, 'english'>, RegExp> = {
  telugu: /[\u0C00-\u0C7F]/,
  tamil: /[\u0B80-\u0BFF]/,
  hindi: /[\u0900-\u097F]/,
  malayalam: /[\u0D00-\u0D7F]/,
  kannada: /[\u0C80-\u0CFF]/,
  punjabi: /[\u0A00-\u0A7F]/,
  korean: /[\uAC00-\uD7AF]/,
};

const LANGUAGE_KEYWORD_RULES: Array<{ lang: LanguageId; rx: RegExp }> = [
  { lang: 'telugu', rx: /\b(telugu|tollywood|aditya\s*music|saregama\s*telugu|lahari\s*telugu|geetha\s*arts|mango\s*music|t-?series\s*telugu|sony\s*music\s*telugu|zee\s*music\s*telugu|mytri|mythri)\b/i },
  { lang: 'tamil', rx: /\b(tamil|kollywood|think\s*music|saregama\s*tamil|sun\s*tv|sun\s*music|ayngaran|divo|kjr|t-?series\s*tamil|sony\s*music\s*tamil|zee\s*music\s*tamil|star\s*music)\b/i },
  { lang: 'malayalam', rx: /\b(malayalam|mollywood|muzik247|satyam\s*audios|manorama\s*music|saregama\s*malayalam|t-?series\s*malayalam|sony\s*music\s*malayalam)\b/i },
  { lang: 'kannada', rx: /\b(kannada|sandalwood|anand\s*audio|lahari\s*music|jhankar\s*music|mrt\s*music|t-?series\s*kannada|saregama\s*kannada)\b/i },
  { lang: 'punjabi', rx: /\b(punjabi|speed\s*records|white\s*hill|humble\s*music|jass\s*records|brown\s*town|saregama\s*punjabi)\b/i },
  { lang: 'korean', rx: /\b(korean|k-?pop|hybe|jyp|smtown|yg\s*entertainment|bangtan|bts|blackpink)\b/i },
  { lang: 'hindi', rx: /\b(hindi|bollywood|yrf|yash\s*raj|t-?series|zee\s*music|saregama\s*music|tips\s*official|dharma|eros\s*now|sony\s*music\s*india)\b/i },
];

/**
 * Accurately detects a song's actual language from title, artist/channel, and album metadata
 * so pan-Indian songs (Telugu/Tamil/Hindi/Malayalam/Kannada) get exact same-language lyrics.
 */
export function detectSongLanguage(
  meta: { title?: string; artist?: string; album?: string; query?: string },
  fallback: LanguageId = 'hindi'
): LanguageId {
  const titleText = `${meta.title || ''} ${meta.album || ''}`;
  const fullText = `${meta.title || ''} ${meta.artist || ''} ${meta.album || ''} ${meta.query || ''}`;

  // 1. Highest confidence: native Unicode script in title or album
  for (const [lang, rx] of Object.entries(LANGUAGE_SCRIPT_REGEX) as Array<[Exclude<LanguageId, 'english'>, RegExp]>) {
    if (rx.test(titleText)) return lang;
  }

  // 2. Explicit language mention in song title / album (e.g., "(Telugu)" beats channel "T-Series")
  const explicitLangs: Array<{ lang: LanguageId; rx: RegExp }> = [
    { lang: 'telugu', rx: /\btelugu\b/i },
    { lang: 'tamil', rx: /\btamil\b/i },
    { lang: 'malayalam', rx: /\bmalayalam\b/i },
    { lang: 'kannada', rx: /\bkannada\b/i },
    { lang: 'punjabi', rx: /\bpunjabi\b/i },
    { lang: 'korean', rx: /\b(korean|k-?pop)\b/i },
    { lang: 'hindi', rx: /\bhindi\b/i },
    { lang: 'english', rx: /\benglish\b/i },
  ];
  for (const { lang, rx } of explicitLangs) {
    if (rx.test(titleText)) return lang;
  }

  // 3. Channel / label / query indicators
  for (const { lang, rx } of LANGUAGE_KEYWORD_RULES) {
    if (rx.test(fullText)) return lang;
  }

  // 4. Native script anywhere in full metadata
  for (const [lang, rx] of Object.entries(LANGUAGE_SCRIPT_REGEX) as Array<[Exclude<LanguageId, 'english'>, RegExp]>) {
    if (rx.test(fullText)) return lang;
  }

  return fallback;
}

/**
 * Returns true if the lyric sample contains a significant amount of a DIFFERENT non-Latin script
 * than the requested target language (e.g. Tamil lyrics returned for a Telugu song).
 */
export function hasWrongScriptForLanguage(sampleText: string, targetLang?: string): boolean {
  if (!sampleText || !targetLang) return false;
  const lang = targetLang.toLowerCase();
  if (lang === 'english') {
    return Object.values(LANGUAGE_SCRIPT_REGEX).some((rx) => {
      const matches = sampleText.match(new RegExp(rx.source, 'g'));
      return (matches?.length || 0) >= 6;
    });
  }
  const targetRx = LANGUAGE_SCRIPT_REGEX[lang as Exclude<LanguageId, 'english'>];
  if (!targetRx) return false;
  const targetCount = (sampleText.match(new RegExp(targetRx.source, 'g')) || []).length;
  for (const [otherLang, otherRx] of Object.entries(LANGUAGE_SCRIPT_REGEX)) {
    if (otherLang === lang) continue;
    const otherCount = (sampleText.match(new RegExp(otherRx.source, 'g')) || []).length;
    if (otherCount >= 6 && otherCount > targetCount) {
      return true;
    }
  }
  return false;
}

/**
 * Computes token overlap between the requested cleaned title and a candidate matched title
 * so unrelated songs (like matching "Neeli Meghamulalo" for "Gali Gali") are strictly rejected.
 */
export function titleTokenOverlap(requestedTitle: string, candidateTitle: string): number {
  const stripCredits = (str: string) =>
    cleanSongTitle(str)
      .replace(/\s*[\(\[]\s*(?:feat|ft|featuring|with|prod)\.?\b[^\)\]]*[\)\]]/gi, ' ')
      .replace(/\s+(?:feat|ft|featuring)\.?\s+.*$/gi, ' ');
  const tokenize = (str: string) =>
    stripCredits(str)
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2 && !['the', 'and', 'for', 'from', 'song', 'with', 'feat', 'official', 'telugu', 'tamil', 'hindi', 'malayalam', 'kannada'].includes(t));

  const reqTokens = Array.from(new Set(tokenize(requestedTitle)));
  const candTokens = new Set(tokenize(candidateTitle));
  if (reqTokens.length === 0 || candTokens.size === 0) return 0;
  let hits = 0;
  for (const tok of reqTokens) {
    if (candTokens.has(tok)) {
      hits += 1;
    } else {
      for (const ct of candTokens) {
        if (ct.length >= 4 && tok.length >= 4 && (ct.startsWith(tok) || tok.startsWith(ct))) {
          hits += 0.75;
          break;
        }
      }
    }
  }
  const reqCoverage = hits / reqTokens.length;
  const candCoverage = hits / candTokens.size;
  return reqCoverage < 0.5 ? 0 : reqCoverage * 0.65 + candCoverage * 0.35;
}
