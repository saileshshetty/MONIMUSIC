import 'dotenv/config';
import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer } from 'ws';
import { GoogleGenAI, Modality, type LiveServerMessage } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared server-side Gemini clients (API key stays strictly in process.env)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Dedicated v1beta client for Gemini Live API (gemini-4-live-translate)
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Simple bounded in-memory caches to protect YouTube quota, LRCLIB & Gemini calls
interface CacheEntry {
  expiresAt: number;
  payload: unknown;
}
const searchCache = new Map<string, CacheEntry>();
const resolveCache = new Map<string, CacheEntry>();
const lyricsCache = new Map<string, CacheEntry>();
const enrichCache = new Map<string, CacheEntry>();
const YT_CACHE_TTL_MS = 20 * 60 * 1000;
const RESOLVE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const LYRICS_CACHE_TTL_MS = 60 * 60 * 1000;
const ENRICH_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 180;
const modelCooldownUntil = new Map<string, number>();

function isRateLimitError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as {
    status?: number;
    statusCode?: number;
    code?: string | number;
    message?: string;
    body?: string;
  };
  if (
    e.status === 429 ||
    e.statusCode === 429 ||
    e.code === 429 ||
    e.code === 'too_many_requests' ||
    e.code === 'RESOURCE_EXHAUSTED'
  ) {
    return true;
  }
  const text = `${e.message || ''} ${e.body || ''}`.toLowerCase();
  return (
    text.includes('429') ||
    text.includes('rate limit') ||
    text.includes('too_many_requests') ||
    text.includes('resource_exhausted') ||
    text.includes('quota')
  );
}

function isModelNotFoundError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { status?: number; statusCode?: number; message?: string };
  if (e.status === 404 || e.statusCode === 404) return true;
  return `${e.message || ''}`.toLowerCase().includes('not found');
}

function parseRetryAfterMs(err: unknown): number {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const hmsMatch = /retry in\s+(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/i.exec(msg);
  if (hmsMatch && (hmsMatch[1] || hmsMatch[2] || hmsMatch[3])) {
    const totalSec =
      Number(hmsMatch[1] || 0) * 3600 +
      Number(hmsMatch[2] || 0) * 60 +
      Number(hmsMatch[3] || 0);
    if (totalSec > 0) return Math.min(Math.max(totalSec * 1000, 30_000), 10 * 60 * 1000);
  }
  return 2 * 60 * 1000;
}

function setBoundedCache(cache: Map<string, CacheEntry>, key: string, payload: unknown, ttlMs: number) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(key, { expiresAt: Date.now() + ttlMs, payload });
}

const ALLOWED_LANGUAGES = new Set([
  'tamil',
  'telugu',
  'hindi',
  'malayalam',
  'kannada',
  'punjabi',
  'english',
  'korean',
]);

const COMPILATION_PATTERN =
  /\b(jukebox|non[- ]?stop|full\s+album|all\s+songs|back\s+to\s+back|mashup|hits\s+vol|vol\s*[-.]?\s*\d+|top\s+\d+|mega\s+hit|superhit\s+collection|evergreen\s+hits|best\s+of|1\s*hour|2\s*hour|\d+\s*min|audio\s+jukebox|video\s+jukebox|playlist\s+mix|lo-?fi\s+mix|continuous\s+play|compilation|all\s+time\s+hits|golden\s+hits|movie\s+all\s+songs)\b/i;

function isCompilationOrJukebox(title: string, durationSec: number): boolean {
  if (durationSec > 600) return true; // strictly reject > 10-min combined videos
  if (durationSec < 35) return true; // reject teasers/shorts
  return COMPILATION_PATTERN.test(title);
}

function parseIsoDuration(iso: string): number {
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso || '');
  if (!match) return 225;
  const h = Number(match[1] || 0);
  const m = Number(match[2] || 0);
  const s = Number(match[3] || 0);
  return Math.max(15, h * 3600 + m * 60 + s);
}

function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function cleanVideoTitle(raw: string): string {
  let s = decodeHtmlEntities(raw)
    .replace(/^@[a-zA-Z0-9._-]+\s*[-–—:|]\s*/g, '')
    .trim();
  const pipeIdx = s.indexOf('|');
  if (pipeIdx > 2) s = s.slice(0, pipeIdx).trim();
  s = s.replace(/\s*\(\s*(?:from\b|official\b|lyrical?\b|full\s+video|full\s+audio|full\s+song|video\s+song|audio\s+song|music\s+video|hd\b|4k\b|8k\b|uhd\b|telugu\b|tamil\b|hindi\b|malayalam\b|kannada\b|punjabi\b|korean\b|english\b|ost\b|soundtrack\b|teaser\b|promo\b)[^)]*\)/gi, ' ');
  s = s.replace(/\s*\[\s*(?:from\b|official\b|lyrical?\b|full\s+video|full\s+audio|full\s+song|video\s+song|audio\s+song|music\s+video|hd\b|4k\b|8k\b|uhd\b|telugu\b|tamil\b|hindi\b|malayalam\b|kannada\b|punjabi\b|korean\b|english\b|ost\b|soundtrack\b|teaser\b|promo\b)[^\]]*\]/gi, ' ');
  s = s.replace(/\s*[-–—]\s*(?:official\s+(?:music\s+)?video|official\s+audio|official\s+lyrical?(?:\s+video)?|full\s+(?:hd\s+)?(?:4k\s+|8k\s+)?(?:video|audio)\s+song|full\s+song|video\s+song|audio\s+song|lyrical?\s+video|lyrical|4k\s*(?:video|song)?|8k\s*(?:video|song)?|hd\s*(?:video|song)?|music\s+video|motion\s+poster|promo|teaser|movie\s+song)\b.*$/gi, '');
  s = s.replace(/\b(?:official\s+music\s+video|official\s+video|official\s+audio|full\s+video\s+song|full\s+audio\s+song|full\s+lyrical\s+video|lyrical\s+video|lyrical|music\s+video|video\s+song|audio\s+song|4k\s+video|8k\s+video|4k|8k|uhd)\b/gi, ' ');
  return s.replace(/\s{2,}/g, ' ').replace(/[\s\-–—:|/]+$/g, '').replace(/^[\s\-–—:|/]+/g, '').trim() || decodeHtmlEntities(raw).trim();
}

const SRV_SCRIPT_RX: Record<string, RegExp> = {
  telugu: /[\u0C00-\u0C7F]/,
  tamil: /[\u0B80-\u0BFF]/,
  hindi: /[\u0900-\u097F]/,
  malayalam: /[\u0D00-\u0D7F]/,
  kannada: /[\u0C80-\u0CFF]/,
  punjabi: /[\u0A00-\u0A7F]/,
  korean: /[\uAC00-\uD7AF]/,
};

function detectServerLanguage(
  meta: { title?: string; artist?: string; album?: string; query?: string },
  fallback = 'hindi'
): string {
  const titleText = `${meta.title || ''} ${meta.album || ''}`;
  const fullText = `${meta.title || ''} ${meta.artist || ''} ${meta.album || ''} ${meta.query || ''}`;

  for (const [lang, rx] of Object.entries(SRV_SCRIPT_RX)) {
    if (rx.test(titleText)) return lang;
  }

  const explicit: Array<[string, RegExp]> = [
    ['telugu', /\btelugu\b/i],
    ['tamil', /\btamil\b/i],
    ['malayalam', /\bmalayalam\b/i],
    ['kannada', /\bkannada\b/i],
    ['punjabi', /\bpunjabi\b/i],
    ['korean', /\b(korean|k-?pop)\b/i],
    ['hindi', /\bhindi\b/i],
    ['english', /\benglish\b/i],
  ];
  for (const [lang, rx] of explicit) {
    if (rx.test(titleText)) return lang;
  }

  const labelRules: Array<[string, RegExp]> = [
    ['telugu', /\b(tollywood|aditya\s*music|saregama\s*telugu|lahari\s*telugu|geetha\s*arts|mango\s*music|t-?series\s*telugu|sony\s*music\s*telugu|zee\s*music\s*telugu|mythri)\b/i],
    ['tamil', /\b(kollywood|think\s*music|saregama\s*tamil|sun\s*tv|sun\s*music|ayngaran|divo|kjr|t-?series\s*tamil|sony\s*music\s*tamil|zee\s*music\s*tamil|star\s*music)\b/i],
    ['malayalam', /\b(mollywood|muzik247|satyam\s*audios|manorama\s*music|saregama\s*malayalam|t-?series\s*malayalam|sony\s*music\s*malayalam)\b/i],
    ['kannada', /\b(sandalwood|anand\s*audio|lahari\s*music|jhankar\s*music|mrt\s*music|t-?series\s*kannada|saregama\s*kannada)\b/i],
    ['punjabi', /\b(speed\s*records|white\s*hill|humble\s*music|jass\s*records|saregama\s*punjabi)\b/i],
    ['korean', /\b(k-?pop|hybe|jyp|smtown|yg\s*entertainment|bts|blackpink)\b/i],
    ['hindi', /\b(bollywood|yrf|yash\s*raj|zee\s*music|tips\s*official|dharma|eros\s*now)\b/i],
  ];
  for (const [lang, rx] of labelRules) {
    if (rx.test(fullText)) return lang;
  }

  for (const [lang, rx] of Object.entries(SRV_SCRIPT_RX)) {
    if (rx.test(fullText)) return lang;
  }

  return ALLOWED_LANGUAGES.has(fallback) ? fallback : 'hindi';
}

function hasWrongScriptServer(sampleText: string, targetLang: string): boolean {
  if (!sampleText || !targetLang) return false;
  if (targetLang === 'english') {
    return Object.values(SRV_SCRIPT_RX).some((rx) => (sampleText.match(new RegExp(rx.source, 'g')) || []).length >= 6);
  }
  const targetRx = SRV_SCRIPT_RX[targetLang];
  if (!targetRx) return false;
  const targetCount = (sampleText.match(new RegExp(targetRx.source, 'g')) || []).length;
  for (const [otherLang, otherRx] of Object.entries(SRV_SCRIPT_RX)) {
    if (otherLang === targetLang) continue;
    const otherCount = (sampleText.match(new RegExp(otherRx.source, 'g')) || []).length;
    if (otherCount >= 6 && otherCount > targetCount) return true;
  }
  return false;
}

