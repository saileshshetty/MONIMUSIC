/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALBUMS,
  ART,
  ARTISTS,
  CONNECT_DEVICES,
  RADIO_STATIONS,
  TRACKS,
} from './data/catalog';
import { CURATED_YOUTUBE_TRACKS } from './data/curatedYouTubeTracks';
import { useLocalStorage } from './hooks/useLocalStorage';
import { audioEngine } from './utils/audioEngine';
import {
  buildBlendPlaylist,
  buildDailyMixes,
  buildSmartShuffleQueue,
  buildWrappedStats,
  computeNextTrackIndex,
  computePrevTrackIndex,
  computeSleepFadeMultiplier,
  filterAlbumsByLanguages,
  filterArtistsByLanguages,
  filterRadioByLanguages,
  filterTracksByLanguages,
  formatSleepCountdown,
  getVibeMoodLabel,
  insertPlayNext,
  moveQueueItem,
  pickSimilarMoodNextTrack,
} from './utils/musicLogic';
import {
  checkYouTubeStatus,
  enrichLyricsWithGemini,
  fetchArtistCatalogFromYouTube,
  fetchLiveLyrics,
  fetchYouTubeSongs,
  getSavedYouTubeLibrary,
  resolveCatalogTrackYouTube,
  saveTracksToYouTubeLibrary,
  type MappedMovieAlbum,
} from './utils/youtubeClient';
import { cleanSongTitle, detectSongLanguage } from './utils/mediaHelpers';
import {
  deletePlaylistFromCloud,
  loadUserLibraryFromCloud,
  saveFolderToCloud,
  savePlaylistToCloud,
  saveUserProfileToCloud,
  signInWithGoogle,
  signOutFirebase,
  subscribeToAuth,
} from './lib/firebase';
import type {
  Album,
  AppView,
  AudioQualityId,
  AudioSettings,
  ConnectDevice,
  LanguageId,
  ListeningEvent,
  LyricLine,
  Playlist,
  PlaylistFolder,
  RadioStation,
  RepeatMode,
  SleepTimerState,
  Track,
  UserProfile,
} from './types/music';
import { OnboardingFlow } from './components/OnboardingFlow';
import { SplashScreen } from './components/SplashScreen';
import { LiveTranslatorModal } from './components/LiveTranslatorModal';
import { YouTubePlayerBridge } from './components/YouTubePlayerBridge';
import { Sidebar } from './components/Sidebar';
import { HomeView } from './components/HomeView';
import { SearchView } from './components/SearchView';
import { LibraryView } from './components/LibraryView';
import { CollectionDetailView } from './components/CollectionDetailView';
import { RadioView } from './components/RadioView';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { NowPlayingBar } from './components/NowPlayingBar';
import { FullPlayerModal } from './components/FullPlayerModal';
import {
  AddToPlaylistModal,
  BlendModal,
  ConnectDeviceModal,
  CreatePlaylistModal,
  DrivingModeOverlay,
  EqualizerModal,
  JamModal,
  QueueModal,
  ShareCardModal,
  SleepTimerModal,
  WrappedModal,
} from './components/FeatureModals';

const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  wifiQuality: 'lossless',
  mobileQuality: 'lossless',
  connectionType: 'wifi',
  dataSaver: false,
  crossfadeSeconds: 4,
  gaplessPlayback: true,
  eqEnabled: false,
  eqPresetId: 'flat',
  eqGains: [0, 0, 0, 0, 0],
  normalizeVolume: true,
  canvasEnabled: true,
  showLyricTranslations: true,
  lyricsDisplayMode: 'both',
  playerUiStyle: 'classic',
  autoplayQueue: true,
};

const DEFAULT_PROFILE: UserProfile = {
  name: 'Music Listener',
  email: 'listener@monimusic.free',
  initials: 'ML',
  signedInAt: Date.now(),
  cloudSyncEnabled: true,
  lastSyncedAt: Date.now(),
};

function isAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

function shouldSkipSplash(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('nosplash') === '1';
}

