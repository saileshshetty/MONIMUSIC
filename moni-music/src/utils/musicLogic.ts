import type {
  Album,
  Artist,
  AudioQualityId,
  AudioQualityTier,
  EqPreset,
  LanguageId,
  ListeningEvent,
  MoodId,
  Playlist,
  RadioStation,
  RepeatMode,
  Track,
} from '../types/music';

export const AUDIO_QUALITIES: AudioQualityTier[] = [
  {
    id: 'low',
    label: 'Low',
    shortLabel: 'Low · 24k',
    bitrateLabel: '~24 kbps',
    codecLabel: 'HE-AAC v2',
    description: 'Uses minimal mobile data; best only for weak connections or spoken audio.',
    mbPerHour: 11,
    lowpassHz: 4200,
    stereoWidth: 0.35,
    bitDepthNote: 'Mono-focused · Ultra Data Saver',
  },
  {
    id: 'normal',
    label: 'Normal / Standard',
    shortLabel: 'Normal · 128k',
    bitrateLabel: '~96–128 kbps',
    codecLabel: 'AAC-LC',
    description: 'Everyday background listening with modest data usage.',
    mbPerHour: 56,
    lowpassHz: 11500,
    stereoWidth: 0.72,
    bitDepthNote: '16-bit · Balanced Everyday Stream',
  },
  {
    id: 'high',
    label: 'High',
    shortLabel: 'High · 256k',
    bitrateLabel: '~160–256 kbps',
    codecLabel: 'AAC / Ogg Vorbis',
    description: 'Noticeably cleaner highs and separation while staying practical for streaming.',
    mbPerHour: 115,
    lowpassHz: 16000,
    stereoWidth: 0.9,
    bitDepthNote: '16-bit · Crisp Stereo Separation',
  },
  {
    id: 'very_high',
    label: 'Very High',
    shortLabel: 'Very High · 320k',
    bitrateLabel: '~320 kbps',
    codecLabel: 'Ogg Vorbis / MP3',
    description: 'Near-transparent lossy audio unlocked free for every Moni Music listener.',
    mbPerHour: 144,
    lowpassHz: 19200,
    stereoWidth: 0.98,
    bitDepthNote: '16-bit · Near-Transparent Free Tier',
  },
  {
    id: 'lossless',
    label: 'Lossless / CD Quality',
    shortLabel: 'Lossless 24-bit',
    bitrateLabel: '16–24 bit / 44.1 kHz',
    codecLabel: 'FLAC / ALAC',
    description: 'Uncompressed studio detail with zero audio data thrown away. Completely free.',
    mbPerHour: 630,
    lowpassHz: 22050,
    stereoWidth: 1.0,
    bitDepthNote: '24-bit / 44.1 kHz · Bit-Perfect Free',
  },
];

export const EQ_BANDS = [
  { hz: 60, label: '60 Hz', name: 'Sub Bass' },
  { hz: 230, label: '230 Hz', name: 'Warmth' },
  { hz: 910, label: '910 Hz', name: 'Mids' },
  { hz: 3600, label: '3.6 kHz', name: 'Presence' },
  { hz: 14000, label: '14 kHz', name: 'Air' },
] as const;

export const EQ_PRESETS: EqPreset[] = [
  { id: 'flat', name: 'Flat', gains: [0, 0, 0, 0, 0] },
  { id: 'bass', name: 'Bass Boost', gains: [7, 5, 1, 0, 2] },
  { id: 'vocal', name: 'Vocal', gains: [-2, 1, 5, 4, 1] },
  { id: 'electronic', name: 'Electronic', gains: [6, 3, -1, 4, 6] },
  { id: 'classical', name: 'Classical', gains: [3, 2, -1, 2, 4] },
  { id: 'rock', name: 'Rock', gains: [5, 2, -2, 3, 5] },
  { id: 'latenight', name: 'Late Night', gains: [4, 2, 0, -2, -3] },
];

export function getAudioQualityTier(id: AudioQualityId): AudioQualityTier {
  return AUDIO_QUALITIES.find((q) => q.id === id) || AUDIO_QUALITIES[4];
}

export function clampEqGain(db: number): number {
  return Math.max(-12, Math.min(12, Math.round(db * 2) / 2));
}

