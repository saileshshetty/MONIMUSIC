import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Download,
  Heart,
  ListPlus,
  Loader2,
  Play,
  Plus,
  Radio,
  Shuffle,
  Trash2,
  Users,
} from 'lucide-react';
import { getLanguageMeta } from '../data/catalog';
import { formatTime, formatTotalDuration } from '../utils/musicLogic';
import type { Album, AppView, Artist, Playlist, Track } from '../types/music';
import { AlbumCover, ArtistAvatar } from './Artwork';
import { cleanSongTitle } from '../utils/mediaHelpers';

interface CollectionDetailViewProps {
  mode: 'artist' | 'album' | 'playlist';
  artist?: Artist;
  album?: Album;
  playlist?: Playlist;
  tracks: Track[];
  artistAlbums?: Album[];
  loadingMessage?: string;
  likedTrackIds: string[];
  downloadedTrackIds: string[];
  followedArtistIds: string[];
  currentTrackId: string | null;
  onBack: () => void;
  onNavigate: (view: AppView) => void;
  onPlayTrack: (trackId: string, queueIds?: string[]) => void;
  onShufflePlay: (queueIds: string[]) => void;
  onToggleLike: (trackId: string) => void;
  onToggleFollow: (artistId: string) => void;
  onDownloadCollection: (trackIds: string[]) => void;
  onPlayNext: (trackId: string) => void;
  onAddToQueue: (trackId: string) => void;
  onOpenAddToPlaylist: (trackId: string) => void;
  onMovePlaylistTrack?: (from: number, to: number) => void;
  onRemovePlaylistTrack?: (trackId: string) => void;
  onToggleCollab?: () => void;
}

function SwipeableTrackRow({
  children,
  onSwipePlayNext,
  active,
}: {
  children: React.ReactNode;
  onSwipePlayNext: () => void;
  active: boolean;
}) {
  const startXRef = useRef<number | null>(null);
  const [dx, setDx] = useState(0);

  return (
    <div className="relative overflow-hidden">
      {dx > 12 && (
        <div className="absolute inset-y-0 left-0 px-4 flex items-center gap-1.5 bg-emerald-500 text-[#090B10] text-xs font-bold">
          <ListPlus className="w-4 h-4" />
          <span>Play Next</span>
        </div>
      )}
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          startXRef.current = e.clientX;
        }}
        onPointerMove={(e) => {
          if (startXRef.current === null) return;
          const delta = Math.max(0, Math.min(110, e.clientX - startXRef.current));
          if (delta > 6) setDx(delta);
        }}
        onPointerUp={() => {
          if (dx > 72) onSwipePlayNext();
          startXRef.current = null;
          setDx(0);
        }}
        onPointerCancel={() => {
          startXRef.current = null;
          setDx(0);
        }}
        style={{
          transform: dx ? `translateX(${dx}px)` : undefined,
          transition: dx ? 'none' : 'transform 180ms ease-out',
        }}
        className={`relative flex items-center gap-3 px-4 py-2.5 transition-colors ${
          active
            ? 'bg-emerald-500/10'
            : 'bg-white dark:bg-[#0D1017] hover:bg-slate-100/80 dark:hover:bg-white/[0.05]'
        }`}
      >
        {children}
      </div>
    </div>
  );
}