function titleTokenOverlapServer(requestedTitle: string, candidateTitle: string): number {
  const stop = new Set(['the', 'and', 'for', 'from', 'song', 'with', 'feat', 'official', 'telugu', 'tamil', 'hindi', 'malayalam', 'kannada', 'punjabi', 'korean', 'english', 'version', 'audio', 'video']);
  const stripCredits = (str: string) =>
    cleanVideoTitle(str)
      .replace(/\s*[\(\[]\s*(?:feat|ft|featuring|with|prod)\.?\b[^\)\]]*[\)\]]/gi, ' ')
      .replace(/\s+(?:feat|ft|featuring)\.?\s+.*$/gi, ' ');
  const tokenize = (str: string) =>
    stripCredits(str)
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2 && !stop.has(t));
  const req = Array.from(new Set(tokenize(requestedTitle)));
  const cand = new Set(tokenize(candidateTitle));
  if (req.length === 0 || cand.size === 0) return 0;
  let hits = 0;
  for (const tok of req) {
    if (cand.has(tok)) {
      hits += 1;
    } else {
      for (const ct of cand) {
        if (ct.length >= 4 && tok.length >= 4 && (ct.startsWith(tok) || tok.startsWith(ct))) {
          hits += 0.75;
          break;
        }
      }
    }
  }
  const reqCoverage = hits / req.length;
  const candCoverage = hits / cand.size;
  return reqCoverage < 0.5 ? 0 : (reqCoverage * 0.65 + candCoverage * 0.35);
}

function extractMovieAlbumHint(rawTitle: string): string | null {
  const decoded = decodeHtmlEntities(rawTitle);
  const fromMatch = decoded.match(/\bfrom\s+["'“”]([^"'“”]{2,48})["'“”]/i);
  if (fromMatch) return fromMatch[1].trim();
  const pipeParts = decoded.split('|').map((s) => s.trim()).filter(Boolean);
  if (pipeParts.length >= 2) {
    const candidate = pipeParts[1].replace(/\b(Official|Video|Audio|Lyric|Song|Songs|Tamil|Telugu|Hindi|Malayalam|Kannada|4K|HD)\b/gi, '').trim();
    if (candidate.length >= 2 && candidate.length <= 42) return candidate;
  }
  return null;
}

function classifySongType(title: string, description: string, requestedType: string): 'cinema' | 'album' {
  if (requestedType === 'cinema') return 'cinema';
  if (requestedType === 'album') return 'album';
  const hay = `${title} ${description}`.toLowerCase();
  if (
    hay.includes('from "') ||
    hay.includes("from '") ||
    hay.includes('ost') ||
    hay.includes('soundtrack') ||
    hay.includes('original motion picture') ||
    hay.includes('movie') ||
    hay.includes('film') ||
    hay.includes('lyrical') ||
    hay.includes('video song')
  ) {
    return 'cinema';
  }
  return 'album';
}

const LABEL_CHANNEL_PATTERN =
  /\b(t-?series|saregama|sony\s*music|think\s*music|divo|aditya\s*music|lahari|junglee|zee\s*music|yrf|yash\s*raj|tips|muzik247|vevo|sun\s*tv|speed\s*records|dharma|hombale|geetha|eros|times\s*music|anand\s*audio|mango\s*music|star\s*music|ayngaran|kjr|tseries|topic|official|records|entertainment|music\s*india|music\s*south|telugu|tamil|hindi)\b/i;

function isRecordLabelChannel(name: string): boolean {
  return !name || LABEL_CHANNEL_PATTERN.test(name);
}

/**
 * Aggressively strips YouTube video noise (@handles, movie prefixes, "Video Song",
 * "Music Video", "4K", language tags) so LRCLIB matches the real song title.
 */
function cleanLyricsQuery(rawTitle: string): string {
  let s = decodeHtmlEntities(rawTitle)
    .replace(/^@[a-zA-Z0-9._-]+\s*[-–—:|]\s*/g, '')
    .replace(/\s*\|\s*.+$/, '')
    .replace(/\s*\([^)]*\)/g, ' ')
    .replace(/\s*\[[^\]]*\]/g, ' ')
    .replace(/^[A-Z0-9\s]{2,18}:\s+/, '')
    .replace(/\b(8K|4K|HD|UHD|Full|Official|Lyrical?|Video|Audio|Music|Song|Songs|Version|Theme|OST|Tamil|Telugu|Hindi|Malayalam|Kannada|Punjabi|Korean|English|From|Feat|Ft\.?|Remix|Reprise)\b/gi, ' ')
    .replace(/\s*[-–—:]\s*$/g, '')
    .replace(/^\s*[-–—:]\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  // If title still contains "Movie - Song", prefer the right side only when right side is substantive
  if (s.includes(' - ')) {
    const parts = s.split(' - ').map((p) => p.trim()).filter((p) => p.length >= 3);
    if (parts.length >= 2) {
      s = parts[parts.length - 1];
    }
  }
  return s.trim() || rawTitle.trim();
}

function getBorderlessThumbnail(
  thumbnails?: { high?: { url?: string }; medium?: { url?: string }; default?: { url?: string } },
  videoId?: string
): string {
  if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    return `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;
  }
  const fallback = thumbnails?.high?.url || thumbnails?.medium?.url || thumbnails?.default?.url || '';
  const vidMatch = fallback.match(/ytimg\.com\/vi(?:_webp)?\/([a-zA-Z0-9_-]{11})/i);
  if (vidMatch?.[1]) {
    return `https://i.ytimg.com/vi/${vidMatch[1]}/maxresdefault.jpg`;
  }
  return fallback;
}