export function estimateDataUsageMbPerHour(qualityId: AudioQualityId, dataSaver: boolean): number {
  if (dataSaver) return getAudioQualityTier('low').mbPerHour;
  return getAudioQualityTier(qualityId).mbPerHour;
}

// ---------- NOW PLAYING UI THEMES (10 CONCEPTS + CLASSIC) ----------
export interface PlayerUiOption {
  id:
    | 'classic'
    | 'turntable'
    | 'lyrics_spotlight'
    | 'spatial_orb'
    | 'radial_wave'
    | 'mood_aura'
    | 'stem_mixer'
    | 'dual_deck'
    | 'glass_card'
    | 'parametric_eq'
    | 'concert_stage';
  name: string;
  tagline: string;
  accent: [string, string];
}

export const PLAYER_UI_STYLES: PlayerUiOption[] = [
  { id: 'classic', name: 'Studio Classic', tagline: 'Balanced album art, spectrum bar, and synced lyrics split view', accent: ['#059669', '#7c3aed'] },
  { id: 'turntable', name: '3D Vinyl Turntable', tagline: 'Spinning vinyl disc, tonearm needle, RPM toggle & live waveform', accent: ['#1e293b', '#6366f1'] },
  { id: 'lyrics_spotlight', name: 'Live Lyrics Spotlight', tagline: 'Full-screen karaoke typography with gradient pulse & quick toggle', accent: ['#0ea5e9', '#8b5cf6'] },
  { id: 'spatial_orb', name: '3D Spatial Audio', tagline: 'Dynamic pulsing iridescent sphere with acoustic wave rings', accent: ['#22d3ee', '#a855f7'] },
  { id: 'radial_wave', name: 'Circular Radial Wave', tagline: 'Circular radial waveform & orbit scrub wheel around cover art', accent: ['#10b981', '#3b82f6'] },
  { id: 'mood_aura', name: 'Dynamic Mood Aura', tagline: 'Flowing luminous pastel aurora matching track energy & tempo', accent: ['#f9a8d4', '#a78bfa'] },
  { id: 'stem_mixer', name: 'Interactive Stem Mixer', tagline: 'Separate sliders & mute toggles for Vocals, Drums, Bass & Synth', accent: ['#6366f1', '#14b8a6'] },
  { id: 'dual_deck', name: 'Dual-Deck Live DJ', tagline: 'Twin waveform decks, BPM sync control, and live crossfader', accent: ['#2563eb', '#7c3aed'] },
  { id: 'glass_card', name: 'Minimalist Glass Card', tagline: 'Clean floating translucent frosted card inspired by Apple Music', accent: ['#94a3b8', '#4f46e5'] },
  { id: 'parametric_eq', name: 'Audiophile EQ View', tagline: 'Live frequency response curve, 5-band sliders & 24-bit DAC meter', accent: ['#059669', '#2563eb'] },
  { id: 'concert_stage', name: 'Live Concert Stage', tagline: 'Immersive stage visual backdrop with floating playback dock', accent: ['#0f172a', '#ec4899'] },
];

// ---------- EQ FREQUENCY RESPONSE CURVE (PURE MATH) ----------
export function computeEqResponseDb(gains: number[], freqHz: number): number {
  const safeFreq = Math.max(20, Math.min(20000, freqHz));
  const logF = Math.log10(safeFreq);
  let total = 0;
  EQ_BANDS.forEach((band, idx) => {
    const g = gains[idx] ?? 0;
    if (g === 0) return;
    const logB = Math.log10(band.hz);
    if (idx === 0) {
      // Low shelf: full below 60Hz, smooth rolloff above
      const weight = logF <= logB ? 1 : Math.exp(-Math.pow((logF - logB) / 0.58, 2));
      total += g * weight;
    } else if (idx === EQ_BANDS.length - 1) {
      // High shelf: full above 14kHz, smooth rolloff below
      const weight = logF >= logB ? 1 : Math.exp(-Math.pow((logF - logB) / 0.58, 2));
      total += g * weight;
    } else {
      const weight = Math.exp(-Math.pow((logF - logB) / 0.42, 2));
      total += g * weight;
    }
  });
  return Math.max(-14, Math.min(14, Number(total.toFixed(2))));
}

