import { ART } from '../data/catalog';
import { cleanSongTitle, detectSongLanguage } from './mediaHelpers';
import { detectTrackMood } from './musicLogic';
import type { Album, LanguageId, LyricLine, Track } from '../types/music';

export interface YouTubeSearchItem {
  videoId: string;
  title: string;
  artistName: string;
  albumTitle?: string;
  thumbnail: string;
  duration: number;
  year: number;
  language: LanguageId;
  category: 'cinema' | 'album';
  plays?: string;
}

export interface YouTubeMovieAlbumPayload {
  id: string;
  playlistId?: string;
  title: string;
  artistName: string;
  thumbnail: string;
  year: number;
  language: LanguageId;
  type: 'Soundtrack' | 'Album' | 'Playlist';
  tracks: YouTubeSearchItem[];
}

export interface MappedMovieAlbum {
  album: Album;
  tracks: Track[];
  typeLabel: 'Soundtrack' | 'Album' | 'Playlist';
}

const YT_SEARCH_CACHE_KEY = 'moni_yt_search_cache_v2';
const YT_RESOLVE_CACHE_KEY = 'moni_yt_resolve_cache_v1';
const YT_SAVED_LIBRARY_KEY = 'moni_yt_saved_library_v2';
const YT_CACHE_MAX_QUERIES = 40;
const YT_SAVED_LIBRARY_MAX = 120;
const YT_SEARCH_TTL_MS = 24 * 60 * 60 * 1000;

interface CachedSearchRecord {
  savedAt: number;
  items: YouTubeSearchItem[];
  albums: YouTubeMovieAlbumPayload[];
}

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function getSavedYouTubeLibrary(): Track[] {
  const raw = readJsonStorage<Track[]>(YT_SAVED_LIBRARY_KEY, []);
  return Array.isArray(raw) ? raw.filter((t) => Boolean(t?.id && t?.youtubeVideoId)) : [];
}

export function saveTracksToYouTubeLibrary(tracks: Track[]): void {
  const valid = tracks.filter((t) => Boolean(t.youtubeVideoId));
  if (valid.length === 0) return;
  const existing = getSavedYouTubeLibrary();
  const map = new Map<string, Track>();
  for (const t of valid) map.set(t.id, t);
  for (const t of existing) if (!map.has(t.id)) map.set(t.id, t);
  writeJsonStorage(YT_SAVED_LIBRARY_KEY, Array.from(map.values()).slice(0, YT_SAVED_LIBRARY_MAX));
}

function readCachedSearch(cacheKey: string): CachedSearchRecord | null {
  const store = readJsonStorage<Record<string, CachedSearchRecord>>(YT_SEARCH_CACHE_KEY, {});
  const hit = store[cacheKey];
  if (!hit || !Array.isArray(hit.items)) return null;
  if (Date.now() - hit.savedAt > YT_SEARCH_TTL_MS) return null;
  return hit;
}

function writeCachedSearch(cacheKey: string, items: YouTubeSearchItem[], albums: YouTubeMovieAlbumPayload[]): void {
  const store = readJsonStorage<Record<string, CachedSearchRecord>>(YT_SEARCH_CACHE_KEY, {});
  delete store[cacheKey];
  store[cacheKey] = { savedAt: Date.now(), items, albums };
  const keys = Object.keys(store);
  while (keys.length > YT_CACHE_MAX_QUERIES) {
    const oldest = keys.shift();
    if (oldest) delete store[oldest];
  }
  writeJsonStorage(YT_SEARCH_CACHE_KEY, store);
}

function mapVibeToTrackMood(vibe: ReturnType<typeof detectTrackMood>): Track['mood'] {
  if (vibe === 'mass') return 'workout';
  if (vibe === 'party') return 'party';
  if (vibe === 'lofi') return 'chill';
  if (vibe === 'sad' || vibe === 'melody' || vibe === 'romantic') return 'romance';
  return 'romance';
}

