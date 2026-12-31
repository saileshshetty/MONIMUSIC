import { useMemo, useState } from 'react';
import {
  Bell,
  Heart,
  Play,
  Radio,
  Search,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { ART, MOODS, getLanguageMeta } from '../data/catalog';
import { detectTrackMood, type VibeMoodId } from '../utils/musicLogic';
import type {
  Album,
  AppView,
  Artist,
  HomeFilter,
  LanguageId,
  MoodId,
  Playlist,
  Track,
  UserProfile,
} from '../types/music';
import { AlbumCover, ArtistAvatar, MoniLogo } from './Artwork';
import { cleanSongTitle } from '../utils/mediaHelpers';

interface HomeViewProps {
  profile: UserProfile;
  selectedLanguages: LanguageId[];
  artists: Artist[];
  albums: Album[];
  tracks: Track[];
  dailyMixes: Playlist[];
  likedTrackIds: string[];
  recentTrackIds: string[];
  currentTrackId: string | null;
  isPlaying: boolean;
  youtubeConfigured: boolean;
  youtubeLoading: boolean;
  onPlayTrack: (trackId: string, queueIds?: string[]) => void;
  onToggleLike: (trackId: string) => void;
  onNavigate: (view: AppView) => void;
  onChangeLanguages: () => void;
  onOpenWrapped: () => void;
}

const FILTER_TABS: { id: HomeFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'cinema', label: 'Cinema Songs' },
  { id: 'album', label: 'Album Songs' },
  { id: 'moods', label: 'Moods' },
];

const CURATED_VIBE_ROWS: Array<{ id: VibeMoodId; title: string; subtitle: string }> = [
  { id: 'sad', title: 'Sad Melodies', subtitle: 'Heartfelt songs matched to your mood' },
  { id: 'mass', title: 'Mass Beats', subtitle: 'High-energy anthems & hero themes' },
  { id: 'romantic', title: 'Romantic', subtitle: 'Timeless love melodies across your languages' },
  { id: 'lofi', title: 'Lo-Fi & Chill', subtitle: 'Late-night slowed & peaceful tracks' },
];