export function isJukeboxTitle(title: string, durationSec = 220): boolean {
  if (durationSec > 600 || durationSec < 35) return true;
  return /\b(jukebox|non[- ]?stop|full\s+album|all\s+songs|back\s+to\s+back|mashup|hits\s+vol|top\s+\d+|best\s+of|1\s*hour|30\s*min|compilation)\b/i.test(title);
}

// ---------- STRICT LANGUAGE FILTERING ----------
// Every discovery surface inside Moni Music MUST pass through these helpers
// so e.g. selecting Tamil + Telugu + Hindi NEVER leaks English, Kannada, etc.

function buildLanguageSet(selectedLanguages: LanguageId[]): Set<LanguageId> {
  return new Set(selectedLanguages);
}

export function filterArtistsByLanguages(artists: Artist[], selectedLanguages: LanguageId[]): Artist[] {
  if (selectedLanguages.length === 0) return [];
  const allowed = buildLanguageSet(selectedLanguages);
  return artists.filter((artist) => allowed.has(artist.language));
}

export function filterAlbumsByLanguages(albums: Album[], selectedLanguages: LanguageId[]): Album[] {
  if (selectedLanguages.length === 0) return [];
  const allowed = buildLanguageSet(selectedLanguages);
  return albums.filter((album) => allowed.has(album.language));
}

export function filterTracksByLanguages(tracks: Track[], selectedLanguages: LanguageId[]): Track[] {
  if (selectedLanguages.length === 0) return [];
  const allowed = buildLanguageSet(selectedLanguages);
  return tracks.filter((track) => track.isLocal || allowed.has(track.language));
}

export function filterRadioByLanguages(stations: RadioStation[], selectedLanguages: LanguageId[]): RadioStation[] {
  if (selectedLanguages.length === 0) return [];
  const allowed = buildLanguageSet(selectedLanguages);
  return stations.filter((station) => allowed.has(station.language));
}

export function filterPlaylistsByLanguages(playlists: Playlist[], tracks: Track[], selectedLanguages: LanguageId[]): Playlist[] {
  const allowed = buildLanguageSet(selectedLanguages);
  const trackMap = new Map(tracks.map((t) => [t.id, t]));
  return playlists.filter((pl) => {
    if (!pl.isSystem) return true; // always show user's own created playlists
    if (pl.languageScope && pl.languageScope.length > 0) {
      return pl.languageScope.some((lang) => allowed.has(lang));
    }
    return pl.trackIds.some((tid) => {
      const t = trackMap.get(tid);
      return t && allowed.has(t.language);
    });
  });
}

// ---------- SEARCH (INCLUDING LYRICS!) ----------
export interface SearchResult {
  tracks: Track[];
  lyricMatches: { track: Track; line: string }[];
  artists: Artist[];
  albums: Album[];
  playlists: Playlist[];
}

export function searchCatalog(
  query: string,
  catalog: { tracks: Track[]; artists: Artist[]; albums: Album[]; playlists: Playlist[] },
  selectedLanguages: LanguageId[],
  restrictLanguages = true
): SearchResult {
  const q = query.trim().toLowerCase();
  const allowedTracks = restrictLanguages
    ? filterTracksByLanguages(catalog.tracks, selectedLanguages)
    : catalog.tracks;
  const allowedArtists = restrictLanguages
    ? filterArtistsByLanguages(catalog.artists, selectedLanguages)
    : catalog.artists;
  const allowedAlbums = restrictLanguages
    ? filterAlbumsByLanguages(catalog.albums, selectedLanguages)
    : catalog.albums;
  const allowedPlaylists = restrictLanguages
    ? filterPlaylistsByLanguages(catalog.playlists, catalog.tracks, selectedLanguages)
    : catalog.playlists;

  if (!q) {
    return {
      tracks: allowedTracks.slice(0, 12),
      lyricMatches: [],
      artists: allowedArtists.slice(0, 12),
      albums: allowedAlbums.slice(0, 12),
      playlists: allowedPlaylists,
    };
  }

  const matchedTracks = allowedTracks.filter(
    (t) =>
      t.title.toLowerCase().includes(q) ||
      t.artistName.toLowerCase().includes(q) ||
      t.albumTitle.toLowerCase().includes(q) ||
      t.genre.toLowerCase().includes(q) ||
      t.mood.toLowerCase().includes(q) ||
      t.language.toLowerCase().includes(q)
  );

  const lyricMatches: { track: Track; line: string }[] = [];
  for (const t of allowedTracks) {
    const lineHit = t.lyrics.find(
      (l) => l.text.toLowerCase().includes(q) || (l.translation && l.translation.toLowerCase().includes(q))
    );
    if (lineHit) {
      lyricMatches.push({ track: t, line: lineHit.text });
    }
  }

  const artistNameMap = new Map(allowedArtists.map((a) => [a.id, a.name]));
  const matchedArtists = allowedArtists.filter(
    (a) =>
      a.name.toLowerCase().includes(q) ||
      a.industry.toLowerCase().includes(q) ||
      a.role.toLowerCase().includes(q) ||
      a.language.toLowerCase().includes(q)
  );

  const matchedAlbums = allowedAlbums.filter((al) => {
    const artistName = artistNameMap.get(al.artistId) || '';
    return (
      al.title.toLowerCase().includes(q) ||
      al.genre.toLowerCase().includes(q) ||
      artistName.toLowerCase().includes(q)
    );
  });

  const matchedPlaylists = allowedPlaylists.filter(
    (pl) => pl.name.toLowerCase().includes(q) || pl.description.toLowerCase().includes(q)
  );

  return {
    tracks: matchedTracks,
    lyricMatches,
    artists: matchedArtists,
    albums: matchedAlbums,
    playlists: matchedPlaylists,
  };
}

