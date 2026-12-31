export type LanguageId =
  | 'tamil'
  | 'telugu'
  | 'hindi'
  | 'malayalam'
  | 'kannada'
  | 'punjabi'
  | 'english'
  | 'korean';

export interface LanguageOption {
  id: LanguageId;
  name: string;
  nativeName: string;
  region: string;
  accent: string;
}

export type AudioQualityId = 'low' | 'normal' | 'high' | 'very_high' | 'lossless';

export interface AudioQualityTier {
  id: AudioQualityId;
  label: string;
  shortLabel: string;
  bitrateLabel: string;
  codecLabel: string;
  description: string;
  mbPerHour: number;
  lowpassHz: number;
  stereoWidth: number;
  bitDepthNote: string;
}

export type RepeatMode = 'off' | 'all' | 'one';

export type MoodId = 'chill' | 'workout' | 'focus' | 'party' | 'romance' | 'roadtrip';

export interface LyricLine {
  time: number; // seconds
  text: string;
  romanized?: string;
  translation?: string;
}

export interface SynthSpec {
  bpm: number;
  rootMidi: number;
  scale: 'major' | 'minor' | 'dorian' | 'pentatonic' | 'kalyani' | 'bhairav' | 'kharaharapriya';
  style: 'melody' | 'electronic' | 'acoustic' | 'orchestral' | 'beat' | 'ambient';
  chords: number[]; // degree offsets
  seed: number;
}

export interface Artist {
  id: string;
  name: string;
  language: LanguageId;
  industry: string;
  followers: string;
  monthlyListeners: string;
  verified: boolean;
  initials: string;
  bio: string;
  palette: [string, string, string];
  coverImage: string;
  role: string;
}

export interface Album {
  id: string;
  title: string;
  artistId: string;
  language: LanguageId;
  year: number;
  type: 'Album' | 'EP' | 'Soundtrack' | 'Single';
  coverImage: string;
  palette: [string, string];
  genre: string;
}

export interface Track {
  id: string;
  title: string;
  artistId: string;
  artistName: string;
  featuredArtists?: string;
  albumId: string;
  albumTitle: string;
  language: LanguageId;
  duration: number; // seconds
  genre: string;
  mood: MoodId;
  year: number;
  plays: string;
  trendingRank?: number;
  isNewRelease?: boolean;
  isLive?: boolean;
  isLocal?: boolean;
  localUrl?: string;
  source?: 'youtube' | 'catalog' | 'local';
  songCategory: 'cinema' | 'album';
  youtubeVideoId?: string;
  formatLabel: string;
  coverImage: string;
  palette: [string, string];
  lyrics: LyricLine[];
  synth: SynthSpec;
}

export type SleepTimerState =
  | { mode: 'off' }
  | { mode: 'duration'; endMs: number; totalSeconds: number; fadeSeconds: number }
  | { mode: 'end_of_track'; fadeSeconds: number };

export interface PlaylistFolder {
  id: string;
  name: string;
  createdAt: number;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
  folderId?: string;
  isCollaborative?: boolean;
  collaborators?: string[];
  isBlend?: boolean;
  blendFriend?: string;
  isSystem?: boolean;
  coverImage?: string;
  palette?: [string, string];
  languageScope?: LanguageId[];
}

export interface RadioStation {
  id: string;
  title: string;
  subtitle: string;
  language: LanguageId;
  mood: MoodId;
  listeners: string;
  coverImage: string;
  palette: [string, string];
  seedArtistId?: string;
}

export interface EqPreset {
  id: string;
  name: string;
  gains: [number, number, number, number, number]; // dB for 60, 230, 910, 3600, 14000 Hz
}

export type PlayerUiStyle =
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

export type LyricsDisplayMode = 'original' | 'english' | 'both';

export interface AudioSettings {
  wifiQuality: AudioQualityId;
  mobileQuality: AudioQualityId;
  connectionType: 'wifi' | 'mobile';
  dataSaver: boolean;
  crossfadeSeconds: number;
  gaplessPlayback: boolean;
  eqEnabled: boolean;
  eqPresetId: string;
  eqGains: [number, number, number, number, number];
  normalizeVolume: boolean;
  canvasEnabled: boolean;
  showLyricTranslations: boolean;
  lyricsDisplayMode: LyricsDisplayMode;
  playerUiStyle: PlayerUiStyle;
  autoplayQueue: boolean;
}

export interface ListeningEvent {
  trackId: string;
  language: LanguageId;
  artistId: string;
  timestamp: number;
  secondsListened: number;
}

export interface JamParticipant {
  id: string;
  name: string;
  initials: string;
  isHost?: boolean;
  accent: string;
}

export interface ConnectDevice {
  id: string;
  name: string;
  type: 'browser' | 'laptop' | 'tv' | 'speaker' | 'watch' | 'phone';
  location: string;
  spec: string;
}

export interface UserProfile {
  name: string;
  email: string;
  initials: string;
  signedInAt: number;
  cloudSyncEnabled: boolean;
  lastSyncedAt: number;
}

export type AppView =
  | { type: 'home' }
  | { type: 'search' }
  | { type: 'library'; tab?: 'playlists' | 'liked' | 'downloads' | 'local' | 'artists' | 'folders' | 'history' }
  | { type: 'radio' }
  | { type: 'settings' }
  | { type: 'artist'; artistId: string }
  | { type: 'album'; albumId: string }
  | { type: 'playlist'; playlistId: string };

export type HomeFilter = 'all' | 'cinema' | 'album' | 'lossless' | 'moods';