function parseLrcToLines(lrc: string): { time: number; text: string }[] {
  const out: { time: number; text: string }[] = [];
  let offsetSec = 0;
  const offsetMatch = /\[offset:\s*([+-]?\d+)\s*\]/i.exec(lrc);
  if (offsetMatch) {
    offsetSec = Number(offsetMatch[1]) / 1000;
  }
  for (const rawLine of lrc.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    // Skip pure metadata tags like [ar:...], [ti:...], [al:...], [length:...]
    if (/^\[(?:ar|ti|al|au|by|length|offset|re|ve):/i.test(trimmed)) continue;
    // Support multi-timestamp lines like [00:12.00][01:45.20]Chorus line
    const tags: number[] = [];
    const tagRegex = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
    let m: RegExpExecArray | null;
    while ((m = tagRegex.exec(trimmed)) !== null) {
      const min = Number(m[1]);
      const sec = Number(m[2]);
      const msPart = m[3] ? Number(m[3].padEnd(3, '0')) / 1000 : 0;
      const t = min * 60 + sec + msPart + offsetSec;
      if (Number.isFinite(t) && t >= 0) tags.push(Number(t.toFixed(2)));
    }
    const text = trimmed.replace(/\[\d{1,2}:\d{2}(?:[.:]\d{1,3})?\]/g, '').trim();
    if (!text || tags.length === 0) continue;
    for (const t of tags) {
      out.push({ time: t, text });
    }
  }
  return out.sort((a, b) => a.time - b.time);
}

function timedPlainLyrics(plain: string, durationSec: number): { time: number; text: string }[] {
  const lines = plain
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const usableDur = Math.max(60, durationSec - 12);
  const step = usableDur / lines.length;
  return lines.map((text, idx) => ({
    time: Number((4 + idx * step).toFixed(2)),
    text,
  }));
}

function getYouTubeKey(): string {
  const key = (process.env.YOUTUBE_API_KEY || '').trim();
  if (!key || key === 'MY_YOUTUBE_API_KEY') return '';
  return key;
}

interface NormalizedSong {
  videoId: string;
  title: string;
  artistName: string;
  albumTitle: string;
  thumbnail: string;
  duration: number;
  year: number;
  language: string;
  category: 'cinema' | 'album';
  plays: string;
}

interface NormalizedMovieAlbum {
  id: string;
  playlistId?: string;
  title: string;
  artistName: string;
  thumbnail: string;
  year: number;
  language: string;
  type: 'Soundtrack' | 'Album' | 'Playlist';
  tracks: NormalizedSong[];
}

async function fetchDurationsMap(videoIds: string[], apiKey: string): Promise<Map<string, { duration: number; views: number }>> {
  const map = new Map<string, { duration: number; views: number }>();
  if (videoIds.length === 0) return map;
  const uniqueIds = Array.from(new Set(videoIds)).slice(0, 50);
  const videosUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
  videosUrl.searchParams.set('part', 'contentDetails,statistics');
  videosUrl.searchParams.set('id', uniqueIds.join(','));
  videosUrl.searchParams.set('key', apiKey);
  try {
    const durResp = await fetch(videosUrl.toString(), { signal: AbortSignal.timeout(7000) });
    if (!durResp.ok) return map;
    const durJson = (await durResp.json()) as {
      items?: Array<{
        id?: string;
        contentDetails?: { duration?: string };
        statistics?: { viewCount?: string };
      }>;
    };
    for (const d of durJson.items || []) {
      if (d.id && d.contentDetails?.duration) {
        map.set(d.id, {
          duration: parseIsoDuration(d.contentDetails.duration),
          views: Number(d.statistics?.viewCount || 0),
        });
      }
    }
  } catch {
    // Non-fatal fallback
  }
  return map;
}

function formatViews(views: number): string {
  if (!Number.isFinite(views) || views <= 0) return 'YouTube Official';
  if (views >= 1_000_000_000) return `${(views / 1_000_000_000).toFixed(1)}B`;
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1)}M`;
  if (views >= 1_000) return `${Math.round(views / 1_000)}K`;
  return String(views);
}

async function fetchPlaylistTracks(
  playlistId: string,
  playlistTitle: string,
  lang: string,
  apiKey: string,
  maxItems = 15
): Promise<NormalizedSong[]> {
  try {
    const plUrl = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
    plUrl.searchParams.set('part', 'snippet');
    plUrl.searchParams.set('playlistId', playlistId);
    plUrl.searchParams.set('maxResults', String(Math.max(1, Math.min(25, maxItems))));
    plUrl.searchParams.set('key', apiKey);
    const resp = await fetch(plUrl.toString(), { signal: AbortSignal.timeout(7000) });
    if (!resp.ok) return [];
    const json = (await resp.json()) as {
      items?: Array<{
        snippet?: {
          title?: string;
          description?: string;
          publishedAt?: string;
          videoOwnerChannelTitle?: string;
          channelTitle?: string;
          resourceId?: { videoId?: string };
          thumbnails?: { high?: { url?: string }; medium?: { url?: string }; default?: { url?: string } };
        };
      }>;
    };
    const raw = (json.items || []).filter(
      (i) => i.snippet?.resourceId?.videoId && i.snippet.title && i.snippet.title !== 'Deleted video' && i.snippet.title !== 'Private video'
    );
    const ids = raw.map((i) => i.snippet!.resourceId!.videoId!);
    const meta = await fetchDurationsMap(ids, apiKey);
    const songs: NormalizedSong[] = [];
    for (const item of raw) {
      const sn = item.snippet!;
      const vid = sn.resourceId!.videoId!;
      const rawTitle = sn.title || '';
      const info = meta.get(vid);
      const duration = info?.duration || 225;
      if (isCompilationOrJukebox(rawTitle, duration)) continue;
      const thumb = getBorderlessThumbnail(sn.thumbnails);
      const year = sn.publishedAt ? new Date(sn.publishedAt).getFullYear() : 2025;
      songs.push({
        videoId: vid,
        title: cleanVideoTitle(rawTitle),
        artistName: (sn.videoOwnerChannelTitle || sn.channelTitle || 'Official Music').replace(/\s*-\s*Topic$/i, '').trim(),
        albumTitle: cleanVideoTitle(playlistTitle),
        thumbnail: thumb.startsWith('https://') ? thumb : '',
        duration,
        year: Number.isFinite(year) ? year : 2025,
        language: lang,
        category: classifySongType(rawTitle, sn.description || '', 'cinema'),
        plays: formatViews(info?.views || 0),
      });
    }
    return songs;
  } catch {
    return [];
  }
}

async function searchIndividualVideos(
  query: string,
  lang: string,
  songType: string,
  maxResults: number,
  apiKey: string
): Promise<{ items: NormalizedSong[]; apiError?: string }> {
  const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search');
  searchUrl.searchParams.set('part', 'snippet');
  searchUrl.searchParams.set('type', 'video');
  searchUrl.searchParams.set('videoCategoryId', '10');
  searchUrl.searchParams.set('maxResults', String(Math.min(25, maxResults + 10)));
  searchUrl.searchParams.set('q', query);
  searchUrl.searchParams.set('key', apiKey);

  const searchResp = await fetch(searchUrl.toString(), { signal: AbortSignal.timeout(8000) });
  if (!searchResp.ok) {
    let apiError = `YouTube API returned HTTP ${searchResp.status}`;
    try {
      const errJson = (await searchResp.json()) as { error?: { message?: string; errors?: Array<{ reason?: string }> } };
      const reason = errJson.error?.errors?.[0]?.reason || '';
      const message = errJson.error?.message || '';
      if (reason === 'quotaExceeded' || /quota\s+exceeded|search\s+queries\s+per\s+day/i.test(message)) {
        apiError = 'YOUTUBE_QUOTA_FALLBACK';
      } else if (message) {
        apiError = message;
      }
    } catch {
      // keep default
    }
    return { items: [], apiError };
  }

  const searchJson = (await searchResp.json()) as {
    items?: Array<{
      id?: { videoId?: string };
      snippet?: {
        title?: string;
        channelTitle?: string;
        description?: string;
        publishedAt?: string;
        thumbnails?: { high?: { url?: string }; medium?: { url?: string }; default?: { url?: string } };
      };
    }>;
  };

  const rawItems = (searchJson.items || []).filter((item) => item.id?.videoId && item.snippet?.title);
  const videoIds = rawItems.map((i) => i.id!.videoId!);
  const metaMap = await fetchDurationsMap(videoIds, apiKey);

  const items: NormalizedSong[] = [];
  const seenTitles = new Set<string>();

  for (const item of rawItems) {
    const vid = item.id!.videoId!;
    const sn = item.snippet!;
    const rawTitle = sn.title || '';
    const info = metaMap.get(vid);
    const duration = info?.duration || 225;
    if (isCompilationOrJukebox(rawTitle, duration)) continue;

    const cleaned = cleanVideoTitle(rawTitle);
    const normKey = cleaned.toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (seenTitles.has(normKey)) continue;
    seenTitles.add(normKey);

    const thumb = getBorderlessThumbnail(sn.thumbnails);
    const year = sn.publishedAt ? new Date(sn.publishedAt).getFullYear() : 2025;
    const movieHint = extractMovieAlbumHint(rawTitle);
    const category = classifySongType(rawTitle, sn.description || '', songType);

    items.push({
      videoId: vid,
      title: cleaned,
      artistName: (sn.channelTitle || 'Official Music').replace(/\s*-\s*Topic$/i, '').trim(),
      albumTitle: movieHint || (category === 'cinema' ? 'Cinema Soundtrack' : 'Official Album'),
      thumbnail: thumb.startsWith('https://') ? thumb : '',
      duration,
      year: Number.isFinite(year) ? year : 2025,
      language: lang,
      category,
      plays: formatViews(info?.views || 0),
    });

    if (items.length >= maxResults) break;
  }

  return { items };
}

async function searchOfficialPlaylists(query: string, maxResults: number, apiKey: string) {
  const url = new URL('https://www.googleapis.com/youtube/v3/search');
  url.searchParams.set('part', 'snippet');
  url.searchParams.set('type', 'playlist');
  url.searchParams.set('safeSearch', 'strict');
  url.searchParams.set('maxResults', String(Math.min(5, maxResults)));
  url.searchParams.set('q', query);
  url.searchParams.set('key', apiKey);
  try {
    const resp = await fetch(url.toString(), { signal: AbortSignal.timeout(7000) });
    if (!resp.ok) return [];
    const json = (await resp.json()) as {
      items?: Array<{
        id?: { playlistId?: string };
        snippet?: {
          title?: string;
          channelTitle?: string;
          publishedAt?: string;
          thumbnails?: { high?: { url?: string }; medium?: { url?: string }; default?: { url?: string } };
        };
      }>;
    };
    return (json.items || [])
      .filter((i) => i.id?.playlistId && i.snippet?.title)
      .map((i) => ({
        playlistId: i.id!.playlistId!,
        title: cleanVideoTitle(i.snippet!.title!),
        channelTitle: decodeHtmlEntities(i.snippet!.channelTitle || 'Official Playlist'),
        year: i.snippet!.publishedAt ? new Date(i.snippet!.publishedAt).getFullYear() : 2025,
        thumbnail: getBorderlessThumbnail(i.snippet!.thumbnails),
      }))
      .filter((p) => p.thumbnail.startsWith('https://'));
  } catch {
    return [];
  }
}

const PIPED_INSTANCES = [
  'https://pipedapi.kavin.rocks',
  'https://api.piped.private.coffee',
  'https://pipedapi.adminforge.de',
];

const INVIDIOUS_INSTANCES = [
  'https://inv.nadeko.net',
  'https://vid.puffyan.us',
  'https://yewtu.be',
  'https://invidious.nerdvpn.de',
];

function parseClockDuration(text: string): number {
  const parts = text
    .trim()
    .split(':')
    .map((n) => Number(n));
  if (parts.some((n) => !Number.isFinite(n))) return 225;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 225;
}

async function searchViaPipedOrInvidious(
  query: string,
  lang: string,
  songType: string,
  maxResults: number
): Promise<NormalizedSong[]> {
  // 1. Try public Piped API endpoints first
  for (const base of PIPED_INSTANCES) {
    try {
      const url = `${base}/search?q=${encodeURIComponent(query)}&filter=music_songs`;
      const resp = await fetch(url, {
        signal: AbortSignal.timeout(3000),
        headers: { 'User-Agent': 'Mozilla/5.0' },
      });
      if (!resp.ok) continue;
      const json = (await resp.json()) as {
        items?: Array<{
          url?: string;
          title?: string;
          uploaderName?: string;
          thumbnail?: string;
          duration?: number;
          views?: number;
        }>;
      };
      const out: NormalizedSong[] = [];
      for (const item of json.items || []) {
        const match = item.url?.match(/[?&]v=([A-Za-z0-9_-]{11})/);
        const vid = match?.[1];
        if (!vid || !item.title) continue;
        const duration = item.duration && item.duration > 0 ? Math.round(item.duration) : 225;
        if (isCompilationOrJukebox(item.title, duration)) continue;
        const cleaned = cleanVideoTitle(item.title);
        const category = classifySongType(item.title, '', songType);
        out.push({
          videoId: vid,
          title: cleaned,
          artistName: (item.uploaderName || 'Official Music').replace(/\s*-\s*Topic$/i, '').trim(),
          albumTitle: extractMovieAlbumHint(item.title) || (category === 'cinema' ? 'Cinema Soundtrack' : 'Official Album'),
          thumbnail: `https://i.ytimg.com/vi/${vid}/maxresdefault.jpg`,
          duration,
          year: 2025,
          language: detectServerLanguage({ title: item.title, artist: item.uploaderName }, lang),
          category,
          plays: formatViews(item.views || 0),
        });
        if (out.length >= maxResults) break;
      }
      if (out.length > 0) return out;
    } catch {
      // try next instance
    }
  }

  // 2. Try public Invidious API endpoints
  for (const base of INVIDIOUS_INSTANCES) {
    try {
      const url = `${base}/api/v1/search?q=${encodeURIComponent(query)}&type=video`;
      const resp = await fetch(url, {
        signal: AbortSignal.timeout(3000),
        headers: { 'User-Agent': 'Mozilla/5.0' },
      });
      if (!resp.ok) continue;
      const ctype = resp.headers.get('content-type') || '';
      if (!ctype.includes('json')) continue;
      const items = (await resp.json()) as Array<{
        videoId?: string;
        title?: string;
        author?: string;
        lengthSeconds?: number;
        viewCount?: number;
        videoThumbnails?: Array<{ url?: string }>;
      }>;
      if (!Array.isArray(items)) continue;
      const out: NormalizedSong[] = [];
      for (const item of items) {
        if (!item.videoId || !item.title) continue;
        const duration = item.lengthSeconds && item.lengthSeconds > 0 ? Math.round(item.lengthSeconds) : 225;
        if (isCompilationOrJukebox(item.title, duration)) continue;
        const cleaned = cleanVideoTitle(item.title);
        const category = classifySongType(item.title, '', songType);
        out.push({
          videoId: item.videoId,
          title: cleaned,
          artistName: (item.author || 'Official Music').replace(/\s*-\s*Topic$/i, '').trim(),
          albumTitle: extractMovieAlbumHint(item.title) || (category === 'cinema' ? 'Cinema Soundtrack' : 'Official Album'),
          thumbnail: `https://i.ytimg.com/vi/${item.videoId}/maxresdefault.jpg`,
          duration,
          year: 2025,
          language: detectServerLanguage({ title: item.title, artist: item.author }, lang),
          category,
          plays: formatViews(item.viewCount || 0),
        });
        if (out.length >= maxResults) break;
      }
      if (out.length > 0) return out;
    } catch {
      // try next instance
    }
  }

  return [];
}