export function HomeView({
  profile,
  selectedLanguages,
  artists,
  albums,
  tracks,
  dailyMixes,
  likedTrackIds,
  recentTrackIds,
  currentTrackId,
  isPlaying,
  youtubeConfigured,
  youtubeLoading,
  onPlayTrack,
  onToggleLike,
  onNavigate,
  onChangeLanguages,
  onOpenWrapped,
}: HomeViewProps) {
  const [filter, setFilter] = useState<HomeFilter>('all');
  const [selectedMood, setSelectedMood] = useState<MoodId | 'all'>('all');
  const [showAlerts, setShowAlerts] = useState(false);

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const filteredTracks = useMemo(() => {
    let base = tracks;
    if (filter === 'cinema') base = base.filter((t) => t.songCategory === 'cinema');
    if (filter === 'album') base = base.filter((t) => t.songCategory === 'album');
    if (selectedMood !== 'all') base = base.filter((t) => t.mood === selectedMood);
    return base;
  }, [tracks, filter, selectedMood]);

  const recentlyPlayed = useMemo(() => {
    const trackMap = new Map(tracks.map((t) => [t.id, t]));
    const fromHistory = recentTrackIds.map((id) => trackMap.get(id)).filter((t): t is Track => Boolean(t));
    if (fromHistory.length >= 4) return fromHistory.slice(0, 6);
    const seen = new Set(fromHistory.map((t) => t.id));
    return [...fromHistory, ...tracks.filter((t) => !seen.has(t.id))].slice(0, 6);
  }, [tracks, recentTrackIds]);

  const trendingTracks = useMemo(
    () =>
      [...filteredTracks]
        .sort((a, b) => (a.trendingRank ?? 99) - (b.trendingRank ?? 99))
        .slice(0, 8),
    [filteredTracks]
  );

  const newReleases = useMemo(() => {
    const newer = filteredTracks.filter((t) => t.isNewRelease);
    return (newer.length > 0 ? newer : filteredTracks).slice(0, 8);
  }, [filteredTracks]);

  const vibeRows = useMemo(() => {
    const groups: Record<VibeMoodId, Track[]> = {
      sad: [],
      mass: [],
      romantic: [],
      lofi: [],
      party: [],
      melody: [],
    };
    for (const t of filteredTracks) {
      const vibe = detectTrackMood(t.title, `${t.albumTitle} ${t.genre} ${t.mood}`);
      groups[vibe].push(t);
    }
    return CURATED_VIBE_ROWS.map((row) => ({
      ...row,
      items: groups[row.id].slice(0, 6),
    })).filter((row) => row.items.length > 0);
  }, [filteredTracks]);

  const spotlightTrack = newReleases[0] || tracks[0];
  const languageSummary = selectedLanguages.map((id) => getLanguageMeta(id).name).join(' · ');

  return (
    <div className="space-y-8 pb-8">
      {/* Top Greeting Header */}
      <header className="flex flex-col gap-5">
        {/* Mobile top-left original logo & brand name (transparent, no background) */}
        <div className="md:hidden flex items-center justify-between gap-3">
          <MoniLogo size={42} showWordmark />
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate({ type: 'search' })}
              aria-label="Open search"
              className="w-10 h-10 rounded-full bg-slate-200/80 dark:bg-white/[0.07] hover:bg-slate-300 dark:hover:bg-white/[0.12] flex items-center justify-center text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 sm:hidden">
                {greeting}
              </div>
              <h1 className="font-display text-xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
                <span className="hidden sm:inline">{greeting}, </span>
                {profile.name}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 truncate mt-0.5">
                {languageSummary} · YouTube HD free
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate({ type: 'search' })}
              aria-label="Open search"
              className="hidden md:flex w-10 h-10 rounded-full bg-slate-200/80 dark:bg-white/[0.07] hover:bg-slate-300 dark:hover:bg-white/[0.12] items-center justify-center text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowAlerts((v) => !v)}
                aria-label="New artist release alerts"
                aria-expanded={showAlerts}
                className="w-10 h-10 rounded-full bg-slate-200/80 dark:bg-white/[0.07] hover:bg-slate-300 dark:hover:bg-white/[0.12] flex items-center justify-center text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
              </button>
              {showAlerts && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-white dark:bg-[#141824] border border-slate-200 dark:border-white/10 shadow-2xl p-4 z-30 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      New Releases
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAlerts(false)}
                      className="text-xs text-slate-500 hover:text-emerald-400 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {newReleases.slice(0, 3).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          onPlayTrack(t.id, newReleases.map((x) => x.id));
                          setShowAlerts(false);
                        }}
                        className="w-full flex items-center gap-3 text-left p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                      >
                        <AlbumCover
                          src={t.coverImage}
                          videoId={t.youtubeVideoId}
                          alt={cleanSongTitle(t.title)}
                          palette={t.palette}
                          sizeClass="h-10"
                          roundedClass="rounded-lg"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {cleanSongTitle(t.title)}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {t.artistName} · {t.year}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onChangeLanguages}
              className="hidden sm:inline-flex items-center px-3.5 h-10 rounded-full bg-slate-200/80 dark:bg-white/[0.07] hover:bg-slate-300 dark:hover:bg-white/[0.12] text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              Change Languages
            </button>
          </div>
        </div>

        {/* Interactive Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilter(tab.id);
                  if (tab.id !== 'moods') setSelectedMood('all');
                }}
                className={`px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
                  active
                    ? 'bg-gradient-to-r from-emerald-500 to-violet-600 text-white shadow-md shadow-emerald-950/30'
                    : 'bg-slate-200/70 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 hover:bg-slate-300/80 dark:hover:bg-white/[0.1]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        {youtubeLoading && (
          <p className="text-xs text-emerald-600 dark:text-emerald-400">
            Loading official songs…
          </p>
        )}
      </header>

      {/* Hero Live Spotlight */}
      {spotlightTrack && (
        <section className="relative rounded-3xl overflow-hidden min-h-[220px] sm:min-h-[250px] flex items-end border border-slate-200 dark:border-white/10">
          <img
            src={ART.heroStage}
            alt="Featured live concert stage"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#090B10]/95 via-[#090B10]/70 to-[#090B10]/30"
          />
          <div className="relative z-10 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 w-full">
            <div className="space-y-2 max-w-xl">
              <div className="text-xs font-medium text-emerald-300">
                {spotlightTrack.songCategory === 'cinema' ? 'Cinema Song' : 'Album Song'} · {getLanguageMeta(spotlightTrack.language).name} · {spotlightTrack.youtubeVideoId ? 'YouTube HD' : 'Curated Pick'}
              </div>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-tight text-balance">
                {cleanSongTitle(spotlightTrack.title)}
              </h2>
              <p className="text-sm text-slate-300">
                {spotlightTrack.artistName} · {spotlightTrack.albumTitle} · {spotlightTrack.plays}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onPlayTrack(spotlightTrack.id, filteredTracks.map((t) => t.id))}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-emerald-500 hover:bg-emerald-400 text-[#090B10] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play Now</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleLike(spotlightTrack.id)}
                aria-label={likedTrackIds.includes(spotlightTrack.id) ? 'Remove from liked songs' : 'Save to liked songs'}
                className={`w-11 h-11 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
                  likedTrackIds.includes(spotlightTrack.id)
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                    : 'bg-black/40 border-white/25 text-white hover:bg-black/60'
                }`}
              >
                <Heart
                  className={`w-4 h-4 ${likedTrackIds.includes(spotlightTrack.id) ? 'fill-current' : ''}`}
                />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Made For You — Daily Mixes Carousel */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Made For You
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Personalized strictly from your selected languages and artists
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenWrapped}
            className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>View Recap</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {dailyMixes.map((mix) => (
            <button
              key={mix.id}
              type="button"
              onClick={() => onNavigate({ type: 'playlist', playlistId: mix.id })}
              className="group text-left rounded-2xl p-3 bg-white dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] border border-slate-200/80 dark:border-white/[0.07] transition-all cursor-pointer"
            >
              <div className="relative mb-3">
                <AlbumCover
                  src={mix.coverImage}
                  alt={mix.name}
                  palette={mix.palette || ['#065f46', '#4c1d95']}
                  roundedClass="rounded-xl"
                />
                <span className="absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-emerald-500 text-[#090B10] flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition-opacity">
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </span>
              </div>
              <div className="font-display font-semibold text-sm text-slate-900 dark:text-white truncate">
                {mix.name}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                {mix.description}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Recently Played Compact Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Recently Played
          </h2>
          <button
            type="button"
            onClick={() => onNavigate({ type: 'library', tab: 'history' })}
            className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-emerald-400 cursor-pointer"
          >
            History
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {recentlyPlayed.map((track) => {
            const active = currentTrackId === track.id;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => onPlayTrack(track.id, recentlyPlayed.map((t) => t.id))}
                className={`group flex items-center gap-3.5 p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-emerald-500/12 border-emerald-400/40'
                    : 'bg-white dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] border-slate-200/80 dark:border-white/[0.07]'
                }`}
              >
                <div className="relative shrink-0">
                  <AlbumCover
                    src={track.coverImage}
                    videoId={track.youtubeVideoId}
                    alt={cleanSongTitle(track.title)}
                    palette={track.palette}
                    sizeClass="h-14"
                    roundedClass="rounded-xl"
                  />
                  <span
                    className={`absolute inset-0 rounded-xl bg-black/40 flex items-center justify-center transition-opacity ${
                      active && isPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    <Play className="w-5 h-5 text-white fill-current" />
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className={`text-sm font-semibold truncate ${active ? 'text-emerald-600 dark:text-emerald-300' : 'text-slate-900 dark:text-white'}`}>
                    {cleanSongTitle(track.title)}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {track.artistName} · {getLanguageMeta(track.language).name}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Mix by Mood Banner */}
      <section className="rounded-3xl p-5 sm:p-6 bg-gradient-to-r from-emerald-600/90 via-teal-600/85 to-violet-600/90 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2">
          <h2 className="font-display text-xl font-bold">Mix by Mood</h2>
          <div className="flex flex-wrap gap-2">
            {MOODS.map((m) => {
              const active = selectedMood === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setSelectedMood(active ? 'all' : m.id);
                    setFilter('moods');
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-[#090B10]'
                      : 'bg-white/15 hover:bg-white/25 text-white'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate({ type: 'radio' })}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Radio className="w-4 h-4" />
          <span>Tune Live Radio</span>
        </button>
      </section>

      {/* Your Artists (Strictly Filtered!) */}
      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Your Artists
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {artists.length} artists across {selectedLanguages.length} selected{' '}
              {selectedLanguages.length === 1 ? 'language' : 'languages'}
            </p>
          </div>
        </div>

        <div className="flex gap-5 overflow-x-auto no-scrollbar pb-2">
          {artists.map((artist) => (
            <button
              key={artist.id}
              type="button"
              onClick={() => onNavigate({ type: 'artist', artistId: artist.id })}
              className="flex flex-col items-center gap-2.5 shrink-0 w-24 sm:w-28 group cursor-pointer"
            >
              <ArtistAvatar
                artist={artist}
                size="lg"
                className="group-hover:scale-[1.05]"
              />
              <div className="text-center w-full">
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {artist.name}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {getLanguageMeta(artist.language).name}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Spotify-Style Curated Mood Rows (uses cached tracks — 0 API quota) */}
      {vibeRows.length > 0 && (
        <div className="space-y-8">
          {vibeRows.map((row) => (
            <section key={row.id} className="space-y-3">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {row.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{row.subtitle}</p>
              </div>
              <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
                {row.items.map((track) => {
                  const active = currentTrackId === track.id;
                  return (
                    <button
                      key={`${row.id}-${track.id}`}
                      type="button"
                      onClick={() => onPlayTrack(track.id, row.items.map((t) => t.id))}
                      className={`group shrink-0 w-40 sm:w-44 text-left p-2.5 rounded-2xl border transition-all cursor-pointer ${
                        active
                          ? 'bg-emerald-500/12 border-emerald-400/40'
                          : 'bg-white dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] border-slate-200/80 dark:border-white/[0.07]'
                      }`}
                    >
                      <div className="relative mb-2.5">
                        <AlbumCover
                          src={track.coverImage}
                          videoId={track.youtubeVideoId}
                          alt={cleanSongTitle(track.title)}
                          palette={track.palette}
                          roundedClass="rounded-xl"
                        />
                        <span
                          className={`absolute bottom-2 right-2 w-9 h-9 rounded-full bg-emerald-500 text-[#090B10] flex items-center justify-center shadow-lg transition-opacity ${
                            active && isPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        </span>
                      </div>
                      <div className={`text-sm font-semibold truncate ${active ? 'text-emerald-600 dark:text-emerald-300' : 'text-slate-900 dark:text-white'}`}>
                        {cleanSongTitle(track.title)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {track.artistName}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Trending Charts */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-emerald-500" />
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Trending Charts
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {trendingTracks.map((track, idx) => {
            const active = currentTrackId === track.id;
            const liked = likedTrackIds.includes(track.id);
            return (
              <div
                key={track.id}
                className={`flex items-center gap-3 p-2.5 rounded-xl border transition-colors ${
                  active
                    ? 'bg-emerald-500/10 border-emerald-400/35'
                    : 'bg-white dark:bg-white/[0.03] border-slate-200/70 dark:border-white/[0.06] hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                }`}
              >
                <span className="w-6 text-center text-xs font-semibold tabular-nums text-slate-500">
                  {idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => onPlayTrack(track.id, trendingTracks.map((t) => t.id))}
                  className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                >
                  <AlbumCover
                    src={track.coverImage}
                    videoId={track.youtubeVideoId}
                    alt={cleanSongTitle(track.title)}
                    palette={track.palette}
                    sizeClass="h-11"
                    roundedClass="rounded-lg"
                  />
                  <div className="min-w-0">
                    <div className={`text-sm font-semibold truncate ${active ? 'text-emerald-600 dark:text-emerald-300' : 'text-slate-900 dark:text-white'}`}>
                      {cleanSongTitle(track.title)}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {track.artistName} · {track.songCategory === 'cinema' ? 'Cinema Song' : 'Album Song'} · {track.plays}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleLike(track.id)}
                  aria-label={liked ? `Unlike ${cleanSongTitle(track.title)}` : `Like ${cleanSongTitle(track.title)}`}
                  className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full cursor-pointer transition-colors ${
                    liked ? 'text-emerald-500' : 'text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* New Releases Albums */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          New Releases & Albums
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {albums.map((album) => {
            const artist = artists.find((a) => a.id === album.artistId);
            return (
              <button
                key={album.id}
                type="button"
                onClick={() => onNavigate({ type: 'album', albumId: album.id })}
                className="text-left p-3 rounded-2xl bg-white dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] border border-slate-200/80 dark:border-white/[0.07] transition-all cursor-pointer group"
              >
                <AlbumCover
                  src={album.coverImage}
                  alt={cleanSongTitle(album.title)}
                  palette={album.palette}
                  roundedClass="rounded-xl"
                  className="mb-3"
                />
                <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                  {cleanSongTitle(album.title)}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {artist?.name || 'Artist'} · {album.year} · {getLanguageMeta(album.language).name}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
