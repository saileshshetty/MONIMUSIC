import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Car,
  Check,
  Copy,
  GripVertical,
  Infinity as InfinityIcon,
  Laptop,
  ListPlus,
  Pause,
  Play,
  Repeat,
  Repeat1,
  SkipBack,
  SkipForward,
  Speaker,
  Sparkles,
  Trash2,
  Tv,
  Users,
  Volume2,
  Watch,
  X,
} from 'lucide-react';
import { CONNECT_DEVICES, SAMPLE_JAM_FRIENDS, getLanguageMeta } from '../data/catalog';
import { audioEngine } from '../utils/audioEngine';
import { EQ_BANDS, EQ_PRESETS, formatSleepCountdown, formatTime } from '../utils/musicLogic';
import type {
  Artist,
  AudioSettings,
  ConnectDevice,
  LanguageId,
  MoodId,
  PlaylistFolder,
  RepeatMode,
  SleepTimerState,
  Track,
} from '../types/music';
import { AlbumCover, ArtistAvatar } from './Artwork';
import { EqResponseCurve } from './PlayerUiModes';
import { cleanSongTitle } from '../utils/mediaHelpers';

function ModalFrame({
  title,
  onClose,
  children,
  maxWidth = 'max-w-lg',
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} max-h-[88vh] flex flex-col rounded-3xl bg-white dark:bg-[#121621] border border-slate-200 dark:border-white/12 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-white/10">
          <h2 className="font-display text-lg font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="w-9 h-9 rounded-full hover:bg-slate-200 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

/* 1. 5-Band Equalizer Modal with Live Frequency Response Curve & Audition Tone */
export function EqualizerModal({
  audioSettings,
  isYouTubeActive = false,
  onUpdate,
  onClose,
}: {
  audioSettings: AudioSettings;
  isYouTubeActive?: boolean;
  onUpdate: (patch: Partial<AudioSettings>) => void;
  onClose: () => void;
}) {
  const [auditioning, setAuditioning] = useState(false);

  useEffect(() => {
    return () => {
      audioEngine.toggleEqAudition(false);
    };
  }, []);

  const applyPreset = (presetId: string) => {
    const preset = EQ_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    onUpdate({
      eqEnabled: true,
      eqPresetId: presetId,
      eqGains: [...preset.gains] as [number, number, number, number, number],
    });
  };

  const setBand = (idx: number, val: number) => {
    const next = [...audioSettings.eqGains] as [number, number, number, number, number];
    next[idx] = val;
    onUpdate({ eqEnabled: true, eqPresetId: 'custom', eqGains: next });
  };

  const handleToggleAudition = () => {
    const next = !auditioning;
    audioEngine.toggleEqAudition(next);
    setAuditioning(next);
  };

  return (
    <ModalFrame title="5-Band Parametric Equalizer" onClose={onClose} maxWidth="max-w-xl">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-100 dark:bg-white/[0.04]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={audioSettings.eqEnabled}
              aria-label="Enable Equalizer"
              onClick={() => onUpdate({ eqEnabled: !audioSettings.eqEnabled })}
              className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                audioSettings.eqEnabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-white/15'
              }`}
            >
              <span
                className={`block w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                  audioSettings.eqEnabled ? 'translate-x-[22px]' : 'translate-x-[3px]'
                }`}
              />
            </button>
            <div>
              <div className="text-sm font-semibold">Enable Equalizer</div>
              <div className="text-xs text-slate-500">Live Web Audio 5-band BiquadFilter chain</div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleToggleAudition}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
              auditioning
                ? 'bg-emerald-500 text-[#090B10]'
                : 'bg-violet-500/20 text-violet-600 dark:text-violet-300 border border-violet-400/35 hover:bg-violet-500/30'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{auditioning ? 'Stop EQ Test Tone' : 'Audition EQ Live'}</span>
          </button>
        </div>

        {isYouTubeActive && (
          <div className="p-3 rounded-xl bg-amber-500/12 border border-amber-400/30 text-xs text-amber-700 dark:text-amber-200 leading-relaxed">
            <strong>Note on YouTube streams:</strong> Browser security blocks external EQ filters from modifying cross-origin YouTube audio. EQ works live on your uploaded local audio files.
          </div>
        )}

        <EqResponseCurve gains={audioSettings.eqGains} enabled={audioSettings.eqEnabled} height={116} />

        <div className="flex flex-wrap gap-2">
          {EQ_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={audioSettings.eqEnabled && audioSettings.eqPresetId === p.id}
              onClick={() => applyPreset(p.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                audioSettings.eqEnabled && audioSettings.eqPresetId === p.id
                  ? 'bg-emerald-500 text-[#090B10]'
                  : 'bg-slate-200 dark:bg-white/[0.07] text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-white/[0.12]'
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-5 gap-2 pt-1">
          {EQ_BANDS.map((band, idx) => {
            const val = audioSettings.eqGains[idx];
            return (
              <div key={band.hz} className="flex flex-col items-center gap-2">
                <span className="text-xs font-mono tabular-nums text-emerald-500 font-semibold">
                  {val > 0 ? `+${val}` : val} dB
                </span>
                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={1}
                  aria-label={`${band.name} (${band.label}) equalizer band`}
                  value={val}
                  onChange={(e) => setBand(idx, Number(e.target.value))}
                  className="eq-slider"
                />
                <span className="text-[11px] font-semibold">{band.label}</span>
                <span className="text-[10px] text-slate-500">{band.name}</span>
              </div>
            );
          })}
        </div>
      </div>
    </ModalFrame>
  );
}

/* Swipeable Queue Row — Apple Music–style Swipe Right = Play Next, Swipe Left = Remove */
function SwipeableQueueRow({
  track,
  pos,
  total,
  onPlay,
  onPlayNext,
  onMoveUp,
  onMoveDown,
  onRemove,
}: {
  track: Track;
  pos: number;
  total: number;
  onPlay: () => void;
  onPlayNext: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}) {
  const [offsetX, setOffsetX] = useState(0);
  const startXRef = useRef<number | null>(null);
  const draggingRef = useRef(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    startXRef.current = e.clientX;
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || startXRef.current === null) return;
    const dx = e.clientX - startXRef.current;
    setOffsetX(Math.max(-110, Math.min(110, dx)));
  };

  const handlePointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    startXRef.current = null;
    if (offsetX > 62) {
      onPlayNext();
    } else if (offsetX < -62) {
      onRemove();
    }
    setOffsetX(0);
  };

  return (
    <div className="relative rounded-2xl overflow-hidden select-none touch-pan-y">
      {/* Revealed background actions */}
      <div
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-between px-4 text-xs font-semibold text-white"
      >
        <div
          className={`flex items-center gap-1.5 transition-opacity ${
            offsetX > 16 ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500 text-[#090B10]">
            <ListPlus className="w-3.5 h-3.5" /> Play Next
          </span>
        </div>
        <div
          className={`flex items-center gap-1.5 transition-opacity ${
            offsetX < -16 ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500">
            <Trash2 className="w-3.5 h-3.5" /> Remove
          </span>
        </div>
      </div>

      {/* Swipeable foreground card */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          transform: `translateX(${offsetX}px)`,
          transition: draggingRef.current ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="relative flex items-center gap-2.5 p-2 rounded-2xl bg-slate-50 dark:bg-[#171c2b] hover:bg-slate-100 dark:hover:bg-[#1e2438] border border-slate-200/70 dark:border-white/[0.06]"
      >
        <GripVertical className="w-4 h-4 text-slate-400 shrink-0 cursor-grab" aria-hidden="true" />
        <button
          type="button"
          onClick={onPlay}
          className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
        >
          <AlbumCover
            src={track.coverImage}
            videoId={track.youtubeVideoId}
            alt={cleanSongTitle(track.title)}
            palette={track.palette}
            sizeClass="h-10"
            roundedClass="rounded-lg"
          />
          <div className="min-w-0">
            <div className="text-sm font-medium truncate">{cleanSongTitle(track.title)}</div>
            <div className="text-xs text-slate-500 truncate">{track.artistName}</div>
          </div>
        </button>
        <div className="flex items-center gap-0.5 shrink-0">
          {pos > 0 && (
            <button
              type="button"
              onClick={onPlayNext}
              title="Move to Play Next"
              aria-label={`Play ${track.title} next`}
              className="w-7 h-7 rounded-full flex items-center justify-center text-emerald-500 hover:bg-emerald-500/15 cursor-pointer"
            >
              <ListPlus className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            disabled={pos === 0}
            onClick={onMoveUp}
            aria-label={`Move ${track.title} up in queue`}
            className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={pos === total - 1}
            onClick={onMoveDown}
            aria-label={`Move ${track.title} down in queue`}
            className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${track.title} from queue`}
            className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-400 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

/* 2. Apple Music–Style Playing Next Queue Modal */
export function QueueModal({
  queueIds,
  currentIndex,
  allTracks,
  smartShuffle,
  repeat,
  autoplayEnabled,
  onPlayIndex,
  onMove,
  onPlayNext,
  onRemove,
  onToggleSmartShuffle,
  onCycleRepeat,
  onToggleAutoplay,
  onClearUpcoming,
  onClose,
}: {
  queueIds: string[];
  currentIndex: number;
  allTracks: Track[];
  smartShuffle: boolean;
  repeat: RepeatMode;
  autoplayEnabled: boolean;
  onPlayIndex: (index: number) => void;
  onMove: (from: number, to: number) => void;
  onPlayNext: (trackId: string) => void;
  onRemove: (index: number) => void;
  onToggleSmartShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleAutoplay: () => void;
  onClearUpcoming: () => void;
  onClose: () => void;
}) {
  const trackMap = new Map(allTracks.map((t) => [t.id, t]));
  const currentTrack = currentIndex >= 0 ? trackMap.get(queueIds[currentIndex]) : null;
  const upcoming = queueIds
    .map((id, index) => ({ track: trackMap.get(id), index }))
    .filter((item) => item.track && item.index > currentIndex);

  return (
    <ModalFrame title="Playing Next" onClose={onClose} maxWidth="max-w-xl">
      <div className="space-y-4">
        {/* Apple Music Queue Control Pills */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleSmartShuffle}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                smartShuffle
                  ? 'bg-violet-500 text-white'
                  : 'bg-slate-200 dark:bg-white/[0.08] text-slate-700 dark:text-slate-300'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Shuffle</span>
            </button>
            <button
              type="button"
              onClick={onCycleRepeat}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                repeat !== 'off'
                  ? 'bg-emerald-500 text-[#090B10]'
                  : 'bg-slate-200 dark:bg-white/[0.08] text-slate-700 dark:text-slate-300'
              }`}
            >
              {repeat === 'one' ? <Repeat1 className="w-3.5 h-3.5" /> : <Repeat className="w-3.5 h-3.5" />}
              <span>{repeat === 'one' ? 'Repeat 1' : repeat === 'all' ? 'Repeat All' : 'Repeat'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleAutoplay}
              aria-pressed={autoplayEnabled}
              title="Automatically queue similar mood and language songs when the queue ends"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                autoplayEnabled
                  ? 'bg-cyan-500 text-[#090B10]'
                  : 'bg-slate-200 dark:bg-white/[0.08] text-slate-700 dark:text-slate-300'
              }`}
            >
              <InfinityIcon className="w-3.5 h-3.5" />
              <span>Autoplay: Similar Mood</span>
            </button>
          </div>
          {upcoming.length > 0 && (
            <button
              type="button"
              onClick={onClearUpcoming}
              className="text-xs font-semibold text-rose-400 hover:underline cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        <p className="text-[11px] text-slate-500">
          Tip: <strong>Swipe right</strong> on any song to move it to <strong>Play Next</strong>, or <strong>swipe left</strong> to remove.
        </p>

        {currentTrack && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-emerald-500 uppercase tracking-wider">
              Now Playing
            </div>
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-emerald-500/12 border border-emerald-400/30">
              <AlbumCover
                src={currentTrack.coverImage}
                videoId={currentTrack.youtubeVideoId}
                alt={cleanSongTitle(currentTrack.title)}
                palette={currentTrack.palette}
                sizeClass="h-12"
                roundedClass="rounded-lg"
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold truncate">{cleanSongTitle(currentTrack.title)}</div>
                <div className="text-xs text-slate-400 truncate">{currentTrack.artistName}</div>
              </div>
              <span className="text-xs tabular-nums text-emerald-400">
                {formatTime(currentTrack.duration)}
              </span>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Up Next ({upcoming.length})
          </div>
          {upcoming.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              Your queue is empty.{autoplayEnabled ? ' Autoplay will pick a similar mood & language song automatically when this track finishes.' : ''}
            </p>
          ) : (
            <div className="space-y-1.5">
              {upcoming.map(({ track, index }, pos) => {
                if (!track) return null;
                return (
                  <SwipeableQueueRow
                    key={`${track.id}-${index}`}
                    track={track}
                    pos={pos}
                    total={upcoming.length}
                    onPlay={() => onPlayIndex(index)}
                    onPlayNext={() => onPlayNext(track.id)}
                    onMoveUp={() => onMove(index, index - 1)}
                    onMoveDown={() => onMove(index, index + 1)}
                    onRemove={() => onRemove(index)}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </ModalFrame>
  );
}

/* 3. Create Playlist / Folder Modal */
export function CreatePlaylistModal({
  mode,
  folders,
  onCreatePlaylist,
  onCreateFolder,
  onClose,
}: {
  mode: 'playlist' | 'folder';
  folders: PlaylistFolder[];
  onCreatePlaylist: (data: { name: string; description: string; folderId?: string; isCollaborative: boolean }) => void;
  onCreateFolder: (name: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [folderId, setFolderId] = useState('');
  const [isCollaborative, setIsCollaborative] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (mode === 'folder') {
      onCreateFolder(name.trim());
    } else {
      onCreatePlaylist({
        name: name.trim(),
        description: description.trim() || 'Personal playlist on Moni Music',
        folderId: folderId || undefined,
        isCollaborative,
      });
    }
    onClose();
  };

  return (
    <ModalFrame title={mode === 'folder' ? 'New Playlist Folder' : 'Create Playlist'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="pl-name" className="block text-xs font-medium mb-1.5">
            {mode === 'folder' ? 'Folder Name' : 'Playlist Name'}
          </label>
          <input
            id="pl-name"
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={mode === 'folder' ? 'Road Trips' : 'Midnight Drive'}
            className="w-full h-11 px-4 rounded-xl bg-slate-100 dark:bg-white/[0.06] border border-slate-300 dark:border-white/12 text-sm focus:outline-none focus:border-emerald-400"
          />
        </div>

        {mode === 'playlist' && (
          <>
            <div>
              <label htmlFor="pl-desc" className="block text-xs font-medium mb-1.5">
                Description
              </label>
              <input
                id="pl-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Late-night melodies & rain acoustics"
                className="w-full h-11 px-4 rounded-xl bg-slate-100 dark:bg-white/[0.06] border border-slate-300 dark:border-white/12 text-sm focus:outline-none focus:border-emerald-400"
              />
            </div>

            {folders.length > 0 && (
              <div>
                <label htmlFor="pl-folder" className="block text-xs font-medium mb-1.5">
                  Folder (Optional)
                </label>
                <select
                  id="pl-folder"
                  value={folderId}
                  onChange={(e) => setFolderId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-100 dark:bg-[#1a1f2e] border border-slate-300 dark:border-white/12 text-sm"
                >
                  <option value="">No folder</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <label className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-100 dark:bg-white/[0.04] cursor-pointer">
              <div>
                <div className="text-sm font-semibold">Collaborative Playlist</div>
                <div className="text-xs text-slate-500">Allow friends to add songs together</div>
              </div>
              <input
                type="checkbox"
                checked={isCollaborative}
                onChange={(e) => setIsCollaborative(e.target.checked)}
                className="w-5 h-5 accent-emerald-500 cursor-pointer"
              />
            </label>
          </>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#090B10] text-sm font-semibold cursor-pointer"
          >
            {mode === 'folder' ? 'Create Folder' : 'Save Playlist'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* 4. Sleep Timer Modal */
export function SleepTimerModal({
  sleepTimer,
  sleepRemainingSec,
  isFading,
  onSetTimer,
  onClose,
}: {
  sleepTimer: SleepTimerState;
  sleepRemainingSec: number | null;
  isFading: boolean;
  onSetTimer: (next: SleepTimerState) => void;
  onClose: () => void;
}) {
  const initialFade = sleepTimer.mode === 'off' ? 8 : sleepTimer.fadeSeconds;
  const [fadeSeconds, setFadeSeconds] = useState<number>(initialFade);
  const durationOptions = [1, 5, 10, 15, 30, 45, 60, 90];
  const fadeOptions = [
    { label: 'Instant', value: 0 },
    { label: '5s fade', value: 5 },
    { label: '8s fade', value: 8 },
    { label: '15s fade', value: 15 },
  ];

  const isDurationActive = (mins: number) =>
    sleepTimer.mode === 'duration' && sleepTimer.totalSeconds === mins * 60;

  return (
    <ModalFrame title="Sleep Timer" onClose={onClose} maxWidth="max-w-sm">
      <div className="space-y-4">
        <div
          className={`p-3 rounded-2xl border text-xs leading-relaxed ${
            sleepTimer.mode !== 'off'
              ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-700 dark:text-emerald-200'
              : 'bg-slate-100 dark:bg-white/[0.04] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400'
          }`}
        >
          {sleepTimer.mode === 'duration' && sleepRemainingSec !== null ? (
            <div className="flex items-center justify-between gap-2">
              <span>
                {isFading ? 'Fading out smoothly…' : 'Stops automatically in'}
              </span>
              <span className="font-mono text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-300">
                {formatSleepCountdown(sleepRemainingSec)}
              </span>
            </div>
          ) : sleepTimer.mode === 'end_of_track' ? (
            <span>
              {isFading
                ? 'Fading out at the end of this track…'
                : `Playback will fade out and stop at the end of the current track${
                    sleepTimer.fadeSeconds > 0 ? ` (${sleepTimer.fadeSeconds}s fade)` : ''
                  }.`}
            </span>
          ) : (
            <span>
              Smoothly fade out volume and pause playback after a timer or when this track finishes.
            </span>
          )}
        </div>

        {/* Fade-out curve duration */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Fade-Out Duration
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {fadeOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setFadeSeconds(opt.value)}
                className={`py-2 rounded-xl text-[11px] font-semibold cursor-pointer transition-colors ${
                  fadeSeconds === opt.value
                    ? 'bg-violet-500 text-white'
                    : 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/[0.12]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* End of current track */}
        <button
          type="button"
          onClick={() => {
            onSetTimer({ mode: 'end_of_track', fadeSeconds });
            onClose();
          }}
          className={`w-full py-3 rounded-xl text-sm font-semibold cursor-pointer transition-colors border ${
            sleepTimer.mode === 'end_of_track'
              ? 'bg-emerald-500 text-[#090B10] border-emerald-400'
              : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-400/30 hover:bg-emerald-500/20'
          }`}
        >
          End of Current Track
        </button>

        {/* Duration grid */}
        <div className="grid grid-cols-2 gap-2">
          {durationOptions.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                const totalSeconds = m * 60;
                onSetTimer({
                  mode: 'duration',
                  endMs: Date.now() + totalSeconds * 1000,
                  totalSeconds,
                  fadeSeconds,
                });
                onClose();
              }}
              className={`py-2.5 rounded-xl text-sm font-semibold cursor-pointer transition-colors ${
                isDurationActive(m)
                  ? 'bg-emerald-500 text-[#090B10]'
                  : 'bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.12]'
              }`}
            >
              {m === 1 ? '1 minute' : `${m} minutes`}
            </button>
          ))}
        </div>

        {sleepTimer.mode !== 'off' && (
          <button
            type="button"
            onClick={() => {
              onSetTimer({ mode: 'off' });
              onClose();
            }}
            className="w-full py-2.5 rounded-xl bg-rose-500/15 text-rose-500 dark:text-rose-400 text-sm font-semibold cursor-pointer hover:bg-rose-500/25 transition-colors"
          >
            Cancel Sleep Timer
          </button>
        )}
      </div>
    </ModalFrame>
  );
}

/* 5. Driving Mode Full-Screen Simplified Overlay */
export function DrivingModeOverlay({
  track,
  isPlaying,
  onTogglePlay,
  onPrev,
  onNext,
  onClose,
}: {
  track: Track | null;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Driving Mode"
      className="fixed inset-0 z-[70] bg-[#06080C] text-white flex flex-col justify-between p-6 sm:p-10"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5 text-emerald-400">
          <Car className="w-6 h-6" />
          <span className="font-display text-lg font-bold">Driving Mode</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-5 py-2.5 rounded-full bg-white/12 hover:bg-white/20 text-sm font-semibold cursor-pointer"
        >
          Exit
        </button>
      </div>

      <div className="flex flex-col items-center text-center gap-6 my-auto">
        {track ? (
          <>
            <AlbumCover
              src={track.coverImage}
              videoId={track.youtubeVideoId}
              alt={cleanSongTitle(track.title)}
              palette={track.palette}
              sizeClass="w-64 sm:w-80 aspect-[4/3]"
              roundedClass="rounded-3xl"
            />
            <div className="space-y-1 max-w-xl">
              <h1 className="font-display text-3xl sm:text-5xl font-bold leading-tight">
                {cleanSongTitle(track.title)}
              </h1>
              <p className="text-lg sm:text-xl text-slate-300">{track.artistName}</p>
            </div>
          </>
        ) : (
          <p className="text-2xl text-slate-400">Select a song to start driving mode.</p>
        )}
      </div>

      <div className="grid grid-cols-3 gap-4 sm:gap-6 max-w-2xl w-full mx-auto">
        <button
          type="button"
          onClick={onPrev}
          aria-label="Previous track"
          className="h-24 rounded-3xl bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
        >
          <SkipBack className="w-10 h-10 fill-current" />
        </button>
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="h-24 rounded-3xl bg-emerald-500 hover:bg-emerald-400 text-[#090B10] flex items-center justify-center cursor-pointer"
        >
          {isPlaying ? <Pause className="w-11 h-11 fill-current" /> : <Play className="w-11 h-11 fill-current ml-1" />}
        </button>
        <button
          type="button"
          onClick={onNext}
          aria-label="Next track"
          className="h-24 rounded-3xl bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
        >
          <SkipForward className="w-10 h-10 fill-current" />
        </button>
      </div>
    </div>
  );
}

/* 6. Live Jam / SharePlay Modal */
export function JamModal({
  sessionCode,
  activeTrack,
  onStartJam,
  onClose,
}: {
  sessionCode: string;
  activeTrack: Track | null;
  onStartJam: () => void;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(`https://monimusic.free/jam/${sessionCode}`).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <ModalFrame title="Live Jam Session" onClose={onClose}>
      <div className="space-y-5">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Listen together in real time with friends. Everyone in the session can add tracks and control the shared queue.
        </p>

        <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500/15 to-violet-500/15 border border-emerald-400/25 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">
              Session Code
            </div>
            <div className="font-mono text-2xl font-bold tracking-widest mt-0.5">{sessionCode}</div>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-[#090B10] text-xs font-semibold cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Copied' : 'Copy Invite'}</span>
          </button>
        </div>

        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Listening Now
          </div>
          <div className="flex flex-wrap gap-3">
            <div className="flex items-center gap-2 px-3 py-2 rounded-full bg-slate-100 dark:bg-white/[0.06] text-xs font-medium">
              <span className="w-6 h-6 rounded-full bg-emerald-500 text-[#090B10] flex items-center justify-center font-bold text-[10px]">
                YOU
              </span>
              <span>Host</span>
            </div>
            {SAMPLE_JAM_FRIENDS.map((f) => (
              <div
                key={f.id}
                className="flex items-center gap-2 px-3 py-2 rounded-full bg-slate-100 dark:bg-white/[0.06] text-xs font-medium"
              >
                <span
                  className="w-6 h-6 rounded-full text-white flex items-center justify-center font-bold text-[10px]"
                  style={{ backgroundColor: f.accent }}
                >
                  {f.initials}
                </span>
                <span>{f.name}</span>
              </div>
            ))}
          </div>
        </div>

        {activeTrack && (
          <div className="text-xs text-slate-400">
            Synced Track: <span className="text-white font-semibold">{activeTrack.title}</span> — {activeTrack.artistName}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            onStartJam();
            onClose();
          }}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-violet-600 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Users className="w-4 h-4" />
          <span>Sync Queue & Start Live Jam</span>
        </button>
      </div>
    </ModalFrame>
  );
}

/* 7. Blend Playlist Modal */
export function BlendModal({
  onCreateBlend,
  onClose,
}: {
  onCreateBlend: (friendName: string) => void;
  onClose: () => void;
}) {
  const [friendName, setFriendName] = useState('Priya');
  return (
    <ModalFrame title="Create a Music Blend" onClose={onClose} maxWidth="max-w-md">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!friendName.trim()) return;
          onCreateBlend(friendName.trim());
          onClose();
        }}
        className="space-y-4"
      >
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Auto-generate a shared playlist blending your liked songs with a friend&apos;s favorites inside your selected languages.
        </p>
        <div>
          <label htmlFor="blend-friend" className="block text-xs font-medium mb-1.5">
            Friend&apos;s Name
          </label>
          <input
            id="blend-friend"
            type="text"
            required
            value={friendName}
            onChange={(e) => setFriendName(e.target.value)}
            className="w-full h-11 px-4 rounded-xl bg-slate-100 dark:bg-white/[0.06] border border-slate-300 dark:border-white/12 text-sm"
          />
        </div>
        <button
          type="submit"
          className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-violet-600 text-white text-sm font-semibold cursor-pointer"
        >
          Generate Blend Playlist
        </button>
      </form>
    </ModalFrame>
  );
}

/* 8. Social Share Card Modal */
export function ShareCardModal({
  track,
  onClose,
}: {
  track: Track | null;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  if (!track) return null;

  const copyShare = (channel: string) => {
    void navigator.clipboard
      ?.writeText(`Listening to "${track.title}" by ${track.artistName} free on Moni Music (${channel}).`)
      .catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <ModalFrame title="Share Song Card" onClose={onClose} maxWidth="max-w-sm">
      <div className="space-y-4">
        <div
          className="rounded-3xl p-6 text-white flex flex-col items-center text-center gap-4 shadow-xl"
          style={{
            background: `linear-gradient(155deg, ${track.palette[0]} 0%, #090B10 100%)`,
          }}
        >
          <AlbumCover
            src={track.coverImage}
            videoId={track.youtubeVideoId}
            alt={cleanSongTitle(track.title)}
            palette={track.palette}
            sizeClass="w-60 aspect-[4/3]"
            roundedClass="rounded-2xl shadow-2xl"
          />
          <div>
            <div className="font-display text-xl font-bold">{cleanSongTitle(track.title)}</div>
            <div className="text-sm text-white/75 mt-0.5">{track.artistName}</div>
            {track.lyrics[0] && (
              <p className="text-xs italic text-emerald-300 mt-3 max-w-[240px]">
                &ldquo;{track.lyrics[0].text}&rdquo;
              </p>
            )}
          </div>
          <div className="text-[11px] font-brand tracking-widest text-teal-200 opacity-90">
            MONI MUSIC · HD STREAMING
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => copyShare('Instagram Stories')}
            className="py-2.5 rounded-xl bg-gradient-to-r from-violet-500 to-pink-500 text-white text-xs font-semibold cursor-pointer"
          >
            Instagram Story
          </button>
          <button
            type="button"
            onClick={() => copyShare('WhatsApp')}
            className="py-2.5 rounded-xl bg-emerald-500 text-[#090B10] text-xs font-semibold cursor-pointer"
          >
            WhatsApp
          </button>
        </div>
        {copied && (
          <p className="text-center text-xs text-emerald-400">
            Share link & lyrics card copied to clipboard.
          </p>
        )}
      </div>
    </ModalFrame>
  );
}

/* 9. Wrapped / Listening Recap Modal */
export function WrappedModal({
  stats,
  onClose,
}: {
  stats: {
    minutesListened: number;
    tracksPlayed: number;
    topArtist: Artist;
    topLanguage: LanguageId;
    topTracks: Track[];
    topMood: MoodId;
    losslessShare: number;
  };
  onClose: () => void;
}) {
  return (
    <ModalFrame title="Your Moni Music Recap" onClose={onClose} maxWidth="max-w-lg">
      <div className="space-y-5">
        <div className="rounded-3xl p-6 bg-gradient-to-br from-emerald-600 via-teal-700 to-violet-700 text-white space-y-5">
          <div className="flex items-center gap-4">
            <ArtistAvatar artist={stats.topArtist} size="lg" />
            <div>
              <div className="text-xs text-white/80">Top Artist</div>
              <div className="font-display text-2xl font-bold">{stats.topArtist.name}</div>
              <div className="text-xs text-emerald-200 mt-0.5">
                {getLanguageMeta(stats.topLanguage).name} · {stats.topMood.charAt(0).toUpperCase() + stats.topMood.slice(1)} listener
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/20">
            <div>
              <div className="font-display text-2xl font-bold tabular-nums">{stats.minutesListened}</div>
              <div className="text-[11px] text-white/75">Minutes</div>
            </div>
            <div>
              <div className="font-display text-2xl font-bold tabular-nums">{stats.tracksPlayed}</div>
              <div className="text-[11px] text-white/75">Tracks Played</div>
            </div>
            <div>
              <div className="font-display text-2xl font-bold tabular-nums">{stats.losslessShare}%</div>
              <div className="text-[11px] text-white/75">HD Audio</div>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Top Tracks in Your Languages
          </div>
          {stats.topTracks.map((t, i) => (
            <div
              key={t.id}
              className="flex items-center gap-3 p-2 rounded-xl bg-slate-100 dark:bg-white/[0.04]"
            >
              <span className="w-6 text-center text-xs font-bold tabular-nums text-emerald-500">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold truncate">{t.title}</div>
                <div className="text-xs text-slate-500 truncate">{t.artistName}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </ModalFrame>
  );
}

/* 10. Remote Connect & Casting Modal */
export function ConnectDeviceModal({
  activeDeviceId,
  onSelectDevice,
  onClose,
}: {
  activeDeviceId: string;
  onSelectDevice: (device: ConnectDevice) => void;
  onClose: () => void;
}) {
  const iconFor = (type: ConnectDevice['type']) => {
    switch (type) {
      case 'laptop':
        return <Laptop className="w-5 h-5" />;
      case 'tv':
        return <Tv className="w-5 h-5" />;
      case 'speaker':
        return <Speaker className="w-5 h-5" />;
      case 'watch':
        return <Watch className="w-5 h-5" />;
      default:
        return <Play className="w-5 h-5" />;
    }
  };

  return (
    <ModalFrame title="Connect & Cast Devices" onClose={onClose} maxWidth="max-w-md">
      <div className="space-y-2.5">
        {CONNECT_DEVICES.map((device) => {
          const active = device.id === activeDeviceId;
          return (
            <button
              key={device.id}
              type="button"
              onClick={() => {
                onSelectDevice(device);
                onClose();
              }}
              className={`w-full flex items-center gap-3.5 p-3.5 rounded-2xl border text-left cursor-pointer transition-colors ${
                active
                  ? 'bg-emerald-500/12 border-emerald-400 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/[0.07]'
              }`}
            >
              {iconFor(device.type)}
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold truncate">{device.name}</div>
                <div className="text-xs text-slate-500 truncate">
                  {device.location} · {device.spec}
                </div>
              </div>
              {active && <Check className="w-4 h-4 shrink-0" />}
            </button>
          );
        })}
      </div>
    </ModalFrame>
  );
}

/* 11. Add Track to Playlist Picker Modal */
export function AddToPlaylistModal({
  track,
  playlists,
  onSelectPlaylist,
  onClose,
}: {
  track: Track | null;
  playlists: { id: string; name: string; trackIds: string[] }[];
  onSelectPlaylist: (playlistId: string, trackId: string) => void;
  onClose: () => void;
}) {
  if (!track) return null;
  return (
    <ModalFrame title="Add to Playlist" onClose={onClose} maxWidth="max-w-sm">
      <div className="space-y-3">
        <p className="text-xs text-slate-500 truncate">
          Adding <span className="font-semibold text-white">{track.title}</span>
        </p>
        {playlists.length === 0 ? (
          <p className="text-sm text-slate-500">Create a custom playlist first to add songs.</p>
        ) : (
          <div className="space-y-1.5">
            {playlists.map((pl) => {
              const exists = pl.trackIds.includes(track.id);
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => {
                    onSelectPlaylist(pl.id, track.id);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-emerald-500/15 text-sm font-medium cursor-pointer"
                >
                  <span className="truncate">{pl.name}</span>
                  <span className="text-xs text-slate-400">
                    {exists ? 'Added' : `${pl.trackIds.length} songs`}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </ModalFrame>
  );
}