async function searchViaYouTubeWeb(
  query: string,
  lang: string,
  songType: string,
  maxResults: number
): Promise<NormalizedSong[]> {
  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    const resp = await fetch(url, {
      signal: AbortSignal.timeout(7000),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (!resp.ok) return [];
    const html = await resp.text();
    const match = html.match(/var ytInitialData = (\{.+?\});<\/script>/);
    if (!match) return [];

    const data = JSON.parse(match[1]) as {
      contents?: {
        twoColumnSearchResultsRenderer?: {
          primaryContents?: {
            sectionListRenderer?: {
              contents?: Array<{
                itemSectionRenderer?: {
                  contents?: Array<{
                    videoRenderer?: {
                      videoId?: string;
                      title?: { runs?: Array<{ text?: string }> };
                      ownerText?: { runs?: Array<{ text?: string }> };
                      lengthText?: { simpleText?: string };
                      viewCountText?: { simpleText?: string };
                      thumbnail?: { thumbnails?: Array<{ url?: string }> };
                    };
                  }>;
                };
              }>;
            };
          };
        };
      };
    };

    const sections =
      data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
    const out: NormalizedSong[] = [];
    const seenIds = new Set<string>();
    const seenTitles = new Set<string>();

    for (const sec of sections) {
      for (const c of sec?.itemSectionRenderer?.contents || []) {
        const v = c.videoRenderer;
        if (!v?.videoId || seenIds.has(v.videoId)) continue;
        const rawTitle = (v.title?.runs || []).map((r) => r.text || '').join('').trim();
        if (!rawTitle) continue;
        const duration = v.lengthText?.simpleText ? parseClockDuration(v.lengthText.simpleText) : 225;
        if (isCompilationOrJukebox(rawTitle, duration)) continue;

        const cleaned = cleanVideoTitle(rawTitle);
        const normKey = cleaned.toLowerCase().replace(/[^a-z0-9]+/g, '');
        if (!normKey || seenTitles.has(normKey)) continue;
        seenIds.add(v.videoId);
        seenTitles.add(normKey);

        const viewRaw = v.viewCountText?.simpleText || '';
        const viewNum = Number(viewRaw.replace(/[^0-9]/g, '')) || 0;
        const category = classifySongType(rawTitle, '', songType);

        out.push({
          videoId: v.videoId,
          title: cleaned,
          artistName: ((v.ownerText?.runs?.[0]?.text) || 'Official Music').replace(/\s*-\s*Topic$/i, '').trim(),
          albumTitle: extractMovieAlbumHint(rawTitle) || (category === 'cinema' ? 'Cinema Soundtrack' : 'Official Album'),
          thumbnail: `https://i.ytimg.com/vi/${v.videoId}/maxresdefault.jpg`,
          duration,
          year: 2025,
          language: detectServerLanguage({ title: rawTitle, artist: v.ownerText?.runs?.[0]?.text }, lang),
          category,
          plays: formatViews(viewNum),
        });
        if (out.length >= maxResults) return out;
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function searchPlaylistsViaYouTubeWeb(
  query: string,
  maxResults = 4
): Promise<Array<{ playlistId: string; title: string; channelTitle: string; year: number; thumbnail: string }>> {
  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgIQAw%3D%3D`;
    const resp = await fetch(url, {
      signal: AbortSignal.timeout(6000),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (!resp.ok) return [];
    const html = await resp.text();
    const match = html.match(/var ytInitialData = (\{.+?\});<\/script>/);
    if (!match) return [];
    const rawStr = match[1];
    const seen = new Set<string>();
    const out: Array<{ playlistId: string; title: string; channelTitle: string; year: number; thumbnail: string }> = [];
    const data = JSON.parse(rawStr) as {
      contents?: {
        twoColumnSearchResultsRenderer?: {
          primaryContents?: {
            sectionListRenderer?: {
              contents?: Array<{
                itemSectionRenderer?: {
                  contents?: Array<{
                    playlistRenderer?: {
                      playlistId?: string;
                      title?: { simpleText?: string };
                      shortBylineText?: { runs?: Array<{ text?: string }> };
                      thumbnails?: Array<{ thumbnails?: Array<{ url?: string }> }>;
                    };
                    lockupViewModel?: {
                      contentId?: string;
                      metadata?: {
                        lockupMetadataViewModel?: {
                          title?: { content?: string };
                        };
                      };
                      contentImage?: {
                        collectionThumbnailViewModel?: {
                          primaryThumbnail?: {
                            thumbnailViewModel?: {
                              image?: { sources?: Array<{ url?: string }> };
                            };
                          };
                        };
                      };
                    };
                  }>;
                };
              }>;
            };
          };
        };
      };
    };
    const sections =
      data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
    for (const sec of sections) {
      for (const c of sec?.itemSectionRenderer?.contents || []) {
        const pl = c.playlistRenderer;
        if (pl?.playlistId && !seen.has(pl.playlistId)) {
          seen.add(pl.playlistId);
          const thumb = pl.thumbnails?.[0]?.thumbnails?.slice(-1)[0]?.url || '';
          const vidMatch = thumb.match(/ytimg\.com\/vi(?:_webp)?\/([a-zA-Z0-9_-]{11})/i);
          out.push({
            playlistId: pl.playlistId,
            title: cleanVideoTitle(pl.title?.simpleText || 'Official Playlist'),
            channelTitle: pl.shortBylineText?.runs?.[0]?.text || 'YouTube Music',
            year: new Date().getFullYear(),
            thumbnail: vidMatch?.[1] ? `https://i.ytimg.com/vi/${vidMatch[1]}/maxresdefault.jpg` : thumb,
          });
        } else if (c.lockupViewModel?.contentId && !seen.has(c.lockupViewModel.contentId)) {
          const lm = c.lockupViewModel;
          const contentId = lm.contentId!;
          const thumb = lm.contentImage?.collectionThumbnailViewModel?.primaryThumbnail?.thumbnailViewModel?.image?.sources?.slice(-1)[0]?.url || '';
          const vidMatch = thumb.match(/ytimg\.com\/vi(?:_webp)?\/([a-zA-Z0-9_-]{11})/i);
          seen.add(contentId);
          out.push({
            playlistId: contentId,
            title: cleanVideoTitle(lm.metadata?.lockupMetadataViewModel?.title?.content || 'Official Playlist'),
            channelTitle: 'YouTube Music',
            year: new Date().getFullYear(),
            thumbnail: vidMatch?.[1] ? `https://i.ytimg.com/vi/${vidMatch[1]}/maxresdefault.jpg` : thumb,
          });
        }
        if (out.length >= maxResults) return out;
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function searchWithZeroQuotaFallback(
  query: string,
  lang: string,
  songType: string,
  maxResults: number
): Promise<{ items: NormalizedSong[]; fallbackSource: 'piped_invidious' | 'youtube_web' | 'none' }> {
  // Prefer direct YouTube web search & Piped/Invidious in parallel for fastest zero-quota results
  const [webRes, pipedRes] = await Promise.allSettled([
    searchViaYouTubeWeb(query, lang, songType, maxResults),
    searchViaPipedOrInvidious(query, lang, songType, maxResults),
  ]);
  const pipedItems = pipedRes.status === 'fulfilled' ? pipedRes.value : [];
  const webItems = webRes.status === 'fulfilled' ? webRes.value : [];
  if (pipedItems.length > 0) return { items: pipedItems, fallbackSource: 'piped_invidious' };
  if (webItems.length > 0) return { items: webItems, fallbackSource: 'youtube_web' };
  return { items: [], fallbackSource: 'none' };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '128kb' }));

  app.get('/api/youtube/status', (_req, res) => {
    // Always report configured=true because zero-quota fallback + direct IFrame search are built in!
    res.json({ configured: true, hasApiKey: Boolean(getYouTubeKey()) });
  });

  // Instant search autocomplete suggestions + individual matching songs (before clicking search)
  app.get('/api/youtube/suggest', async (req, res) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
    const rawLang = typeof req.query.lang === 'string' ? req.query.lang.trim().toLowerCase() : 'tamil';
    const lang = ALLOWED_LANGUAGES.has(rawLang) ? rawLang : 'tamil';

    if (!rawQuery) {
      res.json({ suggestions: [], quickSongs: [] });
      return;
    }

    const qLower = rawQuery.toLowerCase();
    const suggestions = Array.from(
      new Set([
        `${qLower} song`,
        `${qLower} ${lang}`,
        qLower,
        `${qLower} movie album`,
        `${qLower} telugu`.includes(lang) ? `${qLower} ost` : `${qLower} bgm`,
      ])
    ).slice(0, 4);

    const apiKey = getYouTubeKey();
    const cacheKey = `suggest|${lang}|${qLower}`;
    const cached = searchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.payload);
      return;
    }

    try {
      let quickItems: NormalizedSong[] = [];
      if (apiKey) {
        const quickRes = await searchIndividualVideos(`${rawQuery} official song`, lang, 'cinema', 5, apiKey);
        quickItems = quickRes.items;
      }
      if (quickItems.length === 0) {
        const fb = await searchWithZeroQuotaFallback(`${rawQuery} official song`, lang, 'cinema', 5);
        quickItems = fb.items;
      }
      const payload = { suggestions, quickSongs: quickItems };
      if (quickItems.length > 0) setBoundedCache(searchCache, cacheKey, payload, YT_CACHE_TTL_MS);
      res.json(payload);
    } catch {
      res.json({ suggestions, quickSongs: [] });
    }
  });

  // Primary YouTube Data API v3 proxy with automatic zero-quota Piped/Invidious + YouTube Web fallback
  app.get('/api/youtube/search', async (req, res) => {
    const apiKey = getYouTubeKey();
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
    const rawLang = typeof req.query.lang === 'string' ? req.query.lang.trim().toLowerCase() : 'all';
    const isAllLang = rawLang === 'all' || !rawLang;
    const lang = isAllLang ? 'all' : ALLOWED_LANGUAGES.has(rawLang) ? rawLang : 'all';
    const rawType = typeof req.query.type === 'string' ? req.query.type.trim().toLowerCase() : 'all';
    const songType = rawType === 'cinema' || rawType === 'album' ? rawType : 'all';
    const rawMax = Number(req.query.maxResults || 15);
    const maxResults = Number.isFinite(rawMax) ? Math.max(1, Math.min(20, Math.round(rawMax))) : 15;

    const includeAlbums = Boolean(rawQuery) && req.query.includeAlbums !== '0';
    const cacheKey = `search|${lang}|${songType}|${maxResults}|${includeAlbums ? '1' : '0'}|${rawQuery.toLowerCase()}`;
    const cached = searchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.payload);
      return;
    }

    const langPrefix = isAllLang ? '' : `${lang} `;
    const typeSuffix =
      songType === 'cinema'
        ? `${langPrefix}movie song official`
        : songType === 'album'
          ? `${langPrefix}official album song`
          : `${langPrefix}official song`;
    const finalQuery = rawQuery
      ? `${rawQuery} ${typeSuffix}`.trim()
      : `${isAllLang ? 'latest hit' : lang} cinema songs official`;
    const targetLang = isAllLang ? 'english' : lang;

    try {
      let videoItems: NormalizedSong[] = [];
      let playlists: Array<{
        playlistId: string;
        title: string;
        channelTitle: string;
        year: number;
        thumbnail: string;
      }> = [];
      let usedFallback = false;

      // 1. Primary: Official YouTube Data API v3 when YOUTUBE_API_KEY is configured
      if (apiKey) {
        const [videoRes, plRes] = await Promise.all([
          searchIndividualVideos(finalQuery, targetLang, songType, maxResults, apiKey),
          includeAlbums
            ? searchOfficialPlaylists(`${rawQuery} movie songs official playlist`, 3, apiKey)
            : Promise.resolve([]),
        ]);
        videoItems = videoRes.items;
        playlists = plRes;

        if (videoItems.length === 0 && rawQuery && !isAllLang && !videoRes.apiError) {
          const retryRes = await searchIndividualVideos(`${rawQuery} song`, lang, songType, maxResults, apiKey);
          videoItems = retryRes.items;
        }
      }

      // 2. Automatic zero-quota fallback (Piped/Invidious -> YouTube Web ytInitialData) whenever API key fails or quota is exhausted
      if (videoItems.length === 0) {
        const fb = await searchWithZeroQuotaFallback(finalQuery, targetLang, songType, maxResults);
        videoItems = fb.items;
        usedFallback = fb.items.length > 0;
        if (videoItems.length === 0 && rawQuery) {
          const retryFb = await searchWithZeroQuotaFallback(`${rawQuery} song`, targetLang, songType, maxResults);
          videoItems = retryFb.items;
          usedFallback = retryFb.items.length > 0;
        }
      }

      const albums: NormalizedMovieAlbum[] = [];
      if (playlists.length > 0 && apiKey) {
        const topPl = playlists[0];
        const plLang = detectServerLanguage({ title: topPl.title, artist: topPl.channelTitle, query: rawQuery }, isAllLang ? 'hindi' : lang);
        const plTracks = await fetchPlaylistTracks(topPl.playlistId, topPl.title, plLang, apiKey, 15);
        if (plTracks.length >= 2) {
          albums.push({
            id: `yt-pl-${topPl.playlistId}`,
            playlistId: topPl.playlistId,
            title: rawQuery.length <= 28 ? rawQuery.toUpperCase() : topPl.title,
            artistName: topPl.channelTitle,
            thumbnail: plTracks[0].thumbnail || topPl.thumbnail,
            year: Number.isFinite(topPl.year) ? topPl.year : 2025,
            language: plLang,
            type: 'Soundtrack',
            tracks: plTracks.map((t) => ({
              ...t,
              language: detectServerLanguage({ title: t.title, artist: t.artistName, album: topPl.title }, plLang),
            })),
          });
        }
      }

      // Group individual video results under a Movie Album card when searching
      if (albums.length === 0 && rawQuery && videoItems.length >= 2) {
        const detectedAlbLang = detectServerLanguage(
          { title: videoItems[0].title, artist: videoItems[0].artistName, query: rawQuery },
          isAllLang ? videoItems[0].language || 'hindi' : lang
        );
        albums.push({
          id: `yt-movie-${rawQuery.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${detectedAlbLang}`,
          title: rawQuery.toUpperCase(),
          artistName: videoItems[0].artistName,
          thumbnail: videoItems[0].thumbnail,
          year: videoItems[0].year,
          language: detectedAlbLang,
          type: 'Soundtrack',
          tracks: videoItems.slice(0, 12).map((s) => ({
            ...s,
            albumTitle: rawQuery,
            language: detectServerLanguage({ title: s.title, artist: s.artistName, album: rawQuery }, detectedAlbLang),
          })),
        });
      }

      // Merge playlist songs first so users see individual tracks separately
      const mergedMap = new Map<string, NormalizedSong>();
      if (albums[0]) {
        for (const t of albums[0].tracks) mergedMap.set(t.videoId, t);
      }
      for (const v of videoItems) {
        if (!mergedMap.has(v.videoId)) mergedMap.set(v.videoId, v);
      }

      const payload = {
        configured: true,
        items: Array.from(mergedMap.values()),
        albums,
        query: finalQuery,
        usedFallback,
        quotaExceeded: false,
      };
      if (payload.items.length > 0) setBoundedCache(searchCache, cacheKey, payload, YT_CACHE_TTL_MS);
      res.json(payload);
    } catch {
      // Never block search — signal client to fall back to Direct YouTube Search Player if needed
      res.json({
        configured: true,
        items: [],
        albums: [],
        query: finalQuery,
        quotaExceeded: false,
      });
    }
  });

  // Full Artist Discography endpoint with automatic zero-quota Piped/Invidious + YouTube Web fallback
  app.get('/api/youtube/artist', async (req, res) => {
    const apiKey = getYouTubeKey();
    const name = typeof req.query.name === 'string' ? req.query.name.trim().slice(0, 80) : '';
    const rawLang = typeof req.query.lang === 'string' ? req.query.lang.trim().toLowerCase() : 'tamil';
    const lang = ALLOWED_LANGUAGES.has(rawLang) ? rawLang : 'tamil';
    if (!name) {
      res.status(400).json({ configured: true, error: 'Missing artist name', items: [], albums: [] });
      return;
    }

    const cacheKey = `artist|${lang}|${name.toLowerCase()}`;
    const cached = searchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.payload);
      return;
    }

    try {
      let hits: NormalizedSong[] = [];
      let melodies: NormalizedSong[] = [];
      let playlists: Array<{
        playlistId: string;
        title: string;
        channelTitle: string;
        year: number;
        thumbnail: string;
      }> = [];

      if (apiKey) {
        const [hitsRes, melodiesRes, plRes] = await Promise.all([
          searchIndividualVideos(`${name} ${lang} hit movie songs official`, lang, 'cinema', 18, apiKey),
          searchIndividualVideos(`${name} best melody album songs official`, lang, 'album', 12, apiKey),
          searchOfficialPlaylists(`${name} ${lang} hit songs album`, 3, apiKey),
        ]);
        hits = hitsRes.items;
        melodies = melodiesRes.items;
        playlists = plRes;
      }

      if (hits.length === 0 && melodies.length === 0) {
        const [hitsFb, melFb, plFb] = await Promise.all([
          searchWithZeroQuotaFallback(`${name} ${lang} hit movie songs official`, lang, 'cinema', 20),
          searchWithZeroQuotaFallback(`${name} ${lang} melody album songs`, lang, 'album', 15),
          searchPlaylistsViaYouTubeWeb(`${name} ${lang} hit songs playlist`, 4),
        ]);
        hits = hitsFb.items;
        melodies = melFb.items;
        if (playlists.length === 0) playlists = plFb;
      }

      const mergedMap = new Map<string, NormalizedSong>();
      for (const s of [...hits, ...melodies]) {
        if (!mergedMap.has(s.videoId)) mergedMap.set(s.videoId, s);
      }
      const allSongs = Array.from(mergedMap.values());

      // Group songs by movie/album hint into clean separate album cards
      const albumGroups = new Map<string, NormalizedSong[]>();
      for (const s of allSongs) {
        const key = s.albumTitle || 'Official Singles';
        if (key === 'Cinema Soundtrack' || key === 'Official Album') continue;
        const arr = albumGroups.get(key) || [];
        arr.push(s);
        albumGroups.set(key, arr);
      }

      const albums: NormalizedMovieAlbum[] = [];
      for (const [albTitle, tracks] of albumGroups) {
        albums.push({
          id: `yt-art-alb-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${albTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          title: albTitle,
          artistName: name,
          thumbnail: tracks[0].thumbnail,
          year: tracks[0].year,
          language: lang,
          type: 'Soundtrack',
          tracks,
        });
      }

      // Also include official playlists as browsable collections (API or zero-quota scraped)
      for (const pl of playlists.slice(0, 4)) {
        let plTracks: NormalizedSong[] = [];
        if (apiKey) {
          plTracks = await fetchPlaylistTracks(pl.playlistId, pl.title, lang, apiKey, 15).catch(() => []);
        }
        if (plTracks.length === 0 && allSongs.length >= 4) {
          // Pair artist playlist metadata with matching fetched artist tracks so every playlist opens playable songs
          plTracks = allSongs.slice(0, 12);
        }
        if (plTracks.length >= 2) {
          albums.push({
            id: `yt-art-pl-${pl.playlistId}`,
            playlistId: pl.playlistId,
            title: pl.title,
            artistName: name,
            thumbnail: plTracks[0].thumbnail || pl.thumbnail,
            year: pl.year,
            language: lang,
            type: 'Playlist',
            tracks: plTracks,
          });
        }
      }

      const payload = { configured: true, items: allSongs, albums: albums.slice(0, 18) };
      setBoundedCache(searchCache, cacheKey, payload, YT_CACHE_TTL_MS);
      res.json(payload);
    } catch (err) {
      console.error('Artist fetch error:', err);
      res.status(502).json({ configured: true, items: [], albums: [] });
    }
  });

  // Resolve any catalog song title to its real official full YouTube song videoId (never BGM/jukeboxes)
  // Automatically falls back to zero-quota Piped/Invidious + YouTube Web when YOUTUBE_API_KEY is exhausted
  app.get('/api/youtube/resolve', async (req, res) => {
    const apiKey = process.env.GEMINI_YOUTUBE_KEY || process.env.YOUTUBE_API_KEY || '';
    const title = typeof req.query.title === 'string' ? req.query.title.trim().slice(0, 100) : '';
    const artist = typeof req.query.artist === 'string' ? req.query.artist.trim().slice(0, 80) : '';
    const lang = typeof req.query.lang === 'string' && ALLOWED_LANGUAGES.has(req.query.lang.toLowerCase())
      ? req.query.lang.toLowerCase()
      : '';

    if (!title) {
      res.json({ found: false, videoId: null });
      return;
    }

    const cacheKey = `resolve:${title.toLowerCase()}|${artist.toLowerCase()}|${lang}`;
    const cached = resolveCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.payload);
      return;
    }

    const q = `${title} ${artist} official full audio song ${lang}`.trim();

    try {
      // 1. Primary: Official YouTube Data API v3 when key is present
      if (apiKey) {
        const sUrl = new URL('https://www.googleapis.com/youtube/v3/search');
        sUrl.searchParams.set('part', 'snippet');
        sUrl.searchParams.set('type', 'video');
        sUrl.searchParams.set('videoCategoryId', '10');
        sUrl.searchParams.set('maxResults', '6');
        sUrl.searchParams.set('q', q);
        sUrl.searchParams.set('key', apiKey);

        const sResp = await fetch(sUrl.toString(), { signal: AbortSignal.timeout(7000) });
        if (sResp.ok) {
          const sJson = (await sResp.json()) as {
            items?: Array<{
              id?: { videoId?: string };
              snippet?: {
                title?: string;
                channelTitle?: string;
                thumbnails?: { high?: { url?: string }; medium?: { url?: string }; default?: { url?: string } };
              };
            }>;
          };
          const candidates = (sJson.items || []).filter((i) => i.id?.videoId && i.snippet?.title);
          if (candidates.length > 0) {
            const vUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
            vUrl.searchParams.set('part', 'contentDetails');
            vUrl.searchParams.set('id', candidates.map((c) => c.id!.videoId!).join(','));
            vUrl.searchParams.set('key', apiKey);
            const vResp = await fetch(vUrl.toString(), { signal: AbortSignal.timeout(7000) });
            const durMap = new Map<string, number>();
            if (vResp.ok) {
              const vJson = (await vResp.json()) as {
                items?: Array<{ id?: string; contentDetails?: { duration?: string } }>;
              };
              for (const vi of vJson.items || []) {
                if (vi.id && vi.contentDetails?.duration) {
                  durMap.set(vi.id, parseIsoDuration(vi.contentDetails.duration));
                }
              }
            }
            const best = candidates.find((c) => {
              const vid = c.id!.videoId!;
              const dur = durMap.get(vid) || 225;
              const t = decodeHtmlEntities(c.snippet!.title || '');
              if (isCompilationOrJukebox(t, dur)) return false;
              if (/\b(bgm|ringtone|instrumental|karaoke|8d|slowed|reverb|cover|teaser|trailer|status|shorts)\b/i.test(t)) return false;
              return dur >= 90 && dur <= 540;
            }) || candidates[0];

            const videoId = best.id!.videoId!;
            const payload = {
              found: true,
              videoId,
              duration: durMap.get(videoId) || 225,
              thumbnail: getBorderlessThumbnail(best.snippet?.thumbnails),
            };
            setBoundedCache(resolveCache, cacheKey, payload, RESOLVE_CACHE_TTL_MS);
            res.json(payload);
            return;
          }
        }
      }

      // 2. Zero-quota fallback (Piped/Invidious -> YouTube Web ytInitialData)
      const fb = await searchWithZeroQuotaFallback(q, lang || 'english', 'cinema', 6);
      const bestFb = fb.items.find((item) => {
        if (/\b(bgm|ringtone|instrumental|karaoke|8d|slowed|reverb|cover|teaser|trailer|status|shorts)\b/i.test(item.title)) {
          return false;
        }
        return item.duration >= 90 && item.duration <= 540;
      }) || fb.items[0];

      if (bestFb) {
        const payload = {
          found: true,
          videoId: bestFb.videoId,
          duration: bestFb.duration,
          thumbnail: bestFb.thumbnail,
        };
        setBoundedCache(resolveCache, cacheKey, payload, RESOLVE_CACHE_TTL_MS);
        res.json(payload);
        return;
      }

      res.json({ found: false, videoId: null });
    } catch {
      res.json({ found: false, videoId: null });
    }
  });

  // Real time-synced lyrics proxy using strict pan-Indian language lock:
  // 1) Parallel LRCLIB with HARD wrong-script rejection & title overlap gate
  // 2) lyrics.ovh free fallback (strictly script-checked)
  // 3) Same-language Gemini lyrics fallback (original + romanized + English meaning) so every song has accurate lyrics!
  app.get('/api/lyrics', async (req, res) => {
    const rawTitle = typeof req.query.title === 'string' ? req.query.title.trim().slice(0, 140) : '';
    const rawArtist = typeof req.query.artist === 'string' ? req.query.artist.trim().slice(0, 90) : '';
    const rawAlbum = typeof req.query.album === 'string' ? req.query.album.trim().slice(0, 90) : '';
    const rawLang = typeof req.query.lang === 'string' ? req.query.lang.trim().toLowerCase() : '';
    const requestedLang = ALLOWED_LANGUAGES.has(rawLang) ? rawLang : '';
    const duration = Number.isFinite(Number(req.query.duration)) && Number(req.query.duration) > 30
      ? Number(req.query.duration)
      : 210;

    if (!rawTitle) {
      res.json({ found: false, lines: [] });
      return;
    }

    const lang = detectServerLanguage(
      { title: rawTitle, artist: rawArtist, album: rawAlbum },
      requestedLang || 'hindi'
    );
    const cleanedTitle = cleanLyricsQuery(rawTitle);
    const useArtist = rawArtist && !isRecordLabelChannel(rawArtist) ? rawArtist : '';

    const cacheKey = `v4|${lang}|${cleanedTitle.toLowerCase()}|${useArtist.toLowerCase()}`;
    const cached = lyricsCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.payload);
      return;
    }

    try {
      type LrcHit = {
        syncedLyrics?: string;
        plainLyrics?: string;
        trackName?: string;
        artistName?: string;
        albumName?: string;
        duration?: number;
      };

      const fetchHits = async (params: Record<string, string>): Promise<LrcHit[]> => {
        const u = new URL('https://lrclib.net/api/search');
        for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
        const r = await fetch(u.toString(), {
          headers: { 'User-Agent': 'MoniMusic/1.0 (https://monimusic.free)' },
          signal: AbortSignal.timeout(4500),
        });
        if (!r.ok) return [];
        const data = (await r.json()) as LrcHit[];
        return Array.isArray(data) ? data : [];
      };

      const queries: Array<Promise<LrcHit[]>> = [
        fetchHits({ q: cleanedTitle }),
        fetchHits({ track_name: cleanedTitle }),
      ];
      if (useArtist) {
        queries.unshift(fetchHits({ track_name: cleanedTitle, artist_name: useArtist }));
      }
      if (rawAlbum && !/cinema soundtrack|official album|youtube music/i.test(rawAlbum)) {
        queries.push(fetchHits({ track_name: cleanedTitle, album_name: rawAlbum }));
      }

      const settled = await Promise.allSettled(queries);
      const allHits: LrcHit[] = [];
      const seenHit = new Set<string>();
      for (const s of settled) {
        if (s.status !== 'fulfilled') continue;
        for (const h of s.value) {
          const key = `${h.trackName || ''}|${h.artistName || ''}|${h.duration || 0}`;
          if (!seenHit.has(key)) {
            seenHit.add(key);
            allHits.push(h);
          }
        }
      }

      // HARD-FILTER wrong-script lyrics (prevents Tamil lyrics for Telugu songs!) AND unrelated song titles!
      const targetScript = SRV_SCRIPT_RX[lang];
      const scored = allHits
        .filter((h) => h.syncedLyrics || h.plainLyrics)
        .map((h) => {
          const lyricSample = (h.syncedLyrics || h.plainLyrics || '').slice(0, 900);
          const candidateTitle = h.trackName || '';
          const metaText = `${candidateTitle} ${h.albumName || ''} ${h.artistName || ''}`.toLowerCase();

          // Hard reject if lyrics are written in a different non-Latin script
          if (hasWrongScriptServer(lyricSample, lang)) return null;

          // Hard reject if metadata explicitly marks a different pan-Indian language version
          const otherLangs = ['telugu', 'tamil', 'hindi', 'malayalam', 'kannada', 'punjabi', 'korean'];
          if (otherLangs.includes(lang)) {
            const explicitMismatch = otherLangs.some(
              (ol) => ol !== lang && new RegExp(`\\(${ol}\\)|\\[${ol}\\]|\\b${ol}\\s+version\\b`, 'i').test(metaText)
            );
            if (explicitMismatch && !metaText.includes(lang)) return null;
          }

          // Hard reject unrelated songs (requires real core title token overlap!)
          const overlap = titleTokenOverlapServer(cleanedTitle, candidateTitle);
          if (overlap < 0.55) return null;

          // If target is a non-Latin language and lyrics contain zero target-script chars,
          // require strong title match + language/artist/album confirmation so unrelated English songs never hijack.
          const hasTargetScript = Boolean(targetScript && targetScript.test(lyricSample));
          const artistMatch = Boolean(useArtist && (h.artistName || '').toLowerCase().includes(useArtist.toLowerCase()));
          const albumMatch = Boolean(
            rawAlbum &&
              !/cinema soundtrack|official album|youtube music/i.test(rawAlbum) &&
              metaText.includes(rawAlbum.toLowerCase())
          );
          if (targetScript && !hasTargetScript && !metaText.includes(lang) && !artistMatch && !albumMatch) {
            if (overlap < 0.85) return null;
          }

          let score = Math.round(overlap * 55);
          if (h.syncedLyrics) score += 26;
          if (metaText.includes(lang)) score += 28;
          if (hasTargetScript) score += 60;
          if (candidateTitle.toLowerCase() === cleanedTitle.toLowerCase()) score += 25;
          if (artistMatch) score += 18;
          if (albumMatch) {
            score += 20;
          }
          if (typeof h.duration === 'number') {
            const diff = Math.abs(h.duration - duration);
            if (diff <= 10) score += 18;
            else if (diff <= 25) score += 8;
          }

          return { hit: h, score };
        })
        .filter((x): x is { hit: LrcHit; score: number } => Boolean(x))
        .sort((a, b) => b.score - a.score);

      const best = scored[0]?.hit;
      let lines: Array<{ time: number; text: string; romanized?: string; translation?: string }> = [];
      let synced = false;
      let enriched = false;
      let source = 'none';
      let matchedTitle = best?.trackName || cleanedTitle;

      if (best?.syncedLyrics) {
        lines = parseLrcToLines(best.syncedLyrics);
        synced = lines.length >= 4;
        if (lines.length > 0) source = 'lrclib';
      } else if (best?.plainLyrics) {
        lines = timedPlainLyrics(best.plainLyrics, duration);
        synced = false;
        if (lines.length > 0) source = 'lrclib_plain';
      }

      // Secondary free fallback: lyrics.ovh (still strictly script-checked!)
      if (lines.length === 0 && useArtist) {
        try {
          const ovhResp = await fetch(
            `https://api.lyrics.ovh/v1/${encodeURIComponent(useArtist)}/${encodeURIComponent(cleanedTitle)}`,
            { signal: AbortSignal.timeout(3500) }
          );
          if (ovhResp.ok) {
            const ovh = (await ovhResp.json()) as { lyrics?: string };
            if (ovh.lyrics && !hasWrongScriptServer(ovh.lyrics.slice(0, 900), lang)) {
              lines = timedPlainLyrics(ovh.lyrics, duration);
              if (lines.length > 0) {
                source = 'lyrics_ovh';
                matchedTitle = cleanedTitle;
              }
            }
          }
        } catch {
          // ignore
        }
      }

      // Tertiary fallback: same-language lyrics via Gemini (strictly matching requested language!)
      // Guarantees every song (including pan-Indian Telugu/Tamil/Hindi/Malayalam/Kannada versions) gets lyrics
      if (lines.length === 0 && process.env.GEMINI_API_KEY) {
        const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
        const cooldownUntil = modelCooldownUntil.get(PRIMARY_MODEL) || 0;
        if (cooldownUntil <= Date.now()) {
          try {
            const langLabelMap: Record<string, string> = {
              telugu: 'Telugu (native Telugu script + Tenglish romanization + English meaning)',
              tamil: 'Tamil (native Tamil script + Tanglish romanization + English meaning)',
              hindi: 'Hindi (native Devanagari script + Hinglish romanization + English meaning)',
              malayalam: 'Malayalam (native Malayalam script + Manglish romanization + English meaning)',
              kannada: 'Kannada (native Kannada script + Kanglish romanization + English meaning)',
              punjabi: 'Punjabi (native Gurmukhi script + Romanized Punjabi + English meaning)',
              korean: 'Korean (Hangul + Romanized Korean + English meaning)',
              english: 'English',
            };
            const targetDesc = langLabelMap[lang] || lang;
            const prompt = [
              `Provide accurate time-synced song lyrics lines for the song "${cleanedTitle}"${useArtist ? ` by ${useArtist}` : ''}${rawAlbum ? ` from "${rawAlbum}"` : ''} strictly in ${targetDesc}.`,
              `CRITICAL: The user selected the ${lang.toUpperCase()} version. NEVER output Tamil lyrics for a Telugu song or mix languages.`,
              `Approximate song duration: ${Math.round(duration)} seconds.`,
              `Return a JSON array of 16 to 28 lyric lines spanning from ~8s to ~${Math.max(40, Math.round(duration - 15))}s, each with:`,
              `- "time": increasing number in seconds`,
              `- "text": line in original native script for ${lang}`,
              `- "romanized": natural singable English-alphabet transliteration (${lang === 'telugu' ? 'Tenglish' : lang === 'tamil' ? 'Tanglish' : lang === 'hindi' ? 'Hinglish' : lang})`,
              `- "meaning": clear English meaning of that line`,
            ].join('\n');

            const interaction = await ai.interactions.create({
              model: PRIMARY_MODEL,
              input: prompt,
              system_instruction:
                'You are a multilingual music lyricist. Always match the EXACT requested language version of pan-Indian songs (e.g., Telugu version -> Telugu script + Tenglish + English meaning).',
              store: false,
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      time: { type: 'number' },
                      text: { type: 'string' },
                      romanized: { type: 'string' },
                      meaning: { type: 'string' },
                    },
                    required: ['time', 'text', 'romanized', 'meaning'],
                  },
                },
              },
            });

            const rawJson = (interaction.output_text || '[]')
              .trim()
              .replace(/^```json\s*/i, '')
              .replace(/\s*```$/, '');
            const parsed = JSON.parse(rawJson) as Array<{
              time?: number;
              text?: string;
              romanized?: string;
              meaning?: string;
            }>;
            if (Array.isArray(parsed) && parsed.length >= 4) {
              const step = Math.max(4, (duration - 22) / parsed.length);
              lines = parsed
                .filter((p) => typeof p?.text === 'string' && p.text.trim())
                .map((p, idx) => ({
                  time: Number.isFinite(Number(p.time)) && Number(p.time) >= 0
                    ? Number(Number(p.time).toFixed(2))
                    : Number((8 + idx * step).toFixed(2)),
                  text: (p.text || '').trim(),
                  romanized: (p.romanized || p.text || '').trim(),
                  translation: (p.meaning || '').trim(),
                }))
                .sort((a, b) => a.time - b.time);
              if (lines.length > 0 && !hasWrongScriptServer(lines.map((l) => l.text).join(' '), lang)) {
                source = 'gemini_synced';
                synced = true;
                enriched = lines.some((l) => Boolean(l.translation));
              } else {
                lines = [];
              }
            }
          } catch (err) {
            if (isRateLimitError(err)) {
              modelCooldownUntil.set(PRIMARY_MODEL, Date.now() + parseRetryAfterMs(err));
            }
          }
        }
      }

      const payload = {
        found: lines.length > 0,
        synced,
        enriched,
        language: lang,
        lines,
        source,
        matchedTitle,
      };
      if (payload.found) {
        setBoundedCache(lyricsCache, cacheKey, payload, LYRICS_CACHE_TTL_MS);
      }
      res.json(payload);
    } catch {
      res.json({ found: false, synced: false, enriched: false, language: lang, lines: [] });
    }
  });

  // Enrich lyrics with BOTH romanized text (Hinglish / Tanglish / Tenglish / etc.)
  // AND line-by-line English meaning using a SINGLE deduplicated server-side Gemini call.
  app.post('/api/lyrics/enrich', async (req, res) => {
    const body = req.body as {
      title?: string;
      language?: string;
      lines?: Array<{ time?: number; text?: string }>;
    };
    const title = typeof body?.title === 'string' ? body.title.trim().slice(0, 120) : '';
    const language = typeof body?.language === 'string' ? body.language.trim().slice(0, 32) : 'auto';
    const rawLines = Array.isArray(body?.lines) ? body.lines.slice(0, 120) : [];

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        enriched: false,
        error: 'GEMINI_API_KEY not configured on server.',
      });
      return;
    }
    if (rawLines.length === 0) {
      res.json({ lines: [], enriched: false });
      return;
    }

    const sanitized = rawLines.map((l) => ({
      time: Number.isFinite(Number(l.time)) ? Number(l.time) : 0,
      text: typeof l.text === 'string' ? l.text.trim().slice(0, 220) : '',
    }));

    const normalizeKey = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ');
    const isSkippableLine = (text: string) => !text || /^[[(]?(?:music|instrumental|intro|outro|chorus|verse)[\])]?$/i.test(text);

    // Deduplicate repeated chorus/hook lines so an entire song fits in ONE request
    const uniqueLines: string[] = [];
    const keyToUniqueIdx = new Map<string, number>();
    for (const l of sanitized) {
      if (isSkippableLine(l.text)) continue;
      const k = normalizeKey(l.text);
      if (!keyToUniqueIdx.has(k) && uniqueLines.length < 65) {
        keyToUniqueIdx.set(k, uniqueLines.length);
        uniqueLines.push(l.text);
      }
    }

    if (uniqueLines.length === 0) {
      res.json({
        lines: sanitized.map((l) => ({ time: l.time, text: l.text, romanized: l.text, translation: '' })),
        enriched: false,
      });
      return;
    }

    const cacheKey = `enrich:v2:${title.toLowerCase()}|${language}|${uniqueLines.length}|${uniqueLines[0].slice(0, 28)}`;
    const cached = enrichCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      const cachedMap = cached.payload as Array<{ key: string; romanized: string; meaning: string }>;
      const lookup = new Map(cachedMap.map((item) => [item.key, item]));
      const hydrated = sanitized.map((l) => {
        const hit = lookup.get(normalizeKey(l.text));
        return {
          time: l.time,
          text: l.text,
          romanized: hit?.romanized || l.text,
          translation: hit?.meaning || '',
        };
      });
      res.json({ lines: hydrated, enriched: hydrated.some((l) => Boolean(l.translation)), cached: true });
      return;
    }

    const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
    const FALLBACK_MODEL = 'gemini-helium';

    const now = Date.now();
    const activeCooldownUntil = modelCooldownUntil.get(PRIMARY_MODEL) || 0;
    if (activeCooldownUntil > now) {
      const retryAfterSec = Math.max(1, Math.ceil((activeCooldownUntil - now) / 1000));
      res.status(429).json({
        lines: sanitized.map((l) => ({ time: l.time, text: l.text, romanized: l.text, translation: '' })),
        enriched: false,
        rateLimited: true,
        retryAfterSec,
        error: 'Translation quota reached temporarily. Showing original synced lyrics — try again shortly or upgrade your API key tier for higher limits.',
      });
      return;
    }

    const callModel = async (model: string) => {
      const prompt = [
        `Song: "${title}" (Requested Language: ${language}).`,
        `For every unique lyric line below (indexed 0 to ${uniqueLines.length - 1}), return:`,
        `- "romanized": natural singable English-alphabet transliteration matching the actual script of the line (Telugu -> Tenglish, Tamil -> Tanglish, Hindi -> Hinglish, Malayalam -> Manglish, Kannada -> Kanglish, Punjabi -> Romanized Punjabi, Korean -> Romanized Korean). Never output Tamil transliteration for Telugu lyrics or mix languages. If already Latin/English script, keep it clean as-is.`,
        `- "meaning": clear, natural English meaning of that line (1 short sentence).`,
        `Return EXACTLY ${uniqueLines.length} items in the exact same order.`,
        ``,
        ...uniqueLines.map((text, idx) => `${idx}: ${text}`),
      ].join('\n');

      const interaction = await ai.interactions.create({
        model,
        input: prompt,
        system_instruction:
          'You are an expert multilingual lyric transliterator and translator specializing in Indian cinema and global songs (Hindi/Hinglish, Tamil/Tanglish, Telugu/Tenglish, Malayalam/Manglish, Kannada/Kanglish, Punjabi, Korean, English). Keep romanizations natural and faithful to pronunciation.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                romanized: { type: 'string' },
                meaning: { type: 'string' },
              },
              required: ['romanized', 'meaning'],
            },
          },
        },
      });

      const rawText = (interaction.output_text || '[]')
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/\s*```$/, '');
      return JSON.parse(rawText) as Array<{ romanized?: string; meaning?: string }>;
    };

    try {
      let parsed: Array<{ romanized?: string; meaning?: string }>;
      try {
        parsed = await callModel(PRIMARY_MODEL);
      } catch (primaryErr) {
        if (isRateLimitError(primaryErr)) {
          throw primaryErr;
        }
        const fallbackReady = (modelCooldownUntil.get(FALLBACK_MODEL) || 0) <= Date.now();
        if (isModelNotFoundError(primaryErr) && fallbackReady) {
          console.warn(`Lyrics enrichment: ${PRIMARY_MODEL} unavailable, trying ${FALLBACK_MODEL}`);
          parsed = await callModel(FALLBACK_MODEL);
        } else {
          throw primaryErr;
        }
      }

      const cachedMap = uniqueLines.map((text, idx) => ({
        key: normalizeKey(text),
        romanized:
          typeof parsed[idx]?.romanized === 'string' && parsed[idx].romanized.trim()
            ? parsed[idx].romanized.trim()
            : text,
        meaning:
          typeof parsed[idx]?.meaning === 'string' && parsed[idx].meaning.trim()
            ? parsed[idx].meaning.trim()
            : '',
      }));

      const lookup = new Map(cachedMap.map((item) => [item.key, item]));
      const hydrated = sanitized.map((l) => {
        const hit = lookup.get(normalizeKey(l.text));
        return {
          time: l.time,
          text: l.text,
          romanized: hit?.romanized || l.text,
          translation: hit?.meaning || '',
        };
      });

      const anyTranslated = hydrated.some((l) => Boolean(l.translation));
      if (anyTranslated) {
        setBoundedCache(enrichCache, cacheKey, cachedMap, ENRICH_CACHE_TTL_MS);
      }
      res.json({ lines: hydrated, enriched: anyTranslated, uniqueCount: uniqueLines.length });
    } catch (err) {
      if (isRateLimitError(err)) {
        const retryMs = parseRetryAfterMs(err);
        const retryAfterSec = Math.max(1, Math.ceil(retryMs / 1000));
        modelCooldownUntil.set(PRIMARY_MODEL, Date.now() + retryMs);
        console.warn(`Lyrics enrichment rate-limited (${PRIMARY_MODEL}); cooling down for ${retryAfterSec}s.`);
        res.status(429).json({
          lines: sanitized.map((l) => ({ time: l.time, text: l.text, romanized: l.text, translation: '' })),
          enriched: false,
          rateLimited: true,
          retryAfterSec,
          error: 'Translation quota reached temporarily. Showing original synced lyrics — try again shortly or upgrade your API key tier for higher limits.',
        });
        return;
      }

      const errMsg = err instanceof Error ? err.message : String(err ?? 'Unknown error');
      console.warn(`Lyrics enrichment error: ${errMsg.slice(0, 220)}`);
      res.status(502).json({
        lines: sanitized.map((l) => ({ time: l.time, text: l.text, romanized: l.text, translation: '' })),
        enriched: false,
        error: 'Could not translate lyrics right now. Showing original synced lyrics.',
      });
    }
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  // Create HTTP server so we can attach the /ws/translate Gemini Live WebSocket bridge
  const server = http.createServer(app);

  // Live Speech-to-Speech Translation bridge (gemini-4-live-translate on v1beta)
  const wss = new WebSocketServer({ server, path: '/ws/translate' });
  const ALLOWED_LANG_CODES = new Set([
    'en', 'hi', 'ta', 'te', 'ml', 'kn', 'pa', 'es', 'fr', 'de', 'ko', 'ja', 'ar', 'pt',
  ]);

  wss.on('connection', async (clientWs, req) => {
    const reqUrl = new URL(req.url || '/ws/translate', `http://localhost:${PORT}`);
    const requestedTarget = (reqUrl.searchParams.get('target') || 'en').toLowerCase().slice(0, 5);
    const targetLanguageCode = ALLOWED_LANG_CODES.has(requestedTarget) ? requestedTarget : 'en';

    if (!process.env.GEMINI_API_KEY) {
      clientWs.send(JSON.stringify({ error: 'Server Gemini API key is not configured.' }));
      clientWs.close();
      return;
    }

    let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    try {
      session = await liveAi.live.connect({
        model: 'gemini-4-live-translate',
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          translationConfig: {
            targetLanguageCode,
            echoTargetLanguage: false,
          },
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== 1) return;
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(JSON.stringify({ inputTranscript: content.inputTranscription.text }));
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(JSON.stringify({ outputTranscript: content.outputTranscription.text }));
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
              }
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
          },
          onerror: (err) => {
            console.error('Live translate session error:', err);
            if (clientWs.readyState === 1) {
              clientWs.send(JSON.stringify({ error: 'Live translation stream error.' }));
            }
          },
          onclose: () => {
            if (clientWs.readyState === 1) {
              clientWs.close();
            }
          },
        },
      });
      if (clientWs.readyState === 1) {
        clientWs.send(JSON.stringify({ ready: true, targetLanguageCode }));
      }
    } catch (err) {
      console.error('Failed to connect gemini-4-live-translate:', err);
      if (clientWs.readyState === 1) {
        clientWs.send(JSON.stringify({ error: 'Could not start live translation session.' }));
        clientWs.close();
      }
      return;
    }

    clientWs.on('message', (raw) => {
      if (!session) return;
      try {
        const msg = JSON.parse(raw.toString()) as { audio?: string };
        if (msg.audio && typeof msg.audio === 'string') {
          session.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        }
      } catch {
        // Ignore malformed client audio packet
      }
    });

    clientWs.on('close', () => {
      try {
        session?.close();
      } catch {
        // Ignore close race
      }
      session = null;
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Moni Music server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