export function CollectionDetailView({
  mode,
  artist,
  album,
  playlist,
  tracks,
  artistAlbums = [],
  loadingMessage,
  likedTrackIds,
  downloadedTrackIds,
  followedArtistIds,
  currentTrackId,
  onBack,
  onNavigate,
  onPlayTrack,
  onShufflePlay,
  onToggleLike,
  onToggleFollow,
  onDownloadCollection,
  onPlayNext,
  onAddToQueue,
  onOpenAddToPlaylist,
  onMovePlaylistTrack,
  onRemovePlaylistTrack,
  onToggleCollab,
}: CollectionDetailViewProps) {
  const totalSec = tracks.reduce((acc, t) => acc + t.duration, 0);
  const allIds = tracks.map((t) => t.id);
  const isAllDownloaded =
    allIds.length > 0 && allIds.every((id) => downloadedTrackIds.includes(id));

  const title =
    mode === 'artist'
      ? artist?.name
      : mode === 'album'
        ? album?.title
        : playlist?.name;

  const subtitle =
    mode === 'artist' && artist
      ? `${artist.industry} · ${artist.monthlyListeners} monthly listeners`
      : mode === 'album' && album
        ? `${album.type} · ${album.year} · ${getLanguageMeta(album.language).name}`
        : playlist?.description || '';

  const palette: [string, string] =
    mode === 'artist' && artist
      ? [artist.palette[0], artist.palette[2]]
      : mode === 'album' && album
        ? album.palette
        : playlist?.palette || ['#065f46', '#4c1d95'];

  const isFollowed = artist ? followedArtistIds.includes(artist.id) : false;
  const canReorder = mode === 'playlist' && playlist && !playlist.isSystem && onMovePlaylistTrack;

  return (
    <div className="space-y-6 pb-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back</span>
      </button>

      {/* Header Banner */}
      <div
        className="rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end gap-6 text-white relative overflow-hidden"
        style={{
          background: `linear-gradient(135deg, ${palette[0]} 0%, ${palette[1]} 100%)`,
        }}
      >
        {mode === 'artist' && artist ? (
          <ArtistAvatar artist={artist} size="xl" />
        ) : (
          <AlbumCover
            src={mode === 'album' ? album?.coverImage : playlist?.coverImage || tracks[0]?.coverImage}
            videoId={mode === 'album' ? tracks[0]?.youtubeVideoId : tracks[0]?.youtubeVideoId}
            alt={cleanSongTitle(title || 'Cover artwork')}
            palette={palette}
            sizeClass="h-36 sm:h-44"
            roundedClass="rounded-2xl shadow-2xl"
          />
        )}

        <div className="space-y-2 min-w-0 flex-1">
          <div className="text-xs font-medium text-white/80">
            {mode === 'artist'
              ? artist?.role || 'Artist'
              : mode === 'album'
                ? album?.genre || 'Album'
                : playlist?.isCollaborative
                  ? 'Collaborative Playlist'
                  : 'Playlist'}
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-balance">
            {cleanSongTitle(title || '')}
          </h1>
          <p className="text-sm text-white/85 max-w-2xl">{subtitle}</p>
          <p className="text-xs text-white/70 tabular-nums">
            {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'} · {formatTotalDuration(totalSec)} · HD Streaming
          </p>
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={allIds.length === 0}
          onClick={() => allIds.length && onPlayTrack(allIds[0], allIds)}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-[#090B10] text-sm font-semibold cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Play All</span>
        </button>

        <button
          type="button"
          disabled={allIds.length === 0}
          onClick={() => allIds.length && onShufflePlay(allIds)}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-slate-200 dark:bg-white/[0.08] hover:bg-slate-300 dark:hover:bg-white/[0.14] text-slate-900 dark:text-white text-sm font-semibold cursor-pointer"
        >
          <Shuffle className="w-4 h-4" />
          <span>Shuffle</span>
        </button>

        <button
          type="button"
          disabled={allIds.length === 0}
          onClick={() => onDownloadCollection(allIds)}
          className={`inline-flex items-center gap-2 px-4 py-3 rounded-full border text-sm font-medium cursor-pointer transition-colors ${
            isAllDownloaded
              ? 'bg-emerald-500/15 border-emerald-400 text-emerald-700 dark:text-emerald-300'
              : 'border-slate-300 dark:border-white/15 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
          }`}
        >
          {isAllDownloaded ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
          <span>{isAllDownloaded ? 'Downloaded Offline' : 'Download'}</span>
        </button>

        {mode === 'artist' && artist && (
          <>
            <button
              type="button"
              onClick={() => onToggleFollow(artist.id)}
              className={`inline-flex items-center gap-2 px-5 py-3 rounded-full border text-sm font-semibold cursor-pointer transition-colors ${
                isFollowed
                  ? 'bg-violet-500/20 border-violet-400 text-violet-700 dark:text-violet-200'
                  : 'border-slate-300 dark:border-white/15 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06]'
              }`}
            >
              <span>{isFollowed ? 'Following' : 'Follow'}</span>
            </button>
            <button
              type="button"
              onClick={() => onShufflePlay(allIds)}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-full border border-slate-300 dark:border-white/15 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] text-sm font-medium cursor-pointer"
            >
              <Radio className="w-4 h-4" />
              <span>Artist Radio</span>
            </button>
          </>
        )}

        {mode === 'playlist' && playlist && !playlist.isSystem && onToggleCollab && (
          <button
            type="button"
            onClick={onToggleCollab}
            className={`inline-flex items-center gap-2 px-4 py-3 rounded-full border text-sm font-medium cursor-pointer transition-colors ${
              playlist.isCollaborative
                ? 'bg-violet-500/20 border-violet-400 text-violet-700 dark:text-violet-200'
                : 'border-slate-300 dark:border-white/15 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>{playlist.isCollaborative ? 'Collab Active' : 'Collaborate'}</span>
          </button>
        )}
      </div>

      {/* Loading Banner for live YouTube artist discography */}
      {loadingMessage && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 text-xs font-medium text-emerald-700 dark:text-emerald-200">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>{loadingMessage}</span>
        </div>
      )}

      {/* Tracklist Table */}
      <div className="rounded-2xl bg-white dark:bg-[#0D1017] border border-slate-200/70 dark:border-white/[0.07] overflow-hidden">
        {tracks.length > 0 && (
          <div className="hidden md:flex items-center gap-3 px-4 py-2 text-[11px] font-medium uppercase tracking-wider text-slate-500 border-b border-slate-200/70 dark:border-white/[0.06]">
            <span className="w-6 text-center shrink-0">#</span>
            <span className="flex-1 min-w-0">Title</span>
            <span className="w-24 text-right shrink-0">Plays</span>
            <span className="w-14 text-right mr-1 shrink-0">Time</span>
            <span className="w-40 text-right pr-2 shrink-0">Actions</span>
          </div>
        )}
        {tracks.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {loadingMessage
              ? 'Fetching songs from YouTube…'
              : 'No songs in this collection yet. Use the “+” button on any track to add songs here.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
            {tracks.map((track, idx) => {
              const active = currentTrackId === track.id;
              const liked = likedTrackIds.includes(track.id);
              return (
                <SwipeableTrackRow
                  key={`${track.id}-${idx}`}
                  active={active}
                  onSwipePlayNext={() => onPlayNext(track.id)}
                >
                  <span className="w-6 text-center text-xs tabular-nums text-slate-500 shrink-0">
                    {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => onPlayTrack(track.id, allIds)}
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
                    <div className="min-w-0 flex-1">
                      <div className={`text-sm font-semibold truncate ${active ? 'text-emerald-600 dark:text-emerald-300' : 'text-slate-900 dark:text-white'}`}>
                        {cleanSongTitle(track.title)}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {track.artistName} · {cleanSongTitle(track.albumTitle)}
                      </div>
                    </div>
                  </button>

                  <span className="hidden md:inline w-24 text-right text-xs tabular-nums text-slate-400 truncate shrink-0">
                    {track.plays && track.plays !== 'YouTube Official' ? track.plays : '—'}
                  </span>

                  <span className="hidden md:inline w-14 text-right text-xs tabular-nums text-slate-500 mr-1 shrink-0">
                    {formatTime(track.duration)}
                  </span>

                  <div className="flex items-center gap-1 shrink-0">
                    {canReorder && (
                      <>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onMovePlaylistTrack(idx, idx - 1)}
                          aria-label={`Move ${track.title} up`}
                          className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === tracks.length - 1}
                          onClick={() => onMovePlaylistTrack(idx, idx + 1)}
                          aria-label={`Move ${track.title} down`}
                          className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => onPlayNext(track.id)}
                      title="Play Next"
                      aria-label={`Play ${track.title} next`}
                      className="hidden sm:flex w-8 h-8 rounded-full items-center justify-center text-slate-400 hover:text-emerald-400 cursor-pointer"
                    >
                      <ListPlus className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAddToPlaylist(track.id)}
                      title="Add to Playlist"
                      aria-label={`Add ${track.title} to playlist`}
                      className="hidden sm:flex w-8 h-8 rounded-full items-center justify-center text-slate-400 hover:text-violet-400 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onAddToQueue(track.id)}
                      className="hidden lg:inline-flex px-2 py-1 text-[11px] font-medium text-slate-400 hover:text-white cursor-pointer"
                    >
                      Queue
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleLike(track.id)}
                      aria-label={liked ? `Unlike ${track.title}` : `Like ${track.title}`}
                      className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                        liked ? 'text-emerald-500' : 'text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
                    </button>
                    {mode === 'playlist' && playlist && !playlist.isSystem && onRemovePlaylistTrack && (
                      <button
                        type="button"
                        onClick={() => onRemovePlaylistTrack(track.id)}
                        aria-label={`Remove ${track.title} from playlist`}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </SwipeableTrackRow>
              );
            })}
          </div>
        )}
      </div>

      {/* Artist Bio & Discography */}
      {mode === 'artist' && artist && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.07] max-w-3xl">
            <h2 className="font-display font-bold text-slate-900 dark:text-white mb-2">
              About {artist.name}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {artist.bio}
            </p>
          </div>

          {artistAlbums.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Discography
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {artistAlbums.map((al) => (
                  <button
                    key={al.id}
                    type="button"
                    onClick={() => onNavigate({ type: 'album', albumId: al.id })}
                    className="text-left p-3 rounded-2xl bg-white dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] border border-slate-200/70 dark:border-white/[0.07] cursor-pointer"
                  >
                    <AlbumCover
                      src={al.coverImage}
                      alt={cleanSongTitle(al.title)}
                      palette={al.palette}
                      roundedClass="rounded-xl"
                      className="mb-2.5"
                    />
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {cleanSongTitle(al.title)}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {al.type} · {al.year}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