export function mapYouTubeItemToTrack(item: YouTubeSearchItem, fallbackLang: LanguageId, idx = 0): Track {
  const cleanedTitle = cleanSongTitle(item.title) || item.title;
  const resolvedLang = detectSongLanguage(
    { title: item.title, artist: item.artistName, album: item.albumTitle },
    item.language || fallbackLang
  );
  const vibe = detectTrackMood(cleanedTitle, `${item.albumTitle || ''} ${item.artistName}`);
  const sharpCover = item.videoId
    ? `https://i.ytimg.com/vi/${item.videoId}/maxresdefault.jpg`
    : item.thumbnail || ART.midnightWaves;
  return {
    id: `yt-${item.videoId}`,
    source: 'youtube',
    youtubeVideoId: item.videoId,
    title: cleanedTitle,
    artistId: `yt-artist-${item.artistName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    artistName: item.artistName,
    albumId: `yt-alb-${(item.albumTitle || item.videoId).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    albumTitle: cleanSongTitle(item.albumTitle) || (item.category === 'cinema' ? 'Cinema Soundtrack' : 'Official Album'),
    language: resolvedLang,
    duration: item.duration,
    genre: item.category === 'cinema' ? 'Cinema Song' : 'Album Song',
    mood: mapVibeToTrackMood(vibe),
    year: item.year,
    plays: item.plays && item.plays !== 'YouTube Official' ? item.plays : 'YouTube Official',
    isNewRelease: item.year >= 2024,
    songCategory: item.category,
    formatLabel: 'HD Audio · YouTube Official',
    coverImage: sharpCover,
    palette: item.category === 'cinema' ? ['#065f46', '#1e1b4b'] : ['#4c1d95', '#0f172a'],
    lyrics: [],
    synth: {
      bpm: 100,
      rootMidi: 57,
      scale: 'minor',
      style: 'melody',
      chords: [0, 3, 4, 5],
      seed: idx + 1,
    },
  };
}

function mapMovieAlbum(raw: YouTubeMovieAlbumPayload, lang: LanguageId): MappedMovieAlbum {
  const mappedTracks = raw.tracks.map((t, i) => ({
    ...mapYouTubeItemToTrack(t, lang, i),
    albumId: raw.id,
    albumTitle: raw.title,
  }));
  const album: Album = {
    id: raw.id,
    title: cleanSongTitle(raw.title) || raw.title,
    artistId: `yt-artist-${raw.artistName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    language: detectSongLanguage({ title: raw.title, artist: raw.artistName }, raw.language || lang),
    year: raw.year,
    type: raw.type === 'Playlist' ? 'Soundtrack' : raw.type,
    coverImage: mappedTracks[0]?.coverImage || raw.thumbnail || ART.cinemaTwilight,
    palette: ['#065f46', '#4c1d95'],
    genre: raw.type === 'Playlist' ? 'Movie Playlist' : 'Movie Soundtrack',
  };
  return { album, tracks: mappedTracks, typeLabel: raw.type };
}

export async function checkYouTubeStatus(): Promise<boolean> {
  try {
    const resp = await fetch('/api/youtube/status');
    if (!resp.ok) return false;
    const data = (await resp.json()) as { configured?: boolean };
    return Boolean(data.configured);
  } catch {
    return false;
  }
}

export async function fetchYouTubeSuggestions(query: string, language: LanguageId | 'all'): Promise<{
  suggestions: string[];
  quickSongs: Track[];
}> {
  const qLower = query.trim().toLowerCase();
  const fallbackLang: LanguageId = language === 'all' ? 'hindi' : language;

  // Check cached searches first to spend 0 API quota on autocomplete!
  const cachedLibrary = getSavedYouTubeLibrary().filter(
    (t) =>
      t.title.toLowerCase().includes(qLower) ||
      t.artistName.toLowerCase().includes(qLower) ||
      t.albumTitle.toLowerCase().includes(qLower)
  );
  if (cachedLibrary.length >= 3) {
    return {
      suggestions: [`${qLower} song`, `${qLower} movie album`, qLower, `${qLower} soundtrack`],
      quickSongs: cachedLibrary.slice(0, 5),
    };
  }

  try {
    const url = new URL('/api/youtube/suggest', window.location.origin);
    url.searchParams.set('q', query);
    url.searchParams.set('lang', language);
    const resp = await fetch(url.toString());
    if (!resp.ok) return { suggestions: [], quickSongs: cachedLibrary.slice(0, 5) };
    const data = (await resp.json()) as { suggestions?: string[]; quickSongs?: YouTubeSearchItem[] };
    const mapped = (data.quickSongs || []).map((item, idx) => mapYouTubeItemToTrack(item, fallbackLang, idx));
    if (mapped.length > 0) saveTracksToYouTubeLibrary(mapped);
    return {
      suggestions: data.suggestions || [],
      quickSongs: mapped.length > 0 ? mapped : cachedLibrary.slice(0, 5),
    };
  } catch {
    return { suggestions: [], quickSongs: cachedLibrary.slice(0, 5) };
  }
}

export async function fetchYouTubeSongs(params: {
  query?: string;
  language: LanguageId | 'all';
  type?: 'cinema' | 'album' | 'all';
  maxResults?: number;
  includeAlbums?: boolean;
}): Promise<{
  configured: boolean;
  items: Track[];
  albums: MappedMovieAlbum[];
  error?: string;
  quotaExceeded?: boolean;
  fromCache?: boolean;
}> {
  const maxResults = params.maxResults || 15;
  const fallbackLang: LanguageId = params.language === 'all' ? 'hindi' : params.language;
  const normQ = (params.query || '').trim().toLowerCase();
  const cacheKey = `${params.language}|${params.type || 'all'}|${maxResults}|${normQ}`;

  // Always check localStorage cache FIRST (0 API quota!)
  const cached = readCachedSearch(cacheKey);
  if (cached && cached.items.length > 0) {
    const items = cached.items.map((item, idx) => mapYouTubeItemToTrack(item, fallbackLang, idx));
    const albums = (cached.albums || []).map((alb) => mapMovieAlbum(alb, fallbackLang));
    return { configured: true, items, albums, fromCache: true };
  }

  try {
    const url = new URL('/api/youtube/search', window.location.origin);
    if (params.query) url.searchParams.set('q', params.query);
    url.searchParams.set('lang', params.language);
    if (params.type) url.searchParams.set('type', params.type);
    if (params.includeAlbums === false) url.searchParams.set('includeAlbums', '0');
    url.searchParams.set('maxResults', String(maxResults));

    const resp = await fetch(url.toString());
    const data = (await resp.json()) as {
      configured?: boolean;
      items?: YouTubeSearchItem[];
      albums?: YouTubeMovieAlbumPayload[];
      error?: string;
      quotaExceeded?: boolean;
    };

    const isQuota =
      Boolean(data.quotaExceeded) ||
      Boolean(data.error && /quota|daily search limit/i.test(data.error));

    if (!resp.ok || isQuota) {
      // Serve matching saved/cached library songs gracefully instead of crashing!
      const saved = getSavedYouTubeLibrary();
      const filteredSaved = normQ
        ? saved.filter(
            (t) =>
              t.title.toLowerCase().includes(normQ) ||
              t.artistName.toLowerCase().includes(normQ) ||
              t.albumTitle.toLowerCase().includes(normQ)
          )
        : saved;
      return {
        configured: Boolean(data.configured ?? true),
        items: filteredSaved,
        albums: [],
        error: isQuota
          ? undefined
          : data.error || 'Could not load songs from YouTube right now.',
        quotaExceeded: false,
      };
    }

    const rawItems = data.items || [];
    const rawAlbums = data.albums || [];
    if (rawItems.length > 0) {
      writeCachedSearch(cacheKey, rawItems, rawAlbums);
    }
    const items = rawItems.map((item, idx) => mapYouTubeItemToTrack(item, fallbackLang, idx));
    if (items.length > 0) saveTracksToYouTubeLibrary(items);
    const albums = rawAlbums.map((alb) => mapMovieAlbum(alb, fallbackLang));
    for (const a of albums) {
      if (a.tracks.length > 0) saveTracksToYouTubeLibrary(a.tracks);
    }
    return { configured: true, items, albums, error: data.error, quotaExceeded: isQuota };
  } catch {
    return {
      configured: false,
      items: getSavedYouTubeLibrary(),
      albums: [],
      error: 'Unable to reach YouTube search right now — showing saved/cached songs.',
    };
  }
}

export async function fetchArtistCatalogFromYouTube(
  artistName: string,
  artistId: string,
  language: LanguageId
): Promise<{ items: Track[]; albums: MappedMovieAlbum[] }> {
  const cacheKey = `artist|${language}|${artistName.trim().toLowerCase()}`;
  const cached = readCachedSearch(cacheKey);
  if (cached && cached.items.length > 0) {
    const items = cached.items.map((item, idx) => ({
      ...mapYouTubeItemToTrack(item, language, idx),
      artistId,
    }));
    const albums = (cached.albums || []).map((raw) => {
      const mapped = mapMovieAlbum(raw, language);
      mapped.album.artistId = artistId;
      mapped.tracks = mapped.tracks.map((t) => ({ ...t, artistId }));
      return mapped;
    });
    return { items, albums };
  }

  try {
    const url = new URL('/api/youtube/artist', window.location.origin);
    url.searchParams.set('name', artistName);
    url.searchParams.set('lang', language);
    const resp = await fetch(url.toString());
    if (!resp.ok) return { items: [], albums: [] };
    const data = (await resp.json()) as {
      items?: YouTubeSearchItem[];
      albums?: YouTubeMovieAlbumPayload[];
    };
    const rawItems = data.items || [];
    const rawAlbums = data.albums || [];
    if (rawItems.length > 0) writeCachedSearch(cacheKey, rawItems, rawAlbums);
    const items = rawItems.map((item, idx) => ({
      ...mapYouTubeItemToTrack(item, language, idx),
      artistId,
    }));
    if (items.length > 0) saveTracksToYouTubeLibrary(items);
    const albums = rawAlbums.map((raw) => {
      const mapped = mapMovieAlbum(raw, language);
      mapped.album.artistId = artistId;
      mapped.tracks = mapped.tracks.map((t) => ({ ...t, artistId }));
      return mapped;
    });
    return { items, albums };
  } catch {
    return { items: [], albums: [] };
  }
}

const LRCLIB_LOCAL_CACHE_KEY = 'moni_lrclib_v3';
const MAX_LRCLIB_CACHE_ENTRIES = 60;

type CachedLrcPayload = {
  found: boolean;
  synced: boolean;
  matchedTitle?: string;
  language?: LanguageId;
  enriched?: boolean;
  lines: LyricLine[];
};

function readLrcCache(): Record<string, CachedLrcPayload> {
  return readJsonStorage<Record<string, CachedLrcPayload>>(LRCLIB_LOCAL_CACHE_KEY, {});
}

function writeLrcCache(key: string, payload: CachedLrcPayload) {
  const store = readLrcCache();
  delete store[key];
  store[key] = payload;
  const keys = Object.keys(store);
  while (keys.length > MAX_LRCLIB_CACHE_ENTRIES) {
    const oldest = keys.shift();
    if (oldest) delete store[oldest];
  }
  writeJsonStorage(LRCLIB_LOCAL_CACHE_KEY, store);
}

export async function fetchLiveLyrics(
  title: string,
  artistName: string,
  duration: number,
  language?: LanguageId,
  albumTitle?: string
): Promise<CachedLrcPayload> {
  const cleaned = cleanSongTitle(title) || title;
  const detectedLang = detectSongLanguage(
    { title, artist: artistName, album: albumTitle },
    language || 'hindi'
  );
  const cacheKey = `${detectedLang}|${cleaned.trim().toLowerCase()}|${artistName.trim().toLowerCase()}`;
  const cached = readLrcCache()[cacheKey];
  if (cached && cached.found && cached.lines.length > 0) {
    return cached;
  }

  try {
    const url = new URL('/api/lyrics', window.location.origin);
    url.searchParams.set('title', title);
    url.searchParams.set('artist', artistName);
    if (albumTitle) url.searchParams.set('album', albumTitle);
    url.searchParams.set('duration', String(Math.round(duration || 210)));
    url.searchParams.set('lang', detectedLang);
    const resp = await fetch(url.toString());
    if (!resp.ok) return { found: false, synced: false, lines: [] };
    const data = (await resp.json()) as {
      found?: boolean;
      synced?: boolean;
      enriched?: boolean;
      matchedTitle?: string;
      language?: LanguageId;
      lines?: { time: number; text: string; romanized?: string; translation?: string }[];
    };
    const payload: CachedLrcPayload = {
      found: Boolean(data.found && data.lines && data.lines.length > 0),
      synced: Boolean(data.synced),
      enriched: Boolean(data.enriched),
      language: data.language || detectedLang,
      matchedTitle: data.matchedTitle,
      lines: (data.lines || []).map((l) => ({
        time: Number.isFinite(Number(l.time)) ? Number(l.time) : 0,
        text: l.text,
        ...(l.romanized ? { romanized: l.romanized } : {}),
        ...(l.translation ? { translation: l.translation } : {}),
      })),
    };
    if (payload.found) writeLrcCache(cacheKey, payload);
    return payload;
  } catch {
    return { found: false, synced: false, lines: [] };
  }
}

export interface LyricsEnrichResult {
  lines: LyricLine[] | null;
  enriched: boolean;
  rateLimited?: boolean;
  error?: string;
  fromCache?: boolean;
}

const LYRIC_ENRICH_CACHE_KEY = 'moni_lyric_enrich_v2';
const MAX_LOCAL_ENRICH_SONGS = 40;

function readLocalEnrichCache(): Record<string, LyricLine[]> {
  return readJsonStorage<Record<string, LyricLine[]>>(LYRIC_ENRICH_CACHE_KEY, {});
}

function writeLocalEnrichCache(key: string, lines: LyricLine[]) {
  const store = readLocalEnrichCache();
  delete store[key];
  store[key] = lines;
  const keys = Object.keys(store);
  while (keys.length > MAX_LOCAL_ENRICH_SONGS) {
    const oldest = keys.shift();
    if (oldest) delete store[oldest];
  }
  writeJsonStorage(LYRIC_ENRICH_CACHE_KEY, store);
}

export async function enrichLyricsWithGemini(
  title: string,
  language: LanguageId,
  lines: LyricLine[]
): Promise<LyricsEnrichResult> {
  if (lines.length === 0) return { lines: null, enriched: false };

  const cacheKey = `${title.trim().toLowerCase()}|${language}|${lines.length}|${(lines[0]?.text || '').trim().slice(0, 28)}`;
  const cachedLines = readLocalEnrichCache()[cacheKey];
  if (Array.isArray(cachedLines) && cachedLines.length === lines.length && cachedLines.some((l) => Boolean(l.translation))) {
    return { lines: cachedLines, enriched: true, fromCache: true };
  }

  try {
    const resp = await fetch('/api/lyrics/enrich', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        language,
        lines: lines.slice(0, 120).map((l) => ({ time: l.time, text: l.text })),
      }),
    });

    const data = (await resp.json().catch(() => ({}))) as {
      enriched?: boolean;
      rateLimited?: boolean;
      error?: string;
      lines?: Array<{ time: number; text: string; romanized?: string; translation?: string }>;
    };

    if (resp.status === 429 || data.rateLimited) {
      return {
        lines: null,
        enriched: false,
        rateLimited: true,
        error:
          data.error ||
          'Translation quota reached temporarily. Showing original synced lyrics.',
      };
    }

    if (!resp.ok || !Array.isArray(data.lines) || data.lines.length === 0) {
      return { lines: null, enriched: false, error: data.error };
    }

    const mapped = data.lines.map((l, idx) => ({
      time: typeof l.time === 'number' ? l.time : lines[idx]?.time ?? 0,
      text: typeof l.text === 'string' && l.text ? l.text : lines[idx]?.text ?? '',
      romanized: l.romanized || lines[idx]?.text || '',
      translation: l.translation || '',
    }));

    const isEnriched = Boolean(data.enriched && mapped.some((l) => Boolean(l.translation)));
    if (isEnriched) writeLocalEnrichCache(cacheKey, mapped);
    return { lines: mapped, enriched: isEnriched };
  } catch {
    return { lines: null, enriched: false };
  }
}

export async function resolveCatalogTrackYouTube(
  title: string,
  artistName: string,
  language: LanguageId
): Promise<{
  found: boolean;
  videoId: string | null;
  duration?: number;
  thumbnail?: string;
  quotaExceeded?: boolean;
}> {
  const cacheKey = `${language}|${title.trim().toLowerCase()}|${artistName.trim().toLowerCase()}`;
  const store = readJsonStorage<
    Record<string, { videoId: string; duration?: number; thumbnail?: string }>
  >(YT_RESOLVE_CACHE_KEY, {});
  if (store[cacheKey]?.videoId) {
    return { found: true, ...store[cacheKey] };
  }

  try {
    const url = new URL('/api/youtube/resolve', window.location.origin);
    url.searchParams.set('title', title);
    url.searchParams.set('artist', artistName);
    url.searchParams.set('lang', language);
    const resp = await fetch(url.toString());
    const data = (await resp.json().catch(() => ({}))) as {
      found?: boolean;
      videoId?: string | null;
      duration?: number;
      thumbnail?: string;
      quotaExceeded?: boolean;
      error?: string;
    };
    const isQuota =
      resp.status === 429 ||
      Boolean(data.quotaExceeded) ||
      Boolean(data.error && /quota|daily search limit/i.test(data.error));
    if (!resp.ok) return { found: false, videoId: null, quotaExceeded: isQuota };
    if (data.found && data.videoId) {
      store[cacheKey] = {
        videoId: data.videoId,
        duration: data.duration,
        thumbnail: data.thumbnail,
      };
      writeJsonStorage(YT_RESOLVE_CACHE_KEY, store);
    }
    return {
      found: Boolean(data.found && data.videoId),
      videoId: data.videoId || null,
      duration: data.duration,
      thumbnail: data.thumbnail,
      quotaExceeded: isQuota,
    };
  } catch {
    return { found: false, videoId: null };
  }
}