// ---------- PLAYBACK & QUEUE MATH ----------
export function computeNextTrackIndex(
  currentIndex: number,
  queueLength: number,
  repeat: RepeatMode,
  shuffle: boolean,
  rng: () => number = Math.random
): number {
  if (queueLength <= 0) return -1;
  if (repeat === 'one') return Math.max(0, Math.min(currentIndex, queueLength - 1));
  if (shuffle && queueLength > 1) {
    let next = Math.floor(rng() * queueLength);
    if (next === currentIndex) next = (currentIndex + 1) % queueLength;
    return next;
  }
  const candidate = currentIndex + 1;
  if (candidate < queueLength) return candidate;
  return repeat === 'all' ? 0 : -1;
}

export function computePrevTrackIndex(
  currentIndex: number,
  queueLength: number,
  currentTimeSec: number
): { index: number; restartCurrent: boolean } {
  if (queueLength <= 0) return { index: -1, restartCurrent: false };
  if (currentTimeSec > 3) return { index: currentIndex, restartCurrent: true };
  return { index: currentIndex > 0 ? currentIndex - 1 : queueLength - 1, restartCurrent: false };
}

export function moveQueueItem<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex < 0 || fromIndex >= list.length || toIndex < 0 || toIndex >= list.length || fromIndex === toIndex) {
    return list;
  }
  const copy = [...list];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

export function insertPlayNext(queue: string[], currentIndex: number, trackId: string): string[] {
  const withoutDuplicate = queue.filter((id, idx) => !(id === trackId && idx !== currentIndex));
  const insertAt = Math.min(Math.max(currentIndex + 1, 0), withoutDuplicate.length);
  const next = [...withoutDuplicate];
  next.splice(insertAt, 0, trackId);
  return next;
}

export function buildSmartShuffleQueue(
  baseTrackIds: string[],
  allTracks: Track[],
  selectedLanguages: LanguageId[],
  favoriteArtistIds: string[],
  rng: () => number = Math.random
): string[] {
  const allowedPool = filterTracksByLanguages(allTracks, selectedLanguages);
  const baseSet = new Set(baseTrackIds);
  const recommendations = allowedPool
    .filter((t) => !baseSet.has(t.id))
    .sort((a, b) => {
      const aFav = favoriteArtistIds.includes(a.artistId) ? 1 : 0;
      const bFav = favoriteArtistIds.includes(b.artistId) ? 1 : 0;
      return bFav - aFav;
    });

  const shuffledBase = [...baseTrackIds];
  for (let i = shuffledBase.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffledBase[i], shuffledBase[j]] = [shuffledBase[j], shuffledBase[i]];
  }

  // Interleave 1 recommended track from allowed languages every 2 base tracks
  const result: string[] = [];
  let recIdx = 0;
  for (let i = 0; i < shuffledBase.length; i++) {
    result.push(shuffledBase[i]);
    if ((i + 1) % 2 === 0 && recIdx < recommendations.length && result.length < 24) {
      result.push(recommendations[recIdx].id);
      recIdx++;
    }
  }
  return result;
}

