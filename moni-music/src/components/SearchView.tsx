import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Globe, Heart, ListPlus, Play, Plus, Search, Trash2, X } from 'lucide-react';
import { MOODS, getLanguageMeta } from '../data/catalog';
import { detectTrackMood, formatTime, getVibeMoodLabel, searchCatalog } from '../utils/musicLogic';
import { fetchYouTubeSuggestions, type MappedMovieAlbum } from '../utils/youtubeClient';
import { cleanSongTitle } from '../utils/mediaHelpers';
import type { Album, AppView, Artist, LanguageId, Playlist, Track } from '../types/music';
import { AlbumCover, ArtistAvatar } from './Artwork';

const SEARCH_HISTORY_KEY = 'moni_search_history_v1';
const MAX_SEARCH_HISTORY = 12;

function loadSearchHistory(): string[] {
  try {
    const raw = window.localStorage.getItem(SEARCH_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, MAX_SEARCH_HISTORY) : [];
  } catch {
    return [];
  }
}

function saveSearchHistory(items: string[]) {
  try {
    window.localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(items.slice(0, MAX_SEARCH_HISTORY)));
  } catch {
    // ignore storage quota errors
  }
}

interface SearchViewProps {
  selectedLanguages: LanguageId[];
  artists: Artist[];
  albums: Album[];
  tracks: Track[];
  playlists: Playlist[];
  likedTrackIds: string[];
  youtubeConfigured: boolean;
  onSearchYouTube: (
    query: string,
    type: 'all' | 'cinema' | 'album',
    searchAllLanguages: boolean
  ) => Promise<{
    items: Track[];
    albums: MappedMovieAlbum[];
    error?: string;
    fromCache?: boolean;
  }>;
  onPlayYouTubeSearch: (query: string) => void;
  onRegisterDynamicAlbum: (mapped: MappedMovieAlbum) => void;
  onPlayTrack: (trackId: string, queueIds?: string[]) => void;
  onPlayDynamicTrack: (track: Track, queueTracks?: Track[]) => void;
  onPlayNext: (trackId: string) => void;
  onPlayNextDynamic: (track: Track) => void;
  onToggleLike: (trackId: string) => void;
  onNavigate: (view: AppView) => void;
}

type SearchTab = 'all' | 'songs' | 'artists' | 'albums' | 'playlists';

