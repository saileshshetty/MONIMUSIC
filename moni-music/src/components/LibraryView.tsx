import { useRef } from 'react';
import {
  Cloud,
  Download,
  FolderPlus,
  Heart,
  Play,
  Plus,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { getLanguageMeta } from '../data/catalog';
import { formatTime } from '../utils/musicLogic';
import type {
  AppView,
  Artist,
  ListeningEvent,
  Playlist,
  PlaylistFolder,
  Track,
  UserProfile,
} from '../types/music';
import { AlbumCover, ArtistAvatar } from './Artwork';
import { cleanSongTitle } from '../utils/mediaHelpers';

type LibraryTab = 'playlists' | 'liked' | 'downloads' | 'local' | 'artists' | 'folders' | 'history';

interface LibraryViewProps {
  activeTab: LibraryTab;
  profile: UserProfile;
  playlists: Playlist[];
  folders: PlaylistFolder[];
  likedTrackIds: string[];
  downloadedTrackIds: string[];
  localTracks: Track[];
  allTracks: Track[];
  artists: Artist[];
  followedArtistIds: string[];
  history: ListeningEvent[];
  onChangeTab: (tab: LibraryTab) => void;
  onNavigate: (view: AppView) => void;
  onPlayTrack: (trackId: string, queueIds?: string[]) => void;
  onToggleLike: (trackId: string) => void;
  onToggleDownload: (trackId: string) => void;
  onUploadLocalFiles: (files: FileList) => void;
  onCreatePlaylist: () => void;
  onCreateFolder: () => void;
  onDeletePlaylist: (playlistId: string) => void;
  onOpenBlend: () => void;
}

export function LibraryView({
  activeTab,
  profile,
  playlists,
  folders,
  likedTrackIds,
  downloadedTrackIds,
  localTracks,
  allTracks,
  artists,
  followedArtistIds,
  history,
  onChangeTab,
  onNavigate,
  onPlayTrack,
  onToggleLike,
  onToggleDownload,
  onUploadLocalFiles,
  onCreatePlaylist,
  onCreateFolder,
  onDeletePlaylist,
  onOpenBlend,
}: LibraryViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const trackMap = new Map(allTracks.map((t) => [t.id, t]));

  const likedTracks = likedTrackIds.map((id) => trackMap.get(id)).filter((t): t is Track => Boolean(t));
  const downloadedTracks = downloadedTrackIds
    .map((id) => trackMap.get(id))
    .filter((t): t is Track => Boolean(t));
  const followedArtists = artists.filter((a) => followedArtistIds.includes(a.id));
  const historyTracks = history
    .map((h) => trackMap.get(h.trackId))
    .filter((t): t is Track => Boolean(t));

  const tabs: { id: LibraryTab; label: string }[] = [
    { id: 'playlists', label: 'Playlists' },
    { id: 'liked', label: `Liked (${likedTracks.length})` },
    { id: 'downloads', label: `Offline (${downloadedTracks.length})` },
    { id: 'local', label: `Local Files (${localTracks.length})` },
    { id: 'artists', label: `Artists (${followedArtists.length})` },
    { id: 'folders', label: 'Folders' },
    { id: 'history', label: 'History' },
  ];

  const renderTrackList = (list: Track[], emptyMsg: string, showRemoveDownload = false) => {
    if (list.length === 0) {
      return (
        <div className="p-10 rounded-2xl bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 text-center text-sm text-slate-500 dark:text-slate-400">
          {emptyMsg}
        </div>
      );
    }
    return (
      <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06] rounded-2xl bg-white dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06]">
        {list.map((track, idx) => {
          const liked = likedTrackIds.includes(track.id);
          return (
            <div
              key={`${track.id}-${idx}`}
              className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-100/80 dark:hover:bg-white/[0.05] transition-colors"
            >
              <button
                type="button"
                onClick={() => onPlayTrack(track.id, list.map((t) => t.id))}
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
                    {track.artistName} · {track.isLocal ? 'Local File' : getLanguageMeta(track.language).name}
                  </div>
                </div>
              </button>
              <span className="hidden sm:inline text-xs tabular-nums text-slate-500">
                {formatTime(track.duration)}
              </span>
              {showRemoveDownload && (
                <button
                  type="button"
                  onClick={() => onToggleDownload(track.id)}
                  aria-label={`Remove ${track.title} from offline downloads`}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full text-emerald-500 hover:bg-emerald-500/10 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onToggleLike(track.id)}
                aria-label={liked ? `Unlike ${track.title}` : `Like ${track.title}`}
                className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full cursor-pointer ${
                  liked ? 'text-emerald-500' : 'text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
              </button>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Your Library
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
            <Cloud className="w-3.5 h-3.5 text-emerald-500" />
            <span>
              {profile.cloudSyncEnabled
                ? 'Synced across your devices via local backup'
                : 'Local storage mode'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenBlend}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/30 text-xs font-semibold text-violet-700 dark:text-violet-300 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Create Blend</span>
          </button>
          <button
            type="button"
            onClick={onCreateFolder}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-200/80 dark:bg-white/[0.07] hover:bg-slate-300 dark:hover:bg-white/[0.12] text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>New Folder</span>
          </button>
          <button
            type="button"
            onClick={onCreatePlaylist}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#090B10] text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Playlist</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onChangeTab(t.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === t.id
                ? 'bg-emerald-500 text-[#090B10]'
                : 'bg-slate-200/70 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-white/[0.12]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'playlists' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {playlists.map((pl) => {
            const folder = folders.find((f) => f.id === pl.folderId);
            return (
              <div
                key={pl.id}
                className="flex items-center gap-3.5 p-3 rounded-2xl bg-white dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] border border-slate-200/70 dark:border-white/[0.07] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onNavigate({ type: 'playlist', playlistId: pl.id })}
                  className="flex items-center gap-3.5 flex-1 min-w-0 text-left cursor-pointer"
                >
                  <AlbumCover
                    src={pl.coverImage}
                    alt={pl.name}
                    palette={pl.palette || ['#065f46', '#4c1d95']}
                    sizeClass="h-14"
                    roundedClass="rounded-xl"
                  />
                  <div className="min-w-0">
                    <div className="font-display font-semibold text-sm text-slate-900 dark:text-white truncate">
                      {pl.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {pl.trackIds.length} songs
                      {folder ? ` · ${folder.name}` : ''}
                      {pl.isCollaborative ? ' · Shared' : ''}
                    </div>
                  </div>
                </button>
                {!pl.isSystem && (
                  <button
                    type="button"
                    onClick={() => onDeletePlaylist(pl.id)}
                    aria-label={`Delete playlist ${pl.name}`}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {activeTab === 'liked' &&
        renderTrackList(
          likedTracks,
          'You have not liked any songs yet. Tap the heart icon on any track to save it here.'
        )}

      {activeTab === 'downloads' &&
        renderTrackList(
          downloadedTracks,
          'No offline downloads saved yet. Open any playlist or album and tap Download to keep tracks ready offline.',
          true
        )}

      {activeTab === 'local' && (
        <div className="space-y-4">
          <div className="p-6 rounded-2xl border border-dashed border-emerald-500/40 bg-emerald-500/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Play Local MP3, FLAC, WAV & M4A Files
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Files stay right on your device and route directly through Moni Music&apos;s 5-band EQ and visualizer.
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,.flac,.mp3,.wav,.m4a,.ogg"
              multiple
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onUploadLocalFiles(e.target.files);
                  e.target.value = '';
                }
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#090B10] text-sm font-semibold cursor-pointer shrink-0"
            >
              <Upload className="w-4 h-4" />
              <span>Add Audio Files</span>
            </button>
          </div>

          {renderTrackList(
            localTracks,
            'No local audio files loaded yet. Add MP3 or FLAC files above to listen alongside your library.'
          )}
        </div>
      )}

      {activeTab === 'artists' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
          {followedArtists.length === 0 ? (
            <p className="col-span-full text-sm text-slate-500 dark:text-slate-400">
              Follow artists in your selected languages to see them here.
            </p>
          ) : (
            followedArtists.map((artist) => (
              <button
                key={artist.id}
                type="button"
                onClick={() => onNavigate({ type: 'artist', artistId: artist.id })}
                className="flex flex-col items-center gap-2.5 p-4 rounded-2xl bg-white dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] border border-slate-200/70 dark:border-white/[0.07] cursor-pointer"
              >
                <ArtistAvatar artist={artist} size="lg" />
                <div className="text-center w-full min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {artist.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {getLanguageMeta(artist.language).name}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      )}

      {activeTab === 'folders' && (
        <div className="space-y-4">
          {folders.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 text-center text-sm text-slate-500">
              Create folders to neatly organize your playlists by mood, trip, or language.
            </div>
          ) : (
            folders.map((folder) => {
              const items = playlists.filter((p) => p.folderId === folder.id);
              return (
                <div
                  key={folder.id}
                  className="p-4 rounded-2xl bg-white dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.07] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-bold text-slate-900 dark:text-white">
                      {folder.name}
                    </h3>
                    <span className="text-xs text-slate-500">{items.length} playlists</span>
                  </div>
                  {items.length === 0 ? (
                    <p className="text-xs text-slate-500">No playlists placed in this folder yet.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {items.map((pl) => (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={() => onNavigate({ type: 'playlist', playlistId: pl.id })}
                          className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/[0.07] text-xs font-medium text-slate-900 dark:text-white hover:bg-emerald-500/15 cursor-pointer"
                        >
                          {pl.name} ({pl.trackIds.length})
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {activeTab === 'history' &&
        renderTrackList(
          historyTracks,
          'Songs you play will appear right here in your listening history.'
        )}
    </div>
  );
}