// ---------- LYRICS ----------
export function findActiveLyricIndex(lyrics: { time: number }[], currentTimeSec: number): number {
  if (!lyrics || lyrics.length === 0) return -1;
  const safeNow = Number.isFinite(currentTimeSec) ? currentTimeSec : 0;
  let active = 0;
  let bestTime = -Infinity;
  for (let i = 0; i < lyrics.length; i++) {
    const t = Number(lyrics[i]?.time);
    if (!Number.isFinite(t)) continue;
    if (t <= safeNow + 0.25 && t >= bestTime) {
      bestTime = t;
      active = i;
    }
  }
  return active;
}

// ---------- TIME FORMATTERS ----------
export function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatTotalDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  if (hrs > 0) return `${hrs} hr ${mins} min`;
  return `${mins} min`;
}

// ---------- SLEEP TIMER FADE-OUT MATH ----------
export function computeSleepFadeMultiplier(remainingSeconds: number, fadeSeconds = 8): number {
  if (!Number.isFinite(remainingSeconds) || remainingSeconds <= 0) return 0;
  if (fadeSeconds <= 0 || remainingSeconds >= fadeSeconds) return 1;
  // Smooth equal-power ease-out curve for natural fade to silence
  const ratio = Math.max(0, Math.min(1, remainingSeconds / fadeSeconds));
  return Math.sin((ratio * Math.PI) / 2);
}