export default function App() {
  // Persisted user & library state in localStorage
  const [onboarded, setOnboarded] = useLocalStorage<boolean>('moni_onboarded_v1', false);
  const [profile, setProfile] = useLocalStorage<UserProfile>('moni_profile_v1', DEFAULT_PROFILE);
  const [selectedLanguages, setSelectedLanguages] = useLocalStorage<LanguageId[]>(
    'moni_languages_v1',
    ['tamil', 'telugu', 'hindi']
  );
  const [selectedArtistIds, setSelectedArtistIds] = useLocalStorage<string[]>(
    'moni_artists_v1',
    ['ar-rahman', 'anirudh', 'arijit-singh']
  );
  const [likedTrackIds, setLikedTrackIds] = useLocalStorage<string[]>('moni_liked_v1', []);
  const [downloadedTrackIds, setDownloadedTrackIds] = useLocalStorage<string[]>('moni_downloads_v1', []);
  const [userPlaylists, setUserPlaylists] = useLocalStorage<Playlist[]>('moni_playlists_v1', []);
  const [folders, setFolders] = useLocalStorage<PlaylistFolder[]>('moni_folders_v1', []);
  const [history, setHistory] = useLocalStorage<ListeningEvent[]>('moni_history_v1', []);
  const [audioSettings, setAudioSettings] = useLocalStorage<AudioSettings>(
    'moni_audio_settings_v1',
    DEFAULT_AUDIO_SETTINGS
  );
  const [theme, setTheme] = useLocalStorage<'dark' | 'light'>('moni_theme_v1', 'dark');

  // Transient UI & Playback state
  const [activeView, setActiveView] = useState<AppView>({ type: 'home' });
  const [viewHistory, setViewHistory] = useState<AppView[]>([]);
  const [editingOnboarding, setEditingOnboarding] = useState<false | 1 | 2>(false);
  const [localTracks, setLocalTracks] = useState<Track[]>([]);
  const [activeDevice, setActiveDevice] = useState<ConnectDevice>(CONNECT_DEVICES[0]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Player state
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.78);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [smartShuffle, setSmartShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('all');
  const [sleepTimer, setSleepTimer] = useState<SleepTimerState>({ mode: 'off' });
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const [sleepFadeMult, setSleepFadeMult] = useState<number>(1);
  const [youtubeConfigured, setYoutubeConfigured] = useState<boolean>(true);
  const [youtubeLoading] = useState<boolean>(false);
  const [directYtSearchQuery, setDirectYtSearchQuery] = useState<string | null>(null);
  const [youtubeTracks, setYoutubeTracks] = useState<Track[]>(() => {
    const saved = getSavedYouTubeLibrary();
    const map = new Map<string, Track>();
    for (const t of saved) map.set(t.id, t);
    for (const t of CURATED_YOUTUBE_TRACKS) {
      if (!map.has(t.id)) map.set(t.id, t);
    }
    return Array.from(map.values());
  });
  const [dynamicAlbums, setDynamicAlbums] = useState<Album[]>([]);
  const [artistLoading, setArtistLoading] = useState<boolean>(false);
  const [currentLiveLyrics, setCurrentLiveLyrics] = useState<LyricLine[] | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState<boolean>(false);
  const [lyricsEnriching, setLyricsEnriching] = useState<boolean>(false);
  const [lyricsRateLimited, setLyricsRateLimited] = useState<boolean>(false);
  const [ytSeekRequest, setYtSeekRequest] = useState<{ time: number; seq: number } | null>(null);
  const [jamCode] = useState(() => `MONI-${Math.floor(1000 + Math.random() * 9000)}`);
  const [showSplash, setShowSplash] = useState<boolean>(() => !shouldSkipSplash());
  const [authUserUid, setAuthUserUid] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [resolvedYouTubeMap, setResolvedYouTubeMap] = useState<
    Record<string, { videoId: string; duration?: number; thumbnail?: string }>
  >({});
  const fetchedArtistIdsRef = useRef<Set<string>>(new Set());
  const lastCloudSyncSigRef = useRef<string>('');
  const resolvingTrackIdsRef = useRef<Set<string>>(new Set());
  const lastRateLimitToastAtRef = useRef<number>(0);
  const dynamicTracksRef = useRef<Map<string, Track>>(new Map());

  // Safely merge newly added default fields into persisted localStorage audioSettings
  const mergedAudioSettings: AudioSettings = useMemo(
    () => ({ ...DEFAULT_AUDIO_SETTINGS, ...audioSettings }),
    [audioSettings]
  );

  // Modals
  const [fullPlayerOpen, setFullPlayerOpen] = useState(false);
  const [fullPlayerTab, setFullPlayerTab] = useState<'art' | 'lyrics'>('art');
  const [showEqModal, setShowEqModal] = useState(false);
  const [showQueueModal, setShowQueueModal] = useState(false);
  const [createModalMode, setCreateModalMode] = useState<null | 'playlist' | 'folder'>(null);
  const [showSleepModal, setShowSleepModal] = useState(false);
  const [showDrivingMode, setShowDrivingMode] = useState(false);
  const [showJamModal, setShowJamModal] = useState(false);
  const [showBlendModal, setShowBlendModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showWrappedModal, setShowWrappedModal] = useState(false);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [showTranslateModal, setShowTranslateModal] = useState(false);
  const [addToPlaylistTrackId, setAddToPlaylistTrackId] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // Honor ?autostart=1 for instant entry into main app
  const showOnboarding = (!onboarded && !isAutostart()) || editingOnboarding !== false;

  // Check whether server has YOUTUBE_API_KEY configured
  useEffect(() => {
    let active = true;
    void checkYouTubeStatus().then((configured) => {
      if (active) setYoutubeConfigured(configured);
    });
    return () => {
      active = false;
    };
  }, []);

  // Firebase Auth readiness gate & cloud library hydration
  useEffect(() => {
    const unsub = subscribeToAuth((user) => {
      const uid = user?.uid || null;
      setAuthUserUid(uid);
      setAuthReady(true);
      if (!uid) return;
      void loadUserLibraryFromCloud(uid)
        .then((snap) => {
          if (!snap) return;
          setProfile(snap.profile);
          if (snap.selectedLanguages.length > 0) setSelectedLanguages(snap.selectedLanguages);
          if (snap.selectedArtistIds.length > 0) setSelectedArtistIds(snap.selectedArtistIds);
          setLikedTrackIds(snap.likedTrackIds);
          setDownloadedTrackIds(snap.downloadedTrackIds);
          setTheme(snap.theme);
          if (snap.playlists.length > 0) setUserPlaylists(snap.playlists);
          if (snap.folders.length > 0) setFolders(snap.folders);
          lastCloudSyncSigRef.current = JSON.stringify({
            name: snap.profile.name,
            email: snap.profile.email,
            langs: snap.selectedLanguages,
            artists: snap.selectedArtistIds,
            liked: snap.likedTrackIds,
            dl: snap.downloadedTrackIds,
            sync: snap.profile.cloudSyncEnabled,
            theme: snap.theme,
          });
        })
        .catch(() => {
          // Non-fatal: keep localStorage state if cloud load is denied or unavailable
        });
    });
    return unsub;
  }, [
    setProfile,
    setSelectedLanguages,
    setSelectedArtistIds,
    setLikedTrackIds,
    setDownloadedTrackIds,
    setTheme,
    setUserPlaylists,
    setFolders,
  ]);

  // Debounced Firestore sync for signed-in Google accounts (skips no-op writes)
  useEffect(() => {
    if (!authReady || !authUserUid || !profile.cloudSyncEnabled || !onboarded) return;
    const sig = JSON.stringify({
      name: profile.name,
      email: profile.email,
      langs: selectedLanguages,
      artists: selectedArtistIds,
      liked: likedTrackIds,
      dl: downloadedTrackIds,
      sync: profile.cloudSyncEnabled,
      theme,
    });
    if (sig === lastCloudSyncSigRef.current) return;
    const timer = window.setTimeout(() => {
      lastCloudSyncSigRef.current = sig;
      void saveUserProfileToCloud(authUserUid, {
        profile,
        selectedLanguages,
        selectedArtistIds,
        likedTrackIds,
        downloadedTrackIds,
        theme,
      }).catch(() => undefined);
    }, 2000);
    return () => clearTimeout(timer);
  }, [
    authReady,
    authUserUid,
    onboarded,
    profile,
    selectedLanguages,
    selectedArtistIds,
    likedTrackIds,
    downloadedTrackIds,
    theme,
  ]);

  // Home screen loads directly from built-in CURATED_YOUTUBE_TRACKS + cached library
  // so 0 YouTube search API quota is spent on page load!

  // Master track pool including live/cached YouTube tracks, resolved YouTube IDs, and local files
  const allTracks = useMemo(() => {
    const map = new Map<string, Track>();
    for (const t of youtubeTracks) {
      map.set(t.id, t);
    }
    for (const t of TRACKS) {
      if (!map.has(t.id)) {
        const resolved = resolvedYouTubeMap[t.id];
        if (resolved?.videoId) {
          map.set(t.id, {
            ...t,
            source: 'youtube',
            youtubeVideoId: resolved.videoId,
            duration: resolved.duration || t.duration,
            coverImage: resolved.thumbnail || t.coverImage,
          });
        } else {
          map.set(t.id, t);
        }
      }
    }
    for (const t of localTracks) map.set(t.id, t);
    return Array.from(map.values());
  }, [youtubeTracks, resolvedYouTubeMap, localTracks]);
  const trackMap = useMemo(() => new Map(allTracks.map((t) => [t.id, t])), [allTracks]);

  const handleRegisterDynamicAlbum = useCallback((mapped: MappedMovieAlbum) => {
    setDynamicAlbums((prev) => {
      if (prev.some((a) => a.id === mapped.album.id)) return prev;
      return [mapped.album, ...prev];
    });
    if (mapped.tracks.length > 0) {
      setYoutubeTracks((prev) => {
        const map = new Map<string, Track>();
        for (const t of mapped.tracks) map.set(t.id, t);
        for (const t of prev) if (!map.has(t.id)) map.set(t.id, t);
        return Array.from(map.values());
      });
    }
  }, []);

  // Merge catalog albums with dynamically fetched YouTube Movie Albums
  const allAlbums = useMemo(() => {
    const map = new Map<string, Album>();
    for (const a of dynamicAlbums) map.set(a.id, a);
    for (const a of ALBUMS) if (!map.has(a.id)) map.set(a.id, a);
    return Array.from(map.values());
  }, [dynamicAlbums]);

  // STRICT LANGUAGE-FILTERED CATALOG across every screen
  const filteredArtists = useMemo(
    () => filterArtistsByLanguages(ARTISTS, selectedLanguages),
    [selectedLanguages]
  );
  const filteredAlbums = useMemo(
    () => filterAlbumsByLanguages(allAlbums, selectedLanguages),
    [allAlbums, selectedLanguages]
  );
  const filteredTracks = useMemo(
    () => filterTracksByLanguages(allTracks, selectedLanguages),
    [allTracks, selectedLanguages]
  );
  const filteredRadio = useMemo(
    () => filterRadioByLanguages(RADIO_STATIONS, selectedLanguages),
    [selectedLanguages]
  );
  const dailyMixes = useMemo(
    () => buildDailyMixes(allTracks, selectedLanguages, selectedArtistIds),
    [allTracks, selectedLanguages, selectedArtistIds]
  );
  const allPlaylists = useMemo(
    () => [...dailyMixes, ...userPlaylists],
    [dailyMixes, userPlaylists]
  );

  // Seed default queue with first allowed track when ready
  useEffect(() => {
    if (queueIds.length === 0 && filteredTracks.length > 0) {
      setQueueIds(filteredTracks.slice(0, 10).map((t) => t.id));
      setCurrentIndex(0);
      setDuration(filteredTracks[0].duration);
    }
  }, [filteredTracks, queueIds.length]);

  const currentTrack = currentIndex >= 0 ? trackMap.get(queueIds[currentIndex]) || dynamicTracksRef.current.get(queueIds[currentIndex]) || null : null;
  const activeYouTubeId = currentTrack && !currentTrack.isLocal
    ? currentTrack.youtubeVideoId || resolvedYouTubeMap[currentTrack.id]?.videoId || null
    : null;
  const effectiveVolume = muted ? 0 : Math.max(0, Math.min(1, volume * sleepFadeMult));

  // Sync audioEngine settings & effective volume (includes sleep fade-out multiplier)
  useEffect(() => {
    audioEngine.applySettings(mergedAudioSettings);
  }, [mergedAudioSettings]);

  // Fetch full artist discography & movie albums from YouTube when visiting an artist page
  useEffect(() => {
    if (activeView.type !== 'artist' || !youtubeConfigured) return;
    const artist = ARTISTS.find((a) => a.id === activeView.artistId);
    if (!artist || fetchedArtistIdsRef.current.has(artist.id)) return;
    fetchedArtistIdsRef.current.add(artist.id);
    let cancelled = false;
    setArtistLoading(true);
    void fetchArtistCatalogFromYouTube(artist.name, artist.id, artist.language)
      .then(({ items, albums }) => {
        if (cancelled) return;
        if (items.length > 0) {
          setYoutubeTracks((prev) => {
            const map = new Map<string, Track>();
            for (const t of prev) map.set(t.id, t);
            for (const t of items) if (!map.has(t.id)) map.set(t.id, t);
            return Array.from(map.values());
          });
        }
        if (albums.length > 0) {
          albums.forEach((mapped) => handleRegisterDynamicAlbum(mapped));
        }
      })
      .finally(() => {
        if (!cancelled) setArtistLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeView, youtubeConfigured, handleRegisterDynamicAlbum]);

  // Fetch real time-synced lyrics and enrich with BOTH romanized (Hinglish/Tanglish/Tenglish/etc.) + English meaning
  const currentTrackIdForLyrics = currentTrack?.id || null;
  const currentTrackTitleForLyrics = currentTrack?.title || '';
  const currentTrackArtistForLyrics = currentTrack?.artistName || '';
  const currentTrackAlbumForLyrics = currentTrack?.albumTitle || '';
  const currentTrackDurationRef = useRef<number>(currentTrack?.duration || 210);
  currentTrackDurationRef.current = currentTrack?.duration || 210;
  const currentTrackLangForLyrics: LanguageId = useMemo(
    () =>
      detectSongLanguage(
        {
          title: currentTrackTitleForLyrics,
          artist: currentTrackArtistForLyrics,
          album: currentTrackAlbumForLyrics,
        },
        currentTrack?.language || 'hindi'
      ),
    [
      currentTrackTitleForLyrics,
      currentTrackArtistForLyrics,
      currentTrackAlbumForLyrics,
      currentTrack?.language,
    ]
  );

  useEffect(() => {
    if (!currentTrackIdForLyrics || !currentTrackTitleForLyrics) {
      setCurrentLiveLyrics(null);
      setLyricsEnriching(false);
      setLyricsRateLimited(false);
      return;
    }
    let cancelled = false;
    setCurrentLiveLyrics(null);
    setLyricsLoading(true);
    setLyricsEnriching(false);
    setLyricsRateLimited(false);
    void fetchLiveLyrics(
      currentTrackTitleForLyrics,
      currentTrackArtistForLyrics,
      currentTrackDurationRef.current,
      currentTrackLangForLyrics,
      currentTrackAlbumForLyrics
    )
      .then(async (res) => {
        if (cancelled) return;
        if (res.found && res.lines.length > 0) {
          const targetLang = (res.language as LanguageId) || currentTrackLangForLyrics;
          // Immediately show synced lines
          setCurrentLiveLyrics(res.lines);
          setLyricsLoading(false);

          // Skip redundant Gemini enrichment if server already returned romanized + translation
          const alreadyEnriched =
            res.enriched ||
            res.lines.some(
              (l) => Boolean(l.translation?.trim()) && Boolean(l.romanized?.trim())
            );
          if (alreadyEnriched) {
            setLyricsEnriching(false);
            setLyricsRateLimited(false);
            return;
          }

          setLyricsEnriching(true);
          const enrichRes = await enrichLyricsWithGemini(
            res.matchedTitle || currentTrackTitleForLyrics,
            targetLang,
            res.lines
          );
          if (!cancelled) {
            if (enrichRes.enriched && enrichRes.lines && enrichRes.lines.length > 0) {
              setCurrentLiveLyrics(enrichRes.lines);
              setLyricsRateLimited(false);
            } else if (enrichRes.rateLimited) {
              setLyricsRateLimited(true);
              const now = Date.now();
              if (now - lastRateLimitToastAtRef.current > 90_000) {
                lastRateLimitToastAtRef.current = now;
                showToast(
                  enrichRes.error ||
                    'Translation quota reached temporarily — showing original synced lyrics.'
                );
              }
            }
            setLyricsEnriching(false);
          }
        } else {
          setCurrentLiveLyrics(null);
          setLyricsLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLyricsLoading(false);
          setLyricsEnriching(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [
    currentTrackIdForLyrics,
    currentTrackTitleForLyrics,
    currentTrackArtistForLyrics,
    currentTrackAlbumForLyrics,
    currentTrackLangForLyrics,
  ]);

  useEffect(() => {
    audioEngine.setVolume(volume * sleepFadeMult, muted);
  }, [volume, sleepFadeMult, muted]);

  const logPlayHistory = useCallback(
    (track: Track) => {
      if (track.isLocal) return;
      setHistory((prev) => [
        {
          trackId: track.id,
          language: track.language,
          artistId: track.artistId,
          timestamp: Date.now(),
          secondsListened: Math.round(track.duration * 0.65),
        },
        ...prev.filter((ev) => ev.trackId !== track.id).slice(0, 49),
      ]);
    },
    [setHistory]
  );

  const playAtQueueIndex = useCallback(
    (nextIdx: number, customQueue?: string[], inlineTrack?: Track) => {
      const targetQueue = customQueue || queueIds;
      if (nextIdx < 0 || nextIdx >= targetQueue.length) {
        setIsPlaying(false);
        return;
      }
      const tid = targetQueue[nextIdx];
      const track = inlineTrack || trackMap.get(tid) || dynamicTracksRef.current.get(tid);
      if (!track) return;
      if (customQueue) setQueueIds(customQueue);
      setCurrentIndex(nextIdx);
      setCurrentTime(0);
      setDuration(track.duration);
      setIsPlaying(true);

      // Local uploaded audio file (routed through Web Audio 5-band EQ)
      if (track.isLocal && track.localUrl) {
        setDirectYtSearchQuery(null);
        audioEngine.loadAndPlay(track, 0, audioSettings.crossfadeSeconds);
        logPlayHistory(track);
        return;
      }

      // Official YouTube stream via IFrame API (HD 1080p quality)
      const resolvedYtId = track.youtubeVideoId || resolvedYouTubeMap[track.id]?.videoId;
      if (resolvedYtId) {
        setDirectYtSearchQuery(null);
        audioEngine.pause();
        setYtSeekRequest((prev) => ({ time: 0, seq: (prev?.seq || 0) + 1 }));
        logPlayHistory(track);
        return;
      }

      // Resolve via server (Primary: YouTube Data API v3 -> Fallback: Piped/Invidious -> YouTube Web -> Direct IFrame Search)
      audioEngine.pause();
      if (!resolvingTrackIdsRef.current.has(track.id)) {
        resolvingTrackIdsRef.current.add(track.id);
        void resolveCatalogTrackYouTube(track.title, track.artistName, track.language)
          .then((res) => {
            if (res.found && res.videoId) {
              setDirectYtSearchQuery(null);
              setResolvedYouTubeMap((prev) => ({
                ...prev,
                [track.id]: {
                  videoId: res.videoId!,
                  duration: res.duration,
                  thumbnail: res.thumbnail,
                },
              }));
              if (res.duration) setDuration(res.duration);
              saveTracksToYouTubeLibrary([
                {
                  ...track,
                  source: 'youtube',
                  youtubeVideoId: res.videoId,
                  duration: res.duration || track.duration,
                  coverImage: res.thumbnail || track.coverImage,
                },
              ]);
              setYtSeekRequest((prev) => ({ time: 0, seq: (prev?.seq || 0) + 1 }));
            } else {
              // Zero-quota direct YouTube IFrame search player fallback!
              setDirectYtSearchQuery(`${track.title} ${track.artistName} official song`);
              setYtSeekRequest((prev) => ({ time: 0, seq: (prev?.seq || 0) + 1 }));
            }
          })
          .finally(() => {
            resolvingTrackIdsRef.current.delete(track.id);
          });
      }
      logPlayHistory(track);
    },
    [
      queueIds,
      trackMap,
      resolvedYouTubeMap,
      audioSettings.crossfadeSeconds,
      logPlayHistory,
    ]
  );

  const handlePlayTrack = useCallback(
    (trackId: string, providedQueue?: string[]) => {
      const baseQueue =
        providedQueue && providedQueue.length > 0
          ? providedQueue
          : filteredTracks.map((t) => t.id);
      const foundIdx = baseQueue.indexOf(trackId);
      const finalQueue = foundIdx >= 0 ? baseQueue : [trackId, ...baseQueue];
      const targetIdx = foundIdx >= 0 ? foundIdx : 0;
      playAtQueueIndex(targetIdx, finalQueue);
    },
    [filteredTracks, playAtQueueIndex]
  );

  // Registers dynamic Search dropdown / YouTube tracks synchronously so clicks ALWAYS play!
  const handlePlayDynamicTrack = useCallback(
    (track: Track, queueTracks?: Track[]) => {
      const list = queueTracks && queueTracks.length > 0 ? queueTracks : [track];
      for (const t of list) dynamicTracksRef.current.set(t.id, t);
      dynamicTracksRef.current.set(track.id, track);
      saveTracksToYouTubeLibrary(list.filter((t) => Boolean(t.youtubeVideoId)));

      setYoutubeTracks((prev) => {
        const map = new Map<string, Track>();
        for (const t of list) map.set(t.id, t);
        if (!map.has(track.id)) map.set(track.id, track);
        for (const t of prev) if (!map.has(t.id)) map.set(t.id, t);
        return Array.from(map.values());
      });

      const qIds = list.map((t) => t.id);
      const idx = qIds.indexOf(track.id);
      playAtQueueIndex(idx >= 0 ? idx : 0, idx >= 0 ? qIds : [track.id, ...qIds], track);
    },
    [playAtQueueIndex]
  );

  const handlePlayNextDynamic = useCallback(
    (track: Track) => {
      dynamicTracksRef.current.set(track.id, track);
      setYoutubeTracks((prev) => (prev.some((t) => t.id === track.id) ? prev : [track, ...prev]));
      setQueueIds((prev) => insertPlayNext(prev, currentIndex, track.id));
      showToast(`Added "${track.title}" to Play Next`);
    },
    [currentIndex, showToast]
  );

  const handleShufflePlay = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const mixed = buildSmartShuffleQueue(ids, allTracks, selectedLanguages, selectedArtistIds);
      setShuffle(true);
      setSmartShuffle(true);
      playAtQueueIndex(0, mixed);
      showToast('Smart Shuffle enabled for your languages');
    },
    [allTracks, selectedLanguages, selectedArtistIds, playAtQueueIndex, showToast]
  );

  const handleTogglePlay = useCallback(() => {
    if (!currentTrack) {
      if (filteredTracks[0]) handlePlayTrack(filteredTracks[0].id);
      return;
    }
    if (isPlaying) {
      if (!activeYouTubeId) audioEngine.pause();
      setIsPlaying(false);
    } else {
      if (!activeYouTubeId && currentTrack.isLocal) audioEngine.resume();
      setIsPlaying(true);
    }
  }, [currentTrack, activeYouTubeId, isPlaying, filteredTracks, handlePlayTrack]);

  const stopForSleepTimer = useCallback(() => {
    audioEngine.pause();
    setIsPlaying(false);
    setSleepTimer({ mode: 'off' });
    setSleepRemainingSec(null);
    setSleepFadeMult(1);
    showToast('Sleep timer ended — playback faded out and paused');
  }, [showToast]);

  const handleNext = useCallback(() => {
    if (queueIds.length === 0) return;
    const nextIdx = computeNextTrackIndex(
      currentIndex,
      queueIds.length,
      repeat,
      shuffle || smartShuffle
    );
    if (nextIdx >= 0) {
      playAtQueueIndex(nextIdx);
    } else if (mergedAudioSettings.autoplayQueue && currentTrack) {
      // Spotify-Style Smart Mood Autoplay: pick next matching mood & language song
      const pick = pickSimilarMoodNextTrack(
        currentTrack,
        allTracks,
        history.map((h) => h.trackId)
      );
      if (pick) {
        dynamicTracksRef.current.set(pick.track.id, pick.track);
        const nextQueue = [...queueIds, pick.track.id];
        playAtQueueIndex(queueIds.length, nextQueue, pick.track);
        showToast(`Autoplay (${getVibeMoodLabel(pick.mood)}): ${pick.track.title}`);
      } else {
        audioEngine.pause();
        setIsPlaying(false);
      }
    } else {
      audioEngine.pause();
      setIsPlaying(false);
    }
  }, [
    queueIds,
    currentIndex,
    currentTrack,
    repeat,
    shuffle,
    smartShuffle,
    mergedAudioSettings.autoplayQueue,
    allTracks,
    history,
    playAtQueueIndex,
    showToast,
  ]);

  const handleTrackEnded = useCallback(() => {
    if (sleepTimer.mode === 'end_of_track') {
      stopForSleepTimer();
      return;
    }
    handleNext();
  }, [sleepTimer.mode, stopForSleepTimer, handleNext]);

  const handlePrev = useCallback(() => {
    if (queueIds.length === 0) return;
    const res = computePrevTrackIndex(currentIndex, queueIds.length, currentTime);
    if (res.restartCurrent) {
      if (activeYouTubeId) {
        setYtSeekRequest((prev) => ({ time: 0, seq: (prev?.seq || 0) + 1 }));
      } else {
        audioEngine.seek(0);
      }
      setCurrentTime(0);
    } else if (res.index >= 0) {
      playAtQueueIndex(res.index);
    }
  }, [queueIds.length, currentIndex, currentTime, activeYouTubeId, playAtQueueIndex]);

  const handleSeek = useCallback(
    (time: number) => {
      if (activeYouTubeId) {
        setYtSeekRequest((prev) => ({ time, seq: (prev?.seq || 0) + 1 }));
      } else {
        audioEngine.seek(time);
      }
      setCurrentTime(time);
    },
    [activeYouTubeId]
  );

  // Bind audio engine callbacks & Media Session lock-screen controls
  useEffect(() => {
    audioEngine.onTimeUpdate = (t, d) => {
      if (activeYouTubeId) return;
      setCurrentTime(t);
      if (d > 0) setDuration(d);
    };
    audioEngine.onTrackEnded = () => {
      if (activeYouTubeId) return;
      handleTrackEnded();
    };
    audioEngine.onStreamError = (msg) => {
      if (activeYouTubeId) return;
      setIsPlaying(false);
      showToast(msg);
    };
    audioEngine.bindMediaSessionHandlers({
      onPlay: () => {
        if (!activeYouTubeId) audioEngine.resume();
        setIsPlaying(true);
      },
      onPause: () => {
        if (!activeYouTubeId) audioEngine.pause();
        setIsPlaying(false);
      },
      onPrev: handlePrev,
      onNext: handleNext,
      onSeekTo: handleSeek,
    });
  }, [activeYouTubeId, handleTrackEnded, handleNext, handlePrev, handleSeek]);

  // Smooth Sleep Timer tick with volume fade-out & end-of-track support
  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;
  const durationRef = useRef(duration);
  durationRef.current = duration;

  useEffect(() => {
    if (sleepTimer.mode === 'off') {
      setSleepRemainingSec(null);
      setSleepFadeMult(1);
      return;
    }

    const tick = () => {
      if (sleepTimer.mode === 'duration') {
        const remainingSec = (sleepTimer.endMs - Date.now()) / 1000;
        if (remainingSec <= 0) {
          stopForSleepTimer();
          return;
        }
        setSleepRemainingSec(remainingSec);
        setSleepFadeMult(computeSleepFadeMultiplier(remainingSec, sleepTimer.fadeSeconds));
      } else if (sleepTimer.mode === 'end_of_track') {
        const trackRem = Math.max(0, durationRef.current - currentTimeRef.current);
        setSleepRemainingSec(trackRem);
        if (isPlaying && durationRef.current > 0) {
          setSleepFadeMult(computeSleepFadeMultiplier(trackRem, sleepTimer.fadeSeconds));
        } else {
          setSleepFadeMult(1);
        }
      }
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => clearInterval(id);
  }, [sleepTimer, isPlaying, stopForSleepTimer]);

  const isSleepFading = sleepTimer.mode !== 'off' && sleepFadeMult < 0.99;
  const sleepLabel =
    sleepTimer.mode === 'duration' && sleepRemainingSec !== null
      ? isSleepFading
        ? 'Fade'
        : formatSleepCountdown(sleepRemainingSec)
      : sleepTimer.mode === 'end_of_track'
        ? isSleepFading
          ? 'Fade'
          : 'End'
        : null;

  // Navigation helpers
  const navigate = useCallback(
    (next: AppView) => {
      setViewHistory((prev) => [...prev.slice(-15), activeView]);
      setActiveView(next);
    },
    [activeView]
  );

  const goBack = useCallback(() => {
    setViewHistory((prev) => {
      if (prev.length === 0) {
        setActiveView({ type: 'home' });
        return prev;
      }
      const last = prev[prev.length - 1];
      setActiveView(last);
      return prev.slice(0, -1);
    });
  }, []);

  // Library mutations
  const toggleLike = useCallback(
    (trackId: string) => {
      setLikedTrackIds((prev) => {
        const exists = prev.includes(trackId);
        showToast(exists ? 'Removed from Liked Songs' : 'Saved to Liked Songs');
        return exists ? prev.filter((id) => id !== trackId) : [trackId, ...prev];
      });
    },
    [setLikedTrackIds, showToast]
  );

  const toggleFollowArtist = useCallback(
    (artistId: string) => {
      setSelectedArtistIds((prev) => {
        const exists = prev.includes(artistId);
        showToast(exists ? 'Unfollowed artist' : 'Following artist');
        return exists ? prev.filter((id) => id !== artistId) : [...prev, artistId];
      });
    },
    [setSelectedArtistIds, showToast]
  );

  const toggleDownloadTrack = useCallback(
    (trackId: string) => {
      setDownloadedTrackIds((prev) =>
        prev.includes(trackId) ? prev.filter((id) => id !== trackId) : [...prev, trackId]
      );
    },
    [setDownloadedTrackIds]
  );

  const downloadCollection = useCallback(
    (trackIds: string[]) => {
      const allSaved = trackIds.every((id) => downloadedTrackIds.includes(id));
      if (allSaved) {
        setDownloadedTrackIds((prev) => prev.filter((id) => !trackIds.includes(id)));
        showToast('Removed offline downloads');
      } else {
        setDownloadedTrackIds((prev) => Array.from(new Set([...prev, ...trackIds])));
        showToast(`Saved ${trackIds.length} tracks for offline listening`);
      }
    },
    [downloadedTrackIds, setDownloadedTrackIds, showToast]
  );

  const handleUploadLocalFiles = useCallback(
    (files: FileList) => {
      const added: Track[] = [];
      Array.from(files).forEach((file, idx) => {
        const url = URL.createObjectURL(file);
        const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
        added.push({
          id: `local-${Date.now()}-${idx}`,
          title: cleanTitle,
          artistId: 'local-artist',
          artistName: 'Local Device Audio',
          albumId: 'local-album',
          albumTitle: 'On Your Device',
          language: selectedLanguages[0] || 'english',
          duration: 210,
          genre: file.type.includes('flac') ? 'Local FLAC' : 'Local Audio',
          mood: 'chill',
          year: new Date().getFullYear(),
          plays: 'Local',
          isLocal: true,
          localUrl: url,
          songCategory: 'album',
          formatLabel: file.name.toLowerCase().endsWith('.flac') ? 'FLAC Lossless' : 'MP3 / Audio File',
          coverImage: ART.studioPulse,
          palette: ['#065f46', '#1e1b4b'],
          lyrics: [{ time: 0, text: `Playing local file: ${file.name}` }],
          synth: { bpm: 100, rootMidi: 60, scale: 'major', style: 'ambient', chords: [0, 3, 4, 5], seed: 1 },
        });
      });
      setLocalTracks((prev) => [...added, ...prev]);
      showToast(`Added ${added.length} local audio file${added.length === 1 ? '' : 's'}`);
    },
    [selectedLanguages, showToast]
  );

  const handlePlayNext = useCallback(
    (trackId: string) => {
      setQueueIds((prev) => insertPlayNext(prev, currentIndex, trackId));
      showToast('Added to Play Next');
    },
    [currentIndex, showToast]
  );

  const handleAddToQueue = useCallback(
    (trackId: string) => {
      setQueueIds((prev) => [...prev, trackId]);
      showToast('Added to Queue');
    },
    [showToast]
  );

  const handleCycleShuffle = useCallback(() => {
    if (!shuffle && !smartShuffle) {
      setShuffle(true);
      setSmartShuffle(false);
      showToast('Shuffle on');
    } else if (shuffle && !smartShuffle) {
      setSmartShuffle(true);
      const base = queueIds.slice(Math.max(0, currentIndex));
      const mixed = buildSmartShuffleQueue(base, TRACKS, selectedLanguages, selectedArtistIds);
      setQueueIds((prev) => [...prev.slice(0, Math.max(0, currentIndex)), ...mixed]);
      showToast('Smart Shuffle on — mixing recommended tracks');
    } else {
      setShuffle(false);
      setSmartShuffle(false);
      showToast('Shuffle off');
    }
  }, [shuffle, smartShuffle, queueIds, currentIndex, selectedLanguages, selectedArtistIds, showToast]);

  const handleCycleRepeat = useCallback(() => {
    setRepeat((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  const handleQuickQualityChange = useCallback(
    (id: AudioQualityId) => {
      setAudioSettings((prev) => ({
        ...prev,
        dataSaver: id === 'low',
        ...(prev.connectionType === 'wifi' ? { wifiQuality: id } : { mobileQuality: id }),
      }));
      showToast(`Streaming quality updated (${id.replace('_', ' ')})`);
    },
    [setAudioSettings, showToast]
  );

  const handleCreatePlaylist = useCallback(
    (data: { name: string; description: string; folderId?: string; isCollaborative: boolean }) => {
      const pl: Playlist = {
        id: `pl-${Date.now()}`,
        name: data.name,
        description: data.description,
        folderId: data.folderId,
        isCollaborative: data.isCollaborative,
        collaborators: data.isCollaborative ? ['You'] : undefined,
        trackIds: currentTrack ? [currentTrack.id] : [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
        palette: ['#065f46', '#4c1d95'],
      };
      setUserPlaylists((prev) => [pl, ...prev]);
      if (authUserUid && profile.cloudSyncEnabled) {
        void savePlaylistToCloud(authUserUid, pl).catch(() => undefined);
      }
      navigate({ type: 'playlist', playlistId: pl.id });
      showToast(`Created playlist "${data.name}"`);
    },
    [currentTrack, setUserPlaylists, navigate, showToast, authUserUid, profile.cloudSyncEnabled]
  );

  const handleCreateFolder = useCallback(
    (name: string) => {
      const fld: PlaylistFolder = { id: `fld-${Date.now()}`, name, createdAt: Date.now() };
      setFolders((prev) => [...prev, fld]);
      if (authUserUid && profile.cloudSyncEnabled) {
        void saveFolderToCloud(authUserUid, fld).catch(() => undefined);
      }
      showToast(`Created folder "${name}"`);
    },
    [setFolders, showToast, authUserUid, profile.cloudSyncEnabled]
  );

  const handleCreateBlend = useCallback(
    (friendName: string) => {
      const blend = buildBlendPlaylist(friendName, TRACKS, selectedLanguages, likedTrackIds);
      setUserPlaylists((prev) => [blend, ...prev]);
      if (authUserUid && profile.cloudSyncEnabled) {
        void savePlaylistToCloud(authUserUid, blend).catch(() => undefined);
      }
      navigate({ type: 'playlist', playlistId: blend.id });
      showToast(`Blend created with ${friendName}`);
    },
    [selectedLanguages, likedTrackIds, setUserPlaylists, navigate, showToast, authUserUid, profile.cloudSyncEnabled]
  );

  const handleAddTrackToPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      setUserPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          if (pl.trackIds.includes(trackId)) return pl;
          const updated = { ...pl, trackIds: [...pl.trackIds, trackId], updatedAt: Date.now() };
          if (authUserUid && profile.cloudSyncEnabled) {
            void savePlaylistToCloud(authUserUid, updated).catch(() => undefined);
          }
          return updated;
        })
      );
      showToast('Added to playlist');
    },
    [setUserPlaylists, showToast, authUserUid, profile.cloudSyncEnabled]
  );

  const handlePlayStation = useCallback(
    (station: RadioStation) => {
      const stationTracks = filteredTracks.filter(
        (t) => t.language === station.language || (station.seedArtistId && t.artistId === station.seedArtistId)
      );
      const pool = stationTracks.length > 0 ? stationTracks : filteredTracks;
      handleShufflePlay(pool.map((t) => t.id));
      showToast(`Tuned in to ${station.title}`);
    },
    [filteredTracks, handleShufflePlay, showToast]
  );

  const handlePlayArtistRadio = useCallback(
    (artistId: string) => {
      const artist = ARTISTS.find((a) => a.id === artistId);
      if (!artist) return;
      const tracks = filteredTracks.filter(
        (t) => t.artistId === artistId || t.language === artist.language
      );
      handleShufflePlay(tracks.map((t) => t.id));
      showToast(`Playing ${artist.name} Radio`);
    },
    [filteredTracks, handleShufflePlay, showToast]
  );

  const handleSearchYouTube = useCallback(
    async (
      query: string,
      type: 'all' | 'cinema' | 'album',
      searchAllLanguages = true
    ): Promise<{
      items: Track[];
      albums: MappedMovieAlbum[];
      error?: string;
      fromCache?: boolean;
    }> => {
      const targetLang: LanguageId | 'all' = searchAllLanguages ? 'all' : selectedLanguages[0] || 'tamil';
      const res = await fetchYouTubeSongs({ query, language: targetLang, type, maxResults: 15 });
      if (res.items.length > 0) {
        saveTracksToYouTubeLibrary(res.items);
        setYoutubeTracks((prev) => {
          const map = new Map<string, Track>();
          for (const item of res.items) map.set(item.id, item);
          for (const item of prev) if (!map.has(item.id)) map.set(item.id, item);
          return Array.from(map.values());
        });
      }
      if (res.albums.length > 0) {
        res.albums.forEach((mapped) => handleRegisterDynamicAlbum(mapped));
      }
      return {
        items: res.items,
        albums: res.albums,
        error: res.error,
        fromCache: res.fromCache,
      };
    },
    [selectedLanguages, handleRegisterDynamicAlbum]
  );

  // Zero-quota direct YouTube IFrame Player search fallback (player.loadPlaylist({ listType: 'search', list: query }))
  const handlePlayYouTubeSearch = useCallback(
    (query: string) => {
      const cleanQ = query.trim();
      if (!cleanQ) return;
      const placeholderTrack: Track = {
        id: `yt-direct-${Date.now()}`,
        title: cleanQ.replace(/\s+official\s+song$/i, ''),
        artistId: 'youtube-search',
        artistName: 'YouTube Direct Search',
        albumId: 'youtube-search',
        albumTitle: 'Live Search Player',
        language: selectedLanguages[0] || 'tamil',
        duration: 240,
        genre: 'Search',
        mood: 'romance',
        year: new Date().getFullYear(),
        plays: 'YouTube',
        source: 'youtube',
        songCategory: 'cinema',
        formatLabel: 'YouTube HD',
        coverImage: ART.studioPulse,
        palette: ['#065f46', '#1e1b4b'],
        lyrics: [{ time: 0, text: `Searching YouTube: ${cleanQ}` }],
        synth: { bpm: 100, rootMidi: 60, scale: 'major', style: 'melody', chords: [0, 4, 5, 3], seed: 1 },
      };
      dynamicTracksRef.current.set(placeholderTrack.id, placeholderTrack);
      setYoutubeTracks((prev) => [placeholderTrack, ...prev]);
      audioEngine.pause();
      setQueueIds([placeholderTrack.id]);
      setCurrentIndex(0);
      setCurrentTime(0);
      setDuration(240);
      setDirectYtSearchQuery(cleanQ);
      setIsPlaying(true);
      showToast(`Playing "${placeholderTrack.title}" directly from YouTube`);
    },
    [selectedLanguages, showToast]
  );

  const handleDirectVideoMeta = useCallback(
    (meta: { videoId: string; title: string; author: string }) => {
      if (!directYtSearchQuery || !meta.videoId) return;
      const cleanedTitle = cleanSongTitle(meta.title) || meta.title;
      const cleanedAuthor = meta.author.replace(/\s*-\s*Topic$/i, '').trim();
      const detectedLang = detectSongLanguage(
        { title: meta.title, artist: cleanedAuthor },
        selectedLanguages[0] || 'tamil'
      );
      const realTrack: Track = {
        id: `yt-${meta.videoId}`,
        title: cleanedTitle,
        artistId: 'youtube-direct',
        artistName: cleanedAuthor,
        albumId: 'youtube-search',
        albumTitle: 'YouTube Music',
        language: detectedLang,
        duration: duration || 225,
        genre: 'Music',
        mood: 'romance',
        year: new Date().getFullYear(),
        plays: 'YouTube',
        source: 'youtube',
        songCategory: 'cinema',
        youtubeVideoId: meta.videoId,
        formatLabel: 'YouTube HD',
        coverImage: `https://i.ytimg.com/vi/${meta.videoId}/maxresdefault.jpg`,
        palette: ['#065f46', '#1e1b4b'],
        lyrics: [],
        synth: { bpm: 100, rootMidi: 60, scale: 'major', style: 'melody', chords: [0, 4, 5, 3], seed: 1 },
      };
      dynamicTracksRef.current.set(realTrack.id, realTrack);
      saveTracksToYouTubeLibrary([realTrack]);
      setYoutubeTracks((prev) => (prev.some((t) => t.id === realTrack.id) ? prev : [realTrack, ...prev]));
      setQueueIds((prev) => (prev.length > 0 ? prev.map((id, i) => (i === currentIndex ? realTrack.id : id)) : [realTrack.id]));
      setDirectYtSearchQuery(null);
    },
    [directYtSearchQuery, selectedLanguages, duration, currentIndex]
  );

  const wrappedStats = useMemo(
    () => buildWrappedStats(history, allTracks, ARTISTS, selectedLanguages),
    [history, allTracks, selectedLanguages]
  );

  // 2.5s Transparent Logo Splash Screen Gate (always shown on first open before Login/App)
  if (showSplash) {
    return <SplashScreen durationMs={2500} onDone={() => setShowSplash(false)} />;
  }

  // Onboarding Screen Gate
  if (showOnboarding) {
    return (
      <OnboardingFlow
        initialLanguages={selectedLanguages}
        initialArtists={selectedArtistIds}
        existingProfile={onboarded ? profile : null}
        startStep={editingOnboarding === false ? 0 : editingOnboarding}
        onCancel={editingOnboarding !== false ? () => setEditingOnboarding(false) : undefined}
        onComplete={({ profile: nextProfile, selectedLanguages: nextLangs, selectedArtistIds: nextArtists }) => {
          setProfile(nextProfile);
          setSelectedLanguages(nextLangs);
          setSelectedArtistIds(nextArtists);
          setOnboarded(true);
          setEditingOnboarding(false);
          // Immediately reset queue to match newly chosen languages!
          const nextTracks = filterTracksByLanguages(TRACKS, nextLangs);
          if (nextTracks.length > 0) {
            setQueueIds(nextTracks.slice(0, 12).map((t) => t.id));
            setCurrentIndex(0);
            setDuration(nextTracks[0].duration);
            setCurrentTime(0);
            audioEngine.pause();
            setIsPlaying(false);
          }
          setActiveView({ type: 'home' });
          showToast(`Personalized for ${nextLangs.length} ${nextLangs.length === 1 ? 'language' : 'languages'}`);
        }}
      />
    );
  }

  // Active view content resolver
  const renderMainContent = () => {
    switch (activeView.type) {
      case 'search':
        return (
          <SearchView
            selectedLanguages={selectedLanguages}
            artists={ARTISTS}
            albums={allAlbums}
            tracks={allTracks}
            playlists={allPlaylists}
            likedTrackIds={likedTrackIds}
            youtubeConfigured={youtubeConfigured}
            onSearchYouTube={handleSearchYouTube}
            onPlayYouTubeSearch={handlePlayYouTubeSearch}
            onRegisterDynamicAlbum={handleRegisterDynamicAlbum}
            onPlayTrack={handlePlayTrack}
            onPlayDynamicTrack={handlePlayDynamicTrack}
            onPlayNext={handlePlayNext}
            onPlayNextDynamic={handlePlayNextDynamic}
            onToggleLike={toggleLike}
            onNavigate={navigate}
          />
        );
      case 'library':
        return (
          <LibraryView
            activeTab={activeView.tab || 'playlists'}
            profile={profile}
            playlists={allPlaylists}
            folders={folders}
            likedTrackIds={likedTrackIds}
            downloadedTrackIds={downloadedTrackIds}
            localTracks={localTracks}
            allTracks={allTracks}
            artists={filteredArtists}
            followedArtistIds={selectedArtistIds}
            history={history}
            onChangeTab={(tab) => setActiveView({ type: 'library', tab })}
            onNavigate={navigate}
            onPlayTrack={handlePlayTrack}
            onToggleLike={toggleLike}
            onToggleDownload={toggleDownloadTrack}
            onUploadLocalFiles={handleUploadLocalFiles}
            onCreatePlaylist={() => setCreateModalMode('playlist')}
            onCreateFolder={() => setCreateModalMode('folder')}
            onDeletePlaylist={(pid) => {
              setUserPlaylists((prev) => prev.filter((p) => p.id !== pid));
              if (authUserUid && profile.cloudSyncEnabled) {
                void deletePlaylistFromCloud(authUserUid, pid).catch(() => undefined);
              }
              showToast('Playlist deleted');
            }}
            onOpenBlend={() => setShowBlendModal(true)}
          />
        );
      case 'radio':
        return (
          <RadioView
            stations={filteredRadio}
            artists={filteredArtists}
            tracks={filteredTracks}
            selectedLanguages={selectedLanguages}
            onPlayStation={handlePlayStation}
            onPlayArtistRadio={handlePlayArtistRadio}
          />
        );
      case 'settings':
        return (
          <ProfileSettingsView
            profile={profile}
            theme={theme}
            selectedLanguages={selectedLanguages}
            audioSettings={mergedAudioSettings}
            sleepLabel={sleepLabel}
            activeDevice={activeDevice}
            onUpdateAudioSettings={(patch) => setAudioSettings((prev) => ({ ...prev, ...patch }))}
            onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            onChangeLanguages={() => setEditingOnboarding(1)}
            onOpenEq={() => setShowEqModal(true)}
            onOpenSleepTimer={() => setShowSleepModal(true)}
            onOpenConnect={() => setShowConnectModal(true)}
            onOpenWrapped={() => setShowWrappedModal(true)}
            onToggleCloudSync={() =>
              setProfile((prev) => ({
                ...prev,
                cloudSyncEnabled: !prev.cloudSyncEnabled,
                lastSyncedAt: Date.now(),
              }))
            }
            isCloudSignedIn={Boolean(authUserUid)}
            onGoogleSignIn={() => {
              void signInWithGoogle()
                .then((gProfile) => {
                  setProfile(gProfile);
                  showToast(`Signed in as ${gProfile.name} — cloud sync active`);
                })
                .catch(() => showToast('Google sign-in cancelled'));
            }}
            onSignOut={() => {
              audioEngine.pause();
              setIsPlaying(false);
              void signOutFirebase().catch(() => undefined);
              setOnboarded(false);
              setEditingOnboarding(false);
            }}
          />
        );
      case 'artist': {
        const artist = ARTISTS.find((a) => a.id === activeView.artistId);
        if (!artist) {
          return (
            <div className="p-10 text-center text-slate-400">
              Artist not found.
            </div>
          );
        }
        const artistTracks = allTracks.filter((t) => t.artistId === artist.id);
        const artistAlbums = allAlbums.filter((al) => al.artistId === artist.id);
        return (
          <CollectionDetailView
            mode="artist"
            artist={artist}
            tracks={artistTracks}
            artistAlbums={artistAlbums}
            loadingMessage={artistLoading ? `Loading all ${artist.name} songs & movie albums…` : undefined}
            likedTrackIds={likedTrackIds}
            downloadedTrackIds={downloadedTrackIds}
            followedArtistIds={selectedArtistIds}
            currentTrackId={currentTrack?.id || null}
            onBack={goBack}
            onNavigate={navigate}
            onPlayTrack={handlePlayTrack}
            onShufflePlay={handleShufflePlay}
            onToggleLike={toggleLike}
            onToggleFollow={toggleFollowArtist}
            onDownloadCollection={downloadCollection}
            onPlayNext={handlePlayNext}
            onAddToQueue={handleAddToQueue}
            onOpenAddToPlaylist={(tid) => setAddToPlaylistTrackId(tid)}
          />
        );
      }
      case 'album': {
        const album =
          dynamicAlbums.find((al) => al.id === activeView.albumId) ||
          allAlbums.find((al) => al.id === activeView.albumId);
        if (!album) {
          return (
            <div className="p-10 text-center text-slate-400">
              Album not found.
            </div>
          );
        }
        const albumTracks = allTracks.filter((t) => t.albumId === album.id);
        return (
          <CollectionDetailView
            mode="album"
            album={album}
            tracks={albumTracks}
            likedTrackIds={likedTrackIds}
            downloadedTrackIds={downloadedTrackIds}
            followedArtistIds={selectedArtistIds}
            currentTrackId={currentTrack?.id || null}
            onBack={goBack}
            onNavigate={navigate}
            onPlayTrack={handlePlayTrack}
            onShufflePlay={handleShufflePlay}
            onToggleLike={toggleLike}
            onToggleFollow={toggleFollowArtist}
            onDownloadCollection={downloadCollection}
            onPlayNext={handlePlayNext}
            onAddToQueue={handleAddToQueue}
            onOpenAddToPlaylist={(tid) => setAddToPlaylistTrackId(tid)}
          />
        );
      }
      case 'playlist': {
        const playlist = allPlaylists.find((p) => p.id === activeView.playlistId);
        if (!playlist) {
          return (
            <div className="p-10 text-center text-slate-400">
              Playlist not found.
            </div>
          );
        }
        const plTracks = playlist.trackIds
          .map((id) => trackMap.get(id))
          .filter((t): t is Track => Boolean(t));
        return (
          <CollectionDetailView
            mode="playlist"
            playlist={playlist}
            tracks={plTracks}
            likedTrackIds={likedTrackIds}
            downloadedTrackIds={downloadedTrackIds}
            followedArtistIds={selectedArtistIds}
            currentTrackId={currentTrack?.id || null}
            onBack={goBack}
            onNavigate={navigate}
            onPlayTrack={handlePlayTrack}
            onShufflePlay={handleShufflePlay}
            onToggleLike={toggleLike}
            onToggleFollow={toggleFollowArtist}
            onDownloadCollection={downloadCollection}
            onPlayNext={handlePlayNext}
            onAddToQueue={handleAddToQueue}
            onOpenAddToPlaylist={(tid) => setAddToPlaylistTrackId(tid)}
            onMovePlaylistTrack={
              playlist.isSystem
                ? undefined
                : (from, to) =>
                    setUserPlaylists((prev) =>
                      prev.map((p) =>
                        p.id === playlist.id
                          ? { ...p, trackIds: moveQueueItem(p.trackIds, from, to), updatedAt: Date.now() }
                          : p
                      )
                    )
            }
            onRemovePlaylistTrack={
              playlist.isSystem
                ? undefined
                : (tid) =>
                    setUserPlaylists((prev) =>
                      prev.map((p) =>
                        p.id === playlist.id
                          ? { ...p, trackIds: p.trackIds.filter((id) => id !== tid), updatedAt: Date.now() }
                          : p
                      )
                    )
            }
            onToggleCollab={
              playlist.isSystem
                ? undefined
                : () => {
                    setUserPlaylists((prev) =>
                      prev.map((p) =>
                        p.id === playlist.id ? { ...p, isCollaborative: !p.isCollaborative } : p
                      )
                    );
                    showToast(
                      playlist.isCollaborative ? 'Collaboration disabled' : 'Playlist opened for friends'
                    );
                  }
            }
          />
        );
      }
      case 'home':
      default:
        return (
          <HomeView
            profile={profile}
            selectedLanguages={selectedLanguages}
            artists={filteredArtists}
            albums={filteredAlbums}
            tracks={filteredTracks}
            dailyMixes={dailyMixes}
            likedTrackIds={likedTrackIds}
            recentTrackIds={history.map((h) => h.trackId)}
            currentTrackId={currentTrack?.id || null}
            isPlaying={isPlaying}
            youtubeConfigured={youtubeConfigured}
            youtubeLoading={youtubeLoading}
            onPlayTrack={handlePlayTrack}
            onToggleLike={toggleLike}
            onNavigate={navigate}
            onChangeLanguages={() => setEditingOnboarding(1)}
            onOpenWrapped={() => setShowWrappedModal(true)}
          />
        );
    }
  };

  return (
    <div className="h-screen w-full overflow-hidden flex bg-slate-50 dark:bg-[#090B10] text-slate-900 dark:text-slate-100 transition-colors">
      <Sidebar
        activeView={activeView}
        likedCount={likedTrackIds.length}
        playlists={allPlaylists}
        onNavigate={navigate}
        onCreatePlaylist={() => setCreateModalMode('playlist')}
        onOpenJam={() => setShowJamModal(true)}
        onOpenWrapped={() => setShowWrappedModal(true)}
        onOpenDrivingMode={() => setShowDrivingMode(true)}
        onOpenTranslate={() => setShowTranslateModal(true)}
      />

      <main className="flex-1 h-full overflow-y-auto px-4 sm:px-6 lg:px-8 pt-6 pb-36 md:pb-28 relative">
        <div className="max-w-7xl mx-auto">{renderMainContent()}</div>
      </main>

      <NowPlayingBar
        track={currentTrack}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        muted={muted}
        isLiked={currentTrack ? likedTrackIds.includes(currentTrack.id) : false}
        shuffle={shuffle}
        smartShuffle={smartShuffle}
        repeat={repeat}
        audioSettings={mergedAudioSettings}
        onTogglePlay={handleTogglePlay}
        onPrev={handlePrev}
        onNext={handleNext}
        onSeek={handleSeek}
        onVolumeChange={(val) => {
          setVolume(val);
          if (val > 0 && muted) setMuted(false);
        }}
        onToggleMute={() => setMuted((m) => !m)}
        onToggleLike={() => currentTrack && toggleLike(currentTrack.id)}
        onCycleShuffle={handleCycleShuffle}
        onCycleRepeat={handleCycleRepeat}
        onQuickQualityChange={handleQuickQualityChange}
        onOpenFullPlayer={(tab = 'art') => {
          setFullPlayerTab(tab);
          setFullPlayerOpen(true);
        }}
        onOpenQueue={() => setShowQueueModal(true)}
        onOpenEq={() => setShowEqModal(true)}
      />

      <FullPlayerModal
        open={fullPlayerOpen}
        initialTab={fullPlayerTab}
        track={currentTrack}
        liveLyrics={currentLiveLyrics}
        lyricsLoading={lyricsLoading}
        lyricsEnriching={lyricsEnriching}
        lyricsRateLimited={lyricsRateLimited}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        isLiked={currentTrack ? likedTrackIds.includes(currentTrack.id) : false}
        shuffle={shuffle}
        smartShuffle={smartShuffle}
        repeat={repeat}
        audioSettings={mergedAudioSettings}
        sleepLabel={sleepLabel}
        onClose={() => setFullPlayerOpen(false)}
        onChangeTab={setFullPlayerTab}
        onTogglePlay={handleTogglePlay}
        onPrev={handlePrev}
        onNext={handleNext}
        onSeek={handleSeek}
        onToggleLike={() => currentTrack && toggleLike(currentTrack.id)}
        onCycleShuffle={handleCycleShuffle}
        onCycleRepeat={handleCycleRepeat}
        onUpdateAudioSettings={(patch) => setAudioSettings((prev) => ({ ...prev, ...patch }))}
        onOpenEq={() => setShowEqModal(true)}
        onOpenQueue={() => setShowQueueModal(true)}
        onOpenSleepTimer={() => setShowSleepModal(true)}
        onOpenShare={() => setShowShareModal(true)}
        onOpenConnect={() => setShowConnectModal(true)}
        onOpenTranslate={() => setShowTranslateModal(true)}
        onOpenDrivingMode={() => {
          setFullPlayerOpen(false);
          setShowDrivingMode(true);
        }}
      />

      {showEqModal && (
        <EqualizerModal
          audioSettings={mergedAudioSettings}
          isYouTubeActive={Boolean(activeYouTubeId)}
          onUpdate={(patch) => setAudioSettings((prev) => ({ ...prev, ...patch }))}
          onClose={() => setShowEqModal(false)}
        />
      )}

      {showQueueModal && (
        <QueueModal
          queueIds={queueIds}
          currentIndex={currentIndex}
          allTracks={allTracks}
          smartShuffle={smartShuffle}
          repeat={repeat}
          autoplayEnabled={mergedAudioSettings.autoplayQueue}
          onPlayIndex={(idx) => playAtQueueIndex(idx)}
          onMove={(from, to) => {
            setQueueIds((prev) => moveQueueItem(prev, from, to));
            if (from === currentIndex) setCurrentIndex(to);
            else if (from < currentIndex && to >= currentIndex) setCurrentIndex((i) => i - 1);
            else if (from > currentIndex && to <= currentIndex) setCurrentIndex((i) => i + 1);
          }}
          onPlayNext={handlePlayNext}
          onRemove={(idx) => {
            if (idx === currentIndex) return;
            setQueueIds((prev) => prev.filter((_, i) => i !== idx));
            if (idx < currentIndex) setCurrentIndex((i) => i - 1);
          }}
          onToggleSmartShuffle={handleCycleShuffle}
          onCycleRepeat={handleCycleRepeat}
          onToggleAutoplay={() =>
            setAudioSettings((prev) => ({
              ...prev,
              autoplayQueue: !(prev.autoplayQueue ?? true),
            }))
          }
          onClearUpcoming={() => setQueueIds((prev) => prev.slice(0, currentIndex + 1))}
          onClose={() => setShowQueueModal(false)}
        />
      )}

      {createModalMode && (
        <CreatePlaylistModal
          mode={createModalMode}
          folders={folders}
          onCreatePlaylist={handleCreatePlaylist}
          onCreateFolder={handleCreateFolder}
          onClose={() => setCreateModalMode(null)}
        />
      )}

      {showSleepModal && (
        <SleepTimerModal
          sleepTimer={sleepTimer}
          sleepRemainingSec={sleepRemainingSec}
          isFading={isSleepFading}
          onSetTimer={(next) => {
            setSleepTimer(next);
            if (next.mode === 'off') {
              setSleepFadeMult(1);
              showToast('Sleep timer cancelled');
            } else if (next.mode === 'end_of_track') {
              showToast('Playback will fade out at the end of this track');
            } else {
              const mins = Math.round(next.totalSeconds / 60);
              showToast(
                `Sleep timer set for ${mins} min${next.fadeSeconds > 0 ? ` (${next.fadeSeconds}s fade-out)` : ''}`
              );
            }
          }}
          onClose={() => setShowSleepModal(false)}
        />
      )}

      {showDrivingMode && (
        <DrivingModeOverlay
          track={currentTrack}
          isPlaying={isPlaying}
          onTogglePlay={handleTogglePlay}
          onPrev={handlePrev}
          onNext={handleNext}
          onClose={() => setShowDrivingMode(false)}
        />
      )}

      {showJamModal && (
        <JamModal
          sessionCode={jamCode}
          activeTrack={currentTrack}
          onStartJam={() => showToast(`Live Jam ${jamCode} active with friends`)}
          onClose={() => setShowJamModal(false)}
        />
      )}

      {showBlendModal && (
        <BlendModal
          onCreateBlend={handleCreateBlend}
          onClose={() => setShowBlendModal(false)}
        />
      )}

      {showShareModal && (
        <ShareCardModal track={currentTrack} onClose={() => setShowShareModal(false)} />
      )}

      {showWrappedModal && (
        <WrappedModal stats={wrappedStats} onClose={() => setShowWrappedModal(false)} />
      )}

      {showConnectModal && (
        <ConnectDeviceModal
          activeDeviceId={activeDevice.id}
          onSelectDevice={(dev) => {
            setActiveDevice(dev);
            showToast(`Connected to ${dev.name}`);
          }}
          onClose={() => setShowConnectModal(false)}
        />
      )}

      {addToPlaylistTrackId && (
        <AddToPlaylistModal
          track={trackMap.get(addToPlaylistTrackId) || null}
          playlists={userPlaylists}
          onSelectPlaylist={handleAddTrackToPlaylist}
          onClose={() => setAddToPlaylistTrackId(null)}
        />
      )}

      <LiveTranslatorModal
        open={showTranslateModal}
        onClose={() => setShowTranslateModal(false)}
      />

      <YouTubePlayerBridge
        videoId={activeYouTubeId}
        searchQuery={!activeYouTubeId ? directYtSearchQuery : null}
        isPlaying={isPlaying && Boolean(activeYouTubeId || directYtSearchQuery)}
        volume={effectiveVolume}
        seekRequest={ytSeekRequest}
        onTimeUpdate={(t, d) => {
          setCurrentTime(t);
          if (d > 0) setDuration(d);
        }}
        onVideoMeta={handleDirectVideoMeta}
        onEnded={handleTrackEnded}
        onError={() => {
          setIsPlaying(false);
          showToast('YouTube stream blocked or unavailable — tap Next to try another song');
        }}
      />

      {/* Subtle Toast Confirmation */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 right-5 z-[80] px-4 py-2.5 rounded-xl bg-[#121621] border border-emerald-400/40 text-emerald-200 text-xs font-semibold shadow-2xl pointer-events-none"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