export function SearchView({
  selectedLanguages,
  artists,
  albums,
  tracks,
  playlists,
  likedTrackIds,
  youtubeConfigured,
  onSearchYouTube,
  onPlayYouTubeSearch,
  onRegisterDynamicAlbum,
  onPlayTrack,
  onPlayDynamicTrack,
  onPlayNext,
  onPlayNextDynamic,
  onToggleLike,
  onNavigate,
}: SearchViewProps) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<SearchTab>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'cinema' | 'album'>('all');
  const [searchAllLanguages, setSearchAllLanguages] = useState(true);
  const [searching, setSearching] = useState(false);
  const [searchNote, setSearchNote] = useState('');
  const [fromCacheNote, setFromCacheNote] = useState(false);
  const [ytResults, setYtResults] = useState<Track[]>([]);
  const [ytAlbums, setYtAlbums] = useState<MappedMovieAlbum[]>([]);
  const [activeQueryLabel, setActiveQueryLabel] = useState('');

  // Autocomplete dropdown BEFORE clicking Search
  const [showDropdown, setShowDropdown] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [quickSongs, setQuickSongs] = useState<Track[]>([]);
  const [searchHistory, setSearchHistory] = useState<string[]>(() => loadSearchHistory());
  const searchBoxWrapRef = useRef<HTMLDivElement>(null);

  const pushSearchHistory = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setSearchHistory((prev) => {
      const next = [clean, ...prev.filter((h) => h.toLowerCase() !== clean.toLowerCase())].slice(
        0,
        MAX_SEARCH_HISTORY
      );
      saveSearchHistory(next);
      return next;
    });
  };

  const removeSearchHistoryItem = (term: string) => {
    setSearchHistory((prev) => {
      const next = prev.filter((h) => h.toLowerCase() !== term.toLowerCase());
      saveSearchHistory(next);
      return next;
    });
  };

  const clearSearchHistory = () => {
    setSearchHistory([]);
    saveSearchHistory([]);
  };

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchBoxWrapRef.current && !searchBoxWrapRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestions([]);
      setQuickSongs([]);
      return;
    }

    const qLower = trimmed.toLowerCase();
    const localSuggestions = Array.from(
      new Set([`${qLower} song`, `${qLower} movie album`, qLower, `${qLower} official`])
    ).slice(0, 4);
    setSuggestions(localSuggestions);

    const langParam = searchAllLanguages ? 'all' : selectedLanguages[0] || 'tamil';
    const timer = window.setTimeout(() => {
      if (!youtubeConfigured) return;
      void fetchYouTubeSuggestions(trimmed, langParam)
        .then((res) => {
          if (res.suggestions.length > 0) setSuggestions(res.suggestions);
          setQuickSongs(res.quickSongs.slice(0, 6));
        })
        .catch(() => undefined);
    }, 260);
    return () => clearTimeout(timer);
  }, [query, selectedLanguages, youtubeConfigured, searchAllLanguages]);

  const categoryFilteredTracks = useMemo(() => {
    if (categoryFilter === 'all') return tracks;
    return tracks.filter((t) => t.songCategory === categoryFilter);
  }, [tracks, categoryFilter]);

  const results = useMemo(
    () =>
      searchCatalog(
        query,
        { tracks: categoryFilteredTracks, artists, albums, playlists },
        selectedLanguages,
        !searchAllLanguages
      ),
    [query, categoryFilteredTracks, artists, albums, playlists, selectedLanguages, searchAllLanguages]
  );

  const runSearch = async (overrideQuery?: string) => {
    const trimmed = (overrideQuery ?? query).trim();
    if (overrideQuery !== undefined) setQuery(overrideQuery);
    setShowDropdown(false);
    if (!trimmed) return;
    pushSearchHistory(trimmed);

    setSearching(true);
    setSearchNote('');
    setFromCacheNote(false);

    try {
      const ytRes = await onSearchYouTube(trimmed, categoryFilter, searchAllLanguages);

      if (ytRes.fromCache) setFromCacheNote(true);

      setYtResults(ytRes.items);
      setYtAlbums(ytRes.albums);
      setActiveQueryLabel(trimmed);

      const localMatches = searchCatalog(
        trimmed,
        { tracks: categoryFilteredTracks, artists, albums, playlists },
        selectedLanguages,
        !searchAllLanguages
      );
      const totalFound =
        ytRes.items.length +
        ytRes.albums.length +
        localMatches.tracks.length +
        localMatches.artists.length +
        localMatches.albums.length;

      if (ytRes.items.length === 0) {
        // Direct YouTube IFrame Search Player fallback — plays any song with ZERO API quota!
        onPlayYouTubeSearch(`${trimmed} official song`);
        setSearchNote(
          totalFound === 0
            ? `Playing "${trimmed}" directly via YouTube Search.`
            : ''
        );
      }
    } catch {
      onPlayYouTubeSearch(`${trimmed} official song`);
      setSearchNote(`Playing "${trimmed}" directly via YouTube Search.`);
    } finally {
      setSearching(false);
    }
  };

  const hasQuery = query.trim().length > 0;
  const languageLabel = selectedLanguages.map((l) => getLanguageMeta(l).name).join(', ');
  const topAlbum = ytAlbums[0];

  const dropdownPool = useMemo(() => {
    const combined: Track[] = [];
    const seen = new Set<string>();
    for (const s of [...quickSongs, ...results.tracks.slice(0, 5)]) {
      if (!seen.has(s.id)) {
        seen.add(s.id);
        combined.push(s);
      }
    }
    return combined.slice(0, 6);
  }, [quickSongs, results.tracks]);

  return (
    <div className="space-y-6 pb-8">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Search
          </h1>
        </div>

        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          {searchAllLanguages ? (
            <>Searching all songs, albums &amp; artists</>
          ) : (
            <>
              Filtered to <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{languageLabel}</span>
            </>
          )}
        </p>

        {/* Search Input with Live Autocomplete Dropdown */}
        <div ref={searchBoxWrapRef} className="relative max-w-2xl z-30">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch();
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                role="searchbox"
                aria-label="Search songs, movies, artists, albums, or lyrics"
                value={query}
                onFocus={() => setShowDropdown(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowDropdown(true);
                  if (searchNote) setSearchNote('');
                }}
                placeholder="Search any song, movie (KGF, Love Today), artist (Anirudh, A.R. Rahman)..."
                className="w-full h-12 pl-12 pr-10 rounded-2xl bg-white dark:bg-white/[0.06] border border-slate-300 dark:border-white/15 text-sm text-slate-900 dark:text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400 transition-colors"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setYtResults([]);
                    setYtAlbums([]);
                    setActiveQueryLabel('');
                    setSearchNote('');
                    setFromCacheNote(false);
                    setShowDropdown(false);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={!query.trim() || searching}
              className="h-12 px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-[#090B10] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              {searching ? 'Searching…' : 'Search Music'}
            </button>
            {hasQuery && (
              <button
                type="button"
                onClick={() => {
                  setShowDropdown(false);
                  onPlayYouTubeSearch(`${query.trim()} official song`);
                }}
                className="h-12 px-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-slate-900 dark:text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                Instant Play
              </button>
            )}
          </form>

          {/* Instant Dropdown — Clicking ANY song registers & plays IMMEDIATELY */}
          {showDropdown && hasQuery && (suggestions.length > 0 || dropdownPool.length > 0) && (
            <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-white dark:bg-[#141822] border border-slate-200 dark:border-white/12 shadow-2xl overflow-hidden divide-y divide-slate-200/70 dark:divide-white/[0.07]">
              <div className="py-1.5">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void runSearch(s)}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-slate-100 dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
                  >
                    <Search className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="truncate">
                      <strong className="font-semibold text-slate-900 dark:text-white">
                        {query.trim().toLowerCase()}
                      </strong>
                      <span className="text-slate-500 dark:text-slate-400">
                        {s.toLowerCase().startsWith(query.trim().toLowerCase())
                          ? s.slice(query.trim().length)
                          : ''}
                      </span>
                    </span>
                  </button>
                ))}
              </div>

              {dropdownPool.length > 0 && (
                <div className="py-1.5">
                  {dropdownPool.map((song) => (
                    <div
                      key={`qs-${song.id}`}
                      className="flex items-center gap-3 px-4 py-2 hover:bg-slate-100 dark:hover:bg-white/[0.07]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setShowDropdown(false);
                          pushSearchHistory(cleanSongTitle(song.title));
                          onPlayDynamicTrack(song, dropdownPool);
                        }}
                        className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <AlbumCover
                          src={song.coverImage}
                          videoId={song.youtubeVideoId}
                          alt={cleanSongTitle(song.title)}
                          palette={song.palette}
                          sizeClass="h-10"
                          roundedClass="rounded-lg"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {cleanSongTitle(song.title)}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {song.artistName} · {getVibeMoodLabel(detectTrackMood(song.title, song.genre))}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onPlayNextDynamic(song);
                          setShowDropdown(false);
                        }}
                        aria-label={`Add ${cleanSongTitle(song.title)} to Play Next`}
                        className="w-8 h-8 rounded-full border border-slate-300 dark:border-white/20 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-emerald-400 hover:text-emerald-400 cursor-pointer shrink-0"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Dropdown History when focused with empty input */}
          {showDropdown && !hasQuery && searchHistory.length > 0 && (
            <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-white dark:bg-[#141822] border border-slate-200 dark:border-white/12 shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2 border-b border-slate-200/70 dark:border-white/[0.07]">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Recent Searches
                </span>
                <button
                  type="button"
                  onClick={clearSearchHistory}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear all</span>
                </button>
              </div>
              <div className="py-1">
                {searchHistory.slice(0, 6).map((term) => (
                  <div
                    key={`hist-dd-${term}`}
                    className="flex items-center justify-between px-4 py-2 hover:bg-slate-100 dark:hover:bg-white/[0.07]"
                  >
                    <button
                      type="button"
                      onClick={() => void runSearch(term)}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left text-sm text-slate-800 dark:text-slate-100 cursor-pointer"
                    >
                      <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="truncate">{term}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSearchHistoryItem(term)}
                      aria-label={`Remove ${term} from search history`}
                      className="w-7 h-7 flex items-center justify-center rounded-full text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Language Scope & Cinema/Album Filter */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSearchAllLanguages((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
              searchAllLanguages
                ? 'bg-emerald-500 text-[#090B10]'
                : 'bg-slate-200/70 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300'
            }`}
          >
            <Globe className="w-3 h-3" />
            <span>{searchAllLanguages ? 'All Languages' : languageLabel}</span>
          </button>

          {([
            { id: 'all', label: 'All Types' },
            { id: 'cinema', label: 'Cinema Songs' },
            { id: 'album', label: 'Album Songs' },
          ] as { id: 'all' | 'cinema' | 'album'; label: string }[]).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                categoryFilter === cat.id
                  ? 'bg-violet-500 text-white'
                  : 'bg-slate-200/70 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-white/[0.12]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {fromCacheNote && (
          <p className="text-xs text-emerald-600 dark:text-emerald-400">
            Served instantly from your saved search cache (0 API quota used).
          </p>
        )}
        {searchNote && (
          <p className="text-xs text-amber-600 dark:text-amber-300">{searchNote}</p>
        )}

        {/* Live Result Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
          {([
            { id: 'all', label: 'All' },
            { id: 'songs', label: `Songs (${results.tracks.length + ytResults.length})` },
            { id: 'artists', label: `Artists (${results.artists.length})` },
            { id: 'albums', label: `Albums (${results.albums.length + ytAlbums.length})` },
            { id: 'playlists', label: `Playlists (${results.playlists.length + ytAlbums.length})` },
          ] as { id: SearchTab; label: string }[]).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                tab === item.id
                  ? 'bg-emerald-500 text-[#090B10]'
                  : 'bg-slate-200/70 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-white/[0.12]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Recent Search History Chips */}
      {!hasQuery && ytResults.length === 0 && searchHistory.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-emerald-500" />
              <span>Recent Searches</span>
            </h2>
            <button
              type="button"
              onClick={clearSearchHistory}
              className="text-xs font-medium text-slate-500 hover:text-rose-400 cursor-pointer"
            >
              Clear all
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {searchHistory.map((term) => (
              <div
                key={`hist-chip-${term}`}
                className="inline-flex items-center gap-1 pl-3 pr-1.5 py-1 rounded-full bg-white dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 text-xs text-slate-800 dark:text-slate-200"
              >
                <button
                  type="button"
                  onClick={() => void runSearch(term)}
                  className="hover:text-emerald-400 cursor-pointer truncate max-w-[180px]"
                >
                  {term}
                </button>
                <button
                  type="button"
                  onClick={() => removeSearchHistoryItem(term)}
                  aria-label={`Remove ${term} from search history`}
                  className="w-5 h-5 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-400 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Category Mood Tiles when no query */}
      {!hasQuery && tab === 'all' && ytResults.length === 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Browse by Mood
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {MOODS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setQuery(m.label);
                  void runSearch(m.label);
                }}
                className="relative h-24 rounded-2xl overflow-hidden text-left p-3.5 flex flex-col justify-end border border-white/10 group cursor-pointer"
                style={{ background: `linear-gradient(135deg, ${m.palette[0]}, ${m.palette[1]})` }}
              >
                <span className="font-display font-bold text-white text-base">{m.label}</span>
                <span className="text-[11px] text-white/80">{m.tagline}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* TOP MOVIE ALBUM CARD FIRST */}
      {topAlbum && (tab === 'all' || tab === 'albums') && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Movie Album · Playlist First
          </h2>
          <div className="rounded-3xl p-5 bg-gradient-to-r from-emerald-950/80 via-[#151926] to-violet-950/70 border border-emerald-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => {
                onRegisterDynamicAlbum(topAlbum);
                onNavigate({ type: 'album', albumId: topAlbum.album.id });
              }}
              className="flex items-center gap-4 text-left flex-1 min-w-0 cursor-pointer group"
            >
              <AlbumCover
                src={topAlbum.album.coverImage}
                videoId={topAlbum.tracks[0]?.youtubeVideoId}
                alt={cleanSongTitle(topAlbum.album.title)}
                palette={topAlbum.album.palette}
                sizeClass="h-20"
                roundedClass="rounded-2xl shadow-xl"
              />
              <div className="min-w-0">
                <span className="inline-block px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-semibold uppercase tracking-wider text-emerald-300 mb-1">
                  {topAlbum.typeLabel} · {topAlbum.tracks.length} Separate Songs
                </span>
                <div className="font-display text-2xl font-bold text-white truncate group-hover:text-emerald-300 transition-colors">
                  {cleanSongTitle(topAlbum.album.title)}
                </div>
                <div className="text-xs text-slate-300 truncate mt-0.5">
                  Album · {topAlbum.tracks[0]?.artistName || 'Soundtrack'} · {topAlbum.album.year}
                </div>
              </div>
            </button>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onRegisterDynamicAlbum(topAlbum);
                  onNavigate({ type: 'album', albumId: topAlbum.album.id });
                }}
                className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
              >
                Open Album ({topAlbum.tracks.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  onRegisterDynamicAlbum(topAlbum);
                  if (topAlbum.tracks[0]) {
                    onPlayDynamicTrack(topAlbum.tracks[0], topAlbum.tracks);
                  }
                }}
                aria-label={`Play ${topAlbum.album.title} album`}
                className="w-12 h-12 rounded-full bg-emerald-500 hover:bg-emerald-400 text-[#090B10] flex items-center justify-center shadow-lg cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current ml-0.5" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Individual Separate Movie / Album Songs (YouTube) */}
      {ytResults.length > 0 && (tab === 'all' || tab === 'songs') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              YouTube Songs {activeQueryLabel ? `· "${activeQueryLabel}"` : ''}
            </h2>
            <button
              type="button"
              onClick={() => {
                setYtResults([]);
                setYtAlbums([]);
                setActiveQueryLabel('');
              }}
              className="text-xs text-slate-500 hover:text-emerald-400 cursor-pointer"
            >
              Clear
            </button>
          </div>
          <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06] rounded-2xl bg-white dark:bg-white/[0.03] border border-emerald-400/25">
            {ytResults.map((track) => {
              const liked = likedTrackIds.includes(track.id);
              const vibeLabel = getVibeMoodLabel(
                detectTrackMood(track.title, `${track.albumTitle} ${track.genre}`)
              );
              return (
                <div
                  key={`yt-res-${track.id}`}
                  className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-100/80 dark:hover:bg-white/[0.05] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onPlayDynamicTrack(track, ytResults)}
                    className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer group"
                  >
                    <div className="relative shrink-0">
                      <AlbumCover
                        src={track.coverImage}
                        videoId={track.youtubeVideoId}
                        alt={cleanSongTitle(track.title)}
                        palette={track.palette}
                        sizeClass="h-11"
                        roundedClass="rounded-lg"
                      />
                      <span className="absolute inset-0 rounded-lg bg-black/45 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <Play className="w-4 h-4 text-white fill-current" />
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {cleanSongTitle(track.title)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {track.artistName} · {vibeLabel} · YouTube HD
                      </div>
                    </div>
                  </button>
                  <span className="hidden sm:inline text-xs tabular-nums text-slate-500">
                    {formatTime(track.duration)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onPlayNextDynamic(track)}
                    title="Play Next"
                    aria-label={`Play ${cleanSongTitle(track.title)} next`}
                    className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full text-slate-400 hover:text-emerald-400 cursor-pointer"
                  >
                    <ListPlus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleLike(track.id)}
                    aria-label={liked ? `Unlike ${cleanSongTitle(track.title)}` : `Like ${cleanSongTitle(track.title)}`}
                    className={`min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full cursor-pointer ${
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
      )}

      {/* Lyric Matches Highlight */}
      {hasQuery && results.lyricMatches.length > 0 && (tab === 'all' || tab === 'songs') && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Matched by Lyrics
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {results.lyricMatches.slice(0, 6).map(({ track, line }) => (
              <button
                key={`lyr-${track.id}`}
                type="button"
                onClick={() => onPlayTrack(track.id, results.lyricMatches.map((m) => m.track.id))}
                className="flex items-center gap-3 p-3 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/15 border border-emerald-400/25 text-left transition-colors cursor-pointer"
              >
                <AlbumCover
                  src={track.coverImage}
                  videoId={track.youtubeVideoId}
                  alt={cleanSongTitle(track.title)}
                  palette={track.palette}
                  sizeClass="h-12"
                  roundedClass="rounded-lg"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs italic text-emerald-700 dark:text-emerald-300 truncate">
                    &ldquo;{line}&rdquo;
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                    {cleanSongTitle(track.title)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {track.artistName} · {getLanguageMeta(track.language).name}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Saved / Cached Library Songs */}
      {(tab === 'all' || tab === 'songs') && results.tracks.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Saved &amp; Library Songs
          </h2>
          <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06] rounded-2xl bg-white dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06]">
            {results.tracks.map((track) => {
              const liked = likedTrackIds.includes(track.id);
              return (
                <div
                  key={track.id}
                  className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-slate-100/80 dark:hover:bg-white/[0.05] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onPlayTrack(track.id, results.tracks.map((t) => t.id))}
                    className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer group"
                  >
                    <AlbumCover
                      src={track.coverImage}
                      videoId={track.youtubeVideoId}
                      alt={cleanSongTitle(track.title)}
                      palette={track.palette}
                      sizeClass="h-11"
                      roundedClass="rounded-lg"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {cleanSongTitle(track.title)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {track.artistName} · {track.albumTitle} · {getLanguageMeta(track.language).name}
                      </div>
                    </div>
                  </button>
                  <span className="hidden sm:inline text-xs tabular-nums text-slate-500">
                    {formatTime(track.duration)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onPlayNext(track.id)}
                    aria-label={`Play ${cleanSongTitle(track.title)} next`}
                    className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full text-slate-400 hover:text-emerald-400 cursor-pointer"
                  >
                    <ListPlus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleLike(track.id)}
                    aria-label={liked ? `Unlike ${cleanSongTitle(track.title)}` : `Like ${cleanSongTitle(track.title)}`}
                    className={`min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full cursor-pointer ${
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
      )}

      {/* Artists */}
      {(tab === 'all' || tab === 'artists') && results.artists.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Artists
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {results.artists.map((artist) => (
              <button
                key={artist.id}
                type="button"
                onClick={() => onNavigate({ type: 'artist', artistId: artist.id })}
                className="flex flex-col items-center text-center gap-2 p-3 rounded-2xl bg-white dark:bg-white/[0.03] hover:bg-slate-100 dark:hover:bg-white/[0.07] border border-slate-200/70 dark:border-white/[0.06] cursor-pointer"
              >
                <ArtistAvatar artist={artist} size="md" />
                <div className="w-full min-w-0">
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
      )}

      {/* Albums */}
      {(tab === 'all' || tab === 'albums') && results.albums.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Albums
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {results.albums.map((album) => {
              const artist = artists.find((a) => a.id === album.artistId);
              return (
                <button
                  key={album.id}
                  type="button"
                  onClick={() => onNavigate({ type: 'album', albumId: album.id })}
                  className="text-left p-3 rounded-2xl bg-white dark:bg-white/[0.03] hover:bg-slate-100 dark:hover:bg-white/[0.07] border border-slate-200/70 dark:border-white/[0.06] cursor-pointer"
                >
                  <AlbumCover
                    src={album.coverImage}
                    alt={cleanSongTitle(album.title)}
                    palette={album.palette}
                    roundedClass="rounded-xl"
                    className="mb-2.5"
                  />
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {cleanSongTitle(album.title)}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {artist?.name || getLanguageMeta(album.language).name} · {album.year}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Playlists */}
      {(tab === 'all' || tab === 'playlists') && (results.playlists.length > 0 || ytAlbums.length > 0) && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Playlists
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {ytAlbums.map((mapped) => (
              <button
                key={`pl-yt-${mapped.album.id}`}
                type="button"
                onClick={() => {
                  onRegisterDynamicAlbum(mapped);
                  onNavigate({ type: 'album', albumId: mapped.album.id });
                }}
                className="text-left p-3 rounded-2xl bg-white dark:bg-white/[0.03] hover:bg-slate-100 dark:hover:bg-white/[0.07] border border-slate-200/70 dark:border-white/[0.06] cursor-pointer"
              >
                <AlbumCover
                  src={mapped.album.coverImage}
                  videoId={mapped.tracks[0]?.youtubeVideoId}
                  alt={cleanSongTitle(mapped.album.title)}
                  palette={mapped.album.palette}
                  roundedClass="rounded-xl"
                  className="mb-2.5"
                />
                <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {cleanSongTitle(mapped.album.title)}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Playlist · {mapped.tracks.length} songs
                </div>
              </button>
            ))}
            {results.playlists.map((pl) => (
              <button
                key={`pl-lib-${pl.id}`}
                type="button"
                onClick={() => onNavigate({ type: 'playlist', playlistId: pl.id })}
                className="text-left p-3 rounded-2xl bg-white dark:bg-white/[0.03] hover:bg-slate-100 dark:hover:bg-white/[0.07] border border-slate-200/70 dark:border-white/[0.06] cursor-pointer"
              >
                <AlbumCover
                  src={pl.coverImage}
                  alt={pl.name}
                  palette={pl.palette || ['#065f46', '#4c1d95']}
                  roundedClass="rounded-xl"
                  className="mb-2.5"
                />
                <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {pl.name}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {pl.trackIds.length} songs
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