export function formatSleepCountdown(remainingSeconds: number): string {
  const safe = Math.max(0, Math.ceil(remainingSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// ---------- PERSONALIZED MIXES & WRAPPED ----------
export function buildDailyMixes(
  tracks: Track[],
  selectedLanguages: LanguageId[],
  favoriteArtistIds: string[]
): Playlist[] {
  const allowed = filterTracksByLanguages(tracks, selectedLanguages);
  if (allowed.length === 0) return [];

  const favTracks = allowed.filter((t) => favoriteArtistIds.includes(t.artistId));
  const mix1 = [...favTracks, ...allowed.filter((t) => !favoriteArtistIds.includes(t.artistId))].slice(0, 8);
  const discover = [...allowed].reverse().slice(0, 8);
  const chillSet = allowed.filter((t) => t.mood === 'chill' || t.mood === 'romance' || t.mood === 'focus');
  const energySet = allowed.filter((t) => t.mood === 'workout' || t.mood === 'party' || t.mood === 'roadtrip');

  const coverPool = Array.from(new Set(allowed.map((t) => t.coverImage)));
  const pickCover = (idx: number, fallback?: string) => coverPool[idx % coverPool.length] || fallback;

  return [
    {
      id: 'sys-daily-1',
      name: 'Daily Mix 1',
      description: 'Curated from your picked artists in HD streaming',
      trackIds: mix1.map((t) => t.id),
      createdAt: 0,
      updatedAt: 0,
      isSystem: true,
      languageScope: selectedLanguages,
      coverImage: pickCover(0, mix1[0]?.coverImage),
      palette: ['#065f46', '#4c1d95'],
    },
    {
      id: 'sys-discover-weekly',
      name: 'Discover Weekly',
      description: 'Fresh picks strictly within your chosen languages',
      trackIds: discover.map((t) => t.id),
      createdAt: 0,
      updatedAt: 0,
      isSystem: true,
      languageScope: selectedLanguages,
      coverImage: pickCover(1, discover[0]?.coverImage),
      palette: ['#4c1d95', '#0f766e'],
    },
    {
      id: 'sys-late-night',
      name: 'Late-Night Acoustics',
      description: 'Mellow ballads, rain melodies, and quiet studio takes',
      trackIds: (chillSet.length ? chillSet : allowed).slice(0, 8).map((t) => t.id),
      createdAt: 0,
      updatedAt: 0,
      isSystem: true,
      languageScope: selectedLanguages,
      coverImage: pickCover(2, (chillSet[0] || allowed[0])?.coverImage),
      palette: ['#1e1b4b', '#0f766e'],
    },
    {
      id: 'sys-energy-boost',
      name: 'High-Voltage Sessions',
      description: 'Workout anthems, mass beats, and road-trip energy',
      trackIds: (energySet.length ? energySet : allowed).slice(0, 8).map((t) => t.id),
      createdAt: 0,
      updatedAt: 0,
      isSystem: true,
      languageScope: selectedLanguages,
      coverImage: pickCover(3, (energySet[0] || allowed[0])?.coverImage),
      palette: ['#047857', '#7c3aed'],
    },
  ];
}

export function buildBlendPlaylist(
  friendName: string,
  tracks: Track[],
  selectedLanguages: LanguageId[],
  likedTrackIds: string[]
): Playlist {
  const allowed = filterTracksByLanguages(tracks, selectedLanguages);
  const likedAllowed = allowed.filter((t) => likedTrackIds.includes(t.id));
  const others = allowed.filter((t) => !likedTrackIds.includes(t.id));
  const combined = [...likedAllowed.slice(0, 4), ...others.slice(0, 6)];
  return {
    id: `blend-${Date.now()}`,
    name: `Moni Blend · You & ${friendName}`,
    description: `Auto-generated shared mix blending your favorites with ${friendName}'s taste.`,
    trackIds: (combined.length > 0 ? combined : allowed.slice(0, 8)).map((t) => t.id),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    isBlend: true,
    blendFriend: friendName,
    isCollaborative: true,
    collaborators: ['You', friendName],
    palette: ['#059669', '#7c3aed'],
  };
}

export function buildWrappedStats(
  history: ListeningEvent[],
  tracks: Track[],
  artists: Artist[],
  selectedLanguages: LanguageId[]
) {
  const allowedTracks = filterTracksByLanguages(tracks, selectedLanguages);
  const trackMap = new Map(tracks.map((t) => [t.id, t]));
  const artistMap = new Map(artists.map((a) => [a.id, a]));

  const relevantHistory = history.filter((ev) => selectedLanguages.includes(ev.language));
  const totalSeconds = relevantHistory.reduce((acc, ev) => acc + Math.max(ev.secondsListened, 45), 0);
  const minutesListened = Math.max(Math.round(totalSeconds / 60), relevantHistory.length > 0 ? 12 : 148);

  const artistCounts = new Map<string, number>();
  const langCounts = new Map<LanguageId, number>();
  const moodCounts = new Map<MoodId, number>();

  for (const ev of relevantHistory) {
    artistCounts.set(ev.artistId, (artistCounts.get(ev.artistId) || 0) + 1);
    langCounts.set(ev.language, (langCounts.get(ev.language) || 0) + 1);
    const t = trackMap.get(ev.trackId);
    if (t) moodCounts.set(t.mood, (moodCounts.get(t.mood) || 0) + 1);
  }

  let topArtistId = allowedTracks[0]?.artistId || '';
  let topArtistScore = -1;
  for (const [aid, count] of artistCounts) {
    if (count > topArtistScore) {
      topArtistScore = count;
      topArtistId = aid;
    }
  }

  let topLanguage: LanguageId = selectedLanguages[0] || 'tamil';
  let topLangScore = -1;
  for (const [lid, count] of langCounts) {
    if (count > topLangScore) {
      topLangScore = count;
      topLanguage = lid;
    }
  }

  const topTracks = allowedTracks.slice(0, 5);
  const topArtist = artistMap.get(topArtistId) || artists.find((a) => selectedLanguages.includes(a.language)) || artists[0];

  return {
    minutesListened,
    tracksPlayed: Math.max(relevantHistory.length, 24),
    topArtist,
    topLanguage,
    topTracks,
    topMood: ([...moodCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 'romance') as MoodId,
    losslessShare: 88,
  };
}

// ---------- SPOTIFY-STYLE SMART MOOD AUTOPLAY ----------
export type VibeMoodId = 'sad' | 'mass' | 'romantic' | 'lofi' | 'party' | 'melody';

const VIBE_LABELS: Record<VibeMoodId, string> = {
  sad: 'Sad & Soulful',
  mass: 'Mass Beats',
  romantic: 'Romantic Melodies',
  lofi: 'Lo-Fi & Chill',
  party: 'Party & Dance',
  melody: 'Feel-Good Melody',
};

const VIBE_PATTERNS: Array<{ mood: VibeMoodId; pattern: RegExp }> = [
  {
    mood: 'sad',
    pattern:
      /\b(sad|broken|heartbreak|tears|pain|miss\s+you|alone|lonely|goodbye|farewell|cry|crying|hurt|separation|memories|bewafa|dard|tanha|vidaai|khamosh|ennai\s+vittu|po\s+nee\s+po|kanave|pirivu|marandhen|sogam|badha|viraham|prema\s+katha|emotional|soulful|unplugged|acoustic\s+sad)\b/i,
  },
  {
    mood: 'mass',
    pattern:
      /\b(mass|kuthu|bgm|theme|beast|badass|bloody|anthem|rage|hype|boss|king|villain|kgf|salaar|vikram|jailer|leo|pushpa|rrr|hukum|dheera|sultan|rocky|raavana|beast\s+mode|monster|power|workout|gym|energetic|attitude|swag|entry|teaser|massy|fire|beastmode|kaathalae)\b/i,
  },
  {
    mood: 'party',
    pattern:
      /\b(party|dance|club|dj|remix|beat|groovy|bhangra|disco|nach|naatu|item|celebration|festival|wedding|sangeet|baila|rowdy|arabic\s+kuthu|vaathi\s+coming|butta\s+bomma|oo\s+antava|kala\s+chashma|bom\s+diggy|turn\s+up|night\s+out|pop|edm)\b/i,
  },
  {
    mood: 'lofi',
    pattern:
      /\b(lo-?fi|chill|slowed|reverb|ambient|calm|sleep|rain|night\s+drive|relax|peace|study|focus|soft|dreamy|breeze|sunset|midnight|cafe|mellow|velvet|breezy|unplugged|piano|instrumental)\b/i,
  },
  {
    mood: 'romantic',
    pattern:
      /\b(love|romantic|romance|kadhal|prema|pyaar|ishq|mohabbat|dil|heart|sweetheart|forever|crush|first\s+love|soulmate|kiss|hug|darling|baby|jaanu|sanam|tum\s+hi\s+ho|kesariya|munbe\s+vaa|venmegam|uyire|buttabomma|samajavaragamana|inayae|kannaana|enna\s+solla|vaseegara|neethanae|megham|kaathal|darling|duet|melody|love\s+today|roja)\b/i,
  },
];

export function detectTrackMood(title: string, extraText = ''): VibeMoodId {
  const hay = `${title} ${extraText}`.toLowerCase();
  for (const { mood, pattern } of VIBE_PATTERNS) {
    if (pattern.test(hay)) return mood;
  }
  if (/melody|classical|acoustic|vocal|ballad/i.test(hay)) return 'melody';
  return 'romantic';
}

export function getVibeMoodLabel(mood: VibeMoodId): string {
  return VIBE_LABELS[mood];
}

export function pickSimilarMoodNextTrack(
  currentTrack: Track,
  candidatePool: Track[],
  recentTrackIds: string[] = []
): { track: Track; mood: VibeMoodId } | null {
  const currentMood = detectTrackMood(
    currentTrack.title,
    `${currentTrack.albumTitle} ${currentTrack.genre} ${currentTrack.mood}`
  );
  const recentSet = new Set(recentTrackIds.slice(0, 6));
  const candidates = candidatePool.filter(
    (t) => t.id !== currentTrack.id && (Boolean(t.youtubeVideoId) || Boolean(t.isLocal))
  );
  if (candidates.length === 0) return null;

  const fresh = candidates.filter((t) => !recentSet.has(t.id));
  const pool = fresh.length > 0 ? fresh : candidates;

  const scoreTrack = (t: Track): number => {
    const mood = detectTrackMood(t.title, `${t.albumTitle} ${t.genre} ${t.mood}`);
    let score = 0;
    if (mood === currentMood) score += 50;
    if (t.language === currentTrack.language) score += 30;
    if (t.artistId === currentTrack.artistId) score += 10;
    if (t.youtubeVideoId) score += 8;
    return score;
  };

  const ranked = [...pool].sort((a, b) => scoreTrack(b) - scoreTrack(a));
  const topScore = scoreTrack(ranked[0]);
  const topBucket = ranked.filter((t) => scoreTrack(t) === topScore);
  const chosen = topBucket[Math.floor(Math.random() * topBucket.length)] || ranked[0];
  return chosen ? { track: chosen, mood: currentMood } : null;
}

