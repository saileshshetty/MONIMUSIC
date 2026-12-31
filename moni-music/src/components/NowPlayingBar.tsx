import { useState } from 'react';
import {
  ChevronUp,
  Heart,
  ListMusic,
  Mic2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AUDIO_QUALITIES, formatTime, getAudioQualityTier } from '../utils/musicLogic';
import type { AudioQualityId, AudioSettings, RepeatMode, Track } from '../types/music';
import { AlbumCover } from './Artwork';
import { cleanSongTitle } from '../utils/mediaHelpers';

interface NowPlayingBarProps {
  track: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  isLiked: boolean;
  shuffle: boolean;
  smartShuffle: boolean;
  repeat: RepeatMode;
  audioSettings: AudioSettings;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onToggleLike: () => void;
  onCycleShuffle: () => void;
  onCycleRepeat: () => void;
  onQuickQualityChange: (id: AudioQualityId) => void;
  onOpenFullPlayer: (tab?: 'art' | 'lyrics') => void;
  onOpenQueue: () => void;
  onOpenEq: () => void;
}

export function NowPlayingBar({
  track,
  isPlaying,
  currentTime,
  duration,
  volume,
  muted,
  isLiked,
  shuffle,
  smartShuffle,
  repeat,
  audioSettings,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleLike,
  onCycleShuffle,
  onCycleRepeat,
  onQuickQualityChange,
  onOpenFullPlayer,
  onOpenQueue,
  onOpenEq,
}: NowPlayingBarProps) {
  const [showQualityMenu, setShowQualityMenu] = useState(false);

  if (!track) return null;

  const activeQualityId: AudioQualityId = audioSettings.dataSaver
    ? 'low'
    : audioSettings.connectionType === 'wifi'
      ? audioSettings.wifiQuality
      : audioSettings.mobileQuality;
  const qualityTier = getAudioQualityTier(activeQualityId);
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <>
      {/* Desktop Persistent Bottom Player */}
      <div
        role="region"
        aria-label="Now playing controls"
        className="hidden md:flex fixed bottom-0 left-0 right-0 z-40 h-[84px] px-4 lg:px-6 bg-white/95 dark:bg-[#0B0E15]/95 backdrop-blur-2xl border-t border-slate-200 dark:border-white/10 items-center justify-between gap-4"
      >
        {/* Left: Artwork, Title, Artist, Like */}
        <div className="flex items-center gap-3 w-[28%] min-w-[210px]">
          <button
            type="button"
            onClick={() => onOpenFullPlayer('art')}
            aria-label="Expand full-screen player"
            className="relative group shrink-0 cursor-pointer"
          >
            <AlbumCover
              src={track.coverImage}
              videoId={track.youtubeVideoId}
              alt={cleanSongTitle(track.title)}
              palette={track.palette}
              sizeClass="h-12"
              roundedClass="rounded-xl"
            />
            <span className="absolute inset-0 rounded-xl bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <ChevronUp className="w-5 h-5 text-white" />
            </span>
          </button>

          <div className="min-w-0 max-w-[290px]">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => onOpenFullPlayer('art')}
                className="block text-left font-display font-semibold text-sm text-slate-900 dark:text-white truncate hover:text-emerald-500 transition-colors cursor-pointer"
              >
                {cleanSongTitle(track.title)}
              </button>
              {track.youtubeVideoId && (
                <span
                  title="Official YouTube HD stream"
                  className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 text-[10px] font-semibold shrink-0 whitespace-nowrap"
                >
                  HD
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {track.artistName}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleLike}
            aria-label={isLiked ? 'Remove from liked songs' : 'Add to liked songs'}
            className={`min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full shrink-0 cursor-pointer transition-colors ${
              isLiked ? 'text-emerald-500' : 'text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Center: Playback controls + Seekbar */}
        <div className="flex flex-col items-center justify-center gap-1.5 flex-1 max-w-xl">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onCycleShuffle}
              title={
                smartShuffle
                  ? 'Smart Shuffle (On)'
                  : shuffle
                    ? 'Shuffle (On)'
                    : 'Shuffle (Off)'
              }
              aria-label={
                smartShuffle
                  ? 'Smart Shuffle enabled, click to disable'
                  : shuffle
                    ? 'Shuffle enabled, click for Smart Shuffle'
                    : 'Enable Shuffle'
              }
              className={`min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full cursor-pointer transition-colors ${
                smartShuffle
                  ? 'text-violet-500 bg-violet-500/12'
                  : shuffle
                    ? 'text-emerald-500'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {smartShuffle ? <Sparkles className="w-4 h-4" /> : <Shuffle className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous track"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer"
            >
              <SkipBack className="w-4 h-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-10 h-10 rounded-full bg-gradient-to-r from-emerald-500 to-violet-600 hover:from-emerald-400 hover:to-violet-500 text-white flex items-center justify-center shadow-lg shadow-emerald-950/30 transition-transform active:scale-95 cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onNext}
              aria-label="Next track"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer"
            >
              <SkipForward className="w-4 h-4 fill-current" />
            </button>

            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label={`Repeat mode: ${repeat}`}
              className={`min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full cursor-pointer transition-colors ${
                repeat !== 'off'
                  ? 'text-emerald-500'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
            </button>
          </div>

          <div className="w-full flex items-center gap-2.5">
            <span className="text-[11px] tabular-nums text-slate-500 w-9 text-right">
              {formatTime(currentTime)}
            </span>
            <div className="relative flex-1 h-4 flex items-center">
              <div className="w-full h-1 rounded-full bg-slate-300/80 dark:bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 to-violet-500 rounded-full"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(duration, 1)}
                step={0.5}
                value={currentTime}
                aria-label="Seek track position"
                onChange={(e) => onSeek(Number(e.target.value))}
                className="moni-range absolute inset-0 w-full"
              />
            </div>
            <span className="text-[11px] tabular-nums text-slate-500 w-9">
              {formatTime(duration)}
            </span>
          </div>
        </div>

        {/* Right: Audio Quality, Lyrics, EQ, Queue, Volume */}
        <div className="flex items-center justify-end gap-1.5 w-[28%] min-w-[230px]">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowQualityMenu((v) => !v)}
              aria-expanded={showQualityMenu}
              aria-label={`Audio quality: ${qualityTier.label}`}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-500/12 border border-emerald-400/30 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap cursor-pointer hover:bg-emerald-500/20"
            >
              {qualityTier.shortLabel}
            </button>
            {showQualityMenu && (
              <div className="absolute bottom-full right-0 mb-2 w-64 rounded-2xl bg-white dark:bg-[#141824] border border-slate-200 dark:border-white/10 shadow-2xl p-2 z-50">
                <div className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Streaming Quality (Free)
                </div>
                {AUDIO_QUALITIES.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      onQuickQualityChange(q.id);
                      setShowQualityMenu(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                      activeQualityId === q.id
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span>{q.label}</span>
                      <span className="font-mono text-[10px] opacity-80">{q.bitrateLabel}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenFullPlayer('lyrics')}
            aria-label="Open synced lyrics"
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full text-slate-500 hover:text-emerald-500 cursor-pointer"
          >
            <Mic2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenEq}
            aria-label="Open 5-band equalizer"
            className={`min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full cursor-pointer ${
              audioSettings.eqEnabled ? 'text-violet-500' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sliders className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenQueue}
            aria-label="Open playback queue"
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-full text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <div className="relative hidden lg:flex w-20 h-4 items-center">
            <div className="w-full h-1 rounded-full bg-slate-300/80 dark:bg-white/15 overflow-hidden">
              <div
                className="h-full bg-emerald-400 rounded-full"
                style={{ width: `${(muted ? 0 : volume) * 100}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={muted ? 0 : volume}
              aria-label="Volume"
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              className="moni-range absolute inset-0 w-full"
            />
          </div>
        </div>
      </div>

      {/* Mobile Floating Compact Mini-Player right above bottom nav (total sticky < 15% height) */}
      <div
        role="region"
        aria-label="Mini player"
        className="md:hidden fixed bottom-[58px] left-2.5 right-2.5 z-40 h-[56px] px-2.5 rounded-2xl bg-white/95 dark:bg-[#131722]/95 backdrop-blur-2xl border border-slate-200 dark:border-white/12 shadow-xl flex items-center gap-2.5 overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 h-[2px] bg-gradient-to-r from-emerald-400 to-violet-500"
          style={{ width: `${progressPct}%` }}
        />
        <button
          type="button"
          onClick={() => onOpenFullPlayer('art')}
          className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
        >
          <AlbumCover
            src={track.coverImage}
            videoId={track.youtubeVideoId}
            alt={cleanSongTitle(track.title)}
            palette={track.palette}
            sizeClass="h-10"
            roundedClass="rounded-lg"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                {cleanSongTitle(track.title)}
              </span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {track.artistName}{track.youtubeVideoId ? ' · YouTube HD' : ''}
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={onToggleLike}
          aria-label={isLiked ? 'Unlike song' : 'Like song'}
          className={`min-w-[38px] min-h-[38px] flex items-center justify-center rounded-full cursor-pointer ${
            isLiked ? 'text-emerald-500' : 'text-slate-400'
          }`}
        >
          <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
        </button>
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="w-9 h-9 rounded-full bg-gradient-to-r from-emerald-500 to-violet-600 text-white flex items-center justify-center shrink-0 cursor-pointer"
        >
          {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
        </button>
        <button
          type="button"
          onClick={onNext}
          aria-label="Next track"
          className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
        >
          <SkipForward className="w-4 h-4 fill-current" />
        </button>
      </div>
    </>
  );
}
