import { useEffect, useRef, useState } from 'react';
import {
  Car,
  Cast,
  ChevronDown,
  Clock,
  Heart,
  Languages,
  LayoutGrid,
  ListMusic,
  Mic2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { audioEngine } from '../utils/audioEngine';
import {
  PLAYER_UI_STYLES,
  findActiveLyricIndex,
  formatTime,
  getAudioQualityTier,
} from '../utils/musicLogic';
import type {
  AudioQualityId,
  AudioSettings,
  LyricLine,
  LyricsDisplayMode,
  PlayerUiStyle,
  RepeatMode,
  Track,
} from '../types/music';
import { AlbumCover } from './Artwork';
import { PlayerUiStage } from './PlayerUiModes';
import { cleanSongTitle } from '../utils/mediaHelpers';

interface FullPlayerModalProps {
  open: boolean;
  initialTab: 'art' | 'lyrics';
  track: Track | null;
  liveLyrics: LyricLine[] | null;
  lyricsLoading: boolean;
  lyricsEnriching?: boolean;
  lyricsRateLimited?: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  isLiked: boolean;
  shuffle: boolean;
  smartShuffle: boolean;
  repeat: RepeatMode;
  audioSettings: AudioSettings;
  sleepLabel: string | null;
  onClose: () => void;
  onChangeTab: (tab: 'art' | 'lyrics') => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onToggleLike: () => void;
  onCycleShuffle: () => void;
  onCycleRepeat: () => void;
  onUpdateAudioSettings: (patch: Partial<AudioSettings>) => void;
  onOpenEq: () => void;
  onOpenQueue: () => void;
  onOpenSleepTimer: () => void;
  onOpenShare: () => void;
  onOpenConnect: () => void;
  onOpenDrivingMode: () => void;
  onOpenTranslate?: () => void;
}

export function FullPlayerModal({
  open,
  initialTab,
  track,
  liveLyrics,
  lyricsLoading,
  lyricsEnriching = false,
  lyricsRateLimited = false,
  isPlaying,
  currentTime,
  duration,
  isLiked,
  shuffle,
  smartShuffle,
  repeat,
  audioSettings,
  sleepLabel,
  onClose,
  onChangeTab,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleLike,
  onCycleShuffle,
  onCycleRepeat,
  onUpdateAudioSettings,
  onOpenEq,
  onOpenQueue,
  onOpenSleepTimer,
  onOpenShare,
  onOpenConnect,
  onOpenDrivingMode,
  onOpenTranslate,
}: FullPlayerModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lyricsScrollRef = useRef<HTMLDivElement>(null);
  const activeLyricRef = useRef<HTMLButtonElement>(null);
  const [showStylePicker, setShowStylePicker] = useState(false);

  const displayMode: LyricsDisplayMode = audioSettings.lyricsDisplayMode || (audioSettings.showLyricTranslations ? 'both' : 'original');
  const uiStyle: PlayerUiStyle = audioSettings.playerUiStyle || 'classic';
  const rawTrackLyrics = track?.lyrics || [];
  const isSinglePlaceholder =
    rawTrackLyrics.length === 1 &&
    Boolean(track) &&
    (rawTrackLyrics[0].text.includes(' — ') ||
      rawTrackLyrics[0].text.trim().toLowerCase() === track!.title.trim().toLowerCase());
  const effectiveLyrics: LyricLine[] =
    liveLyrics && liveLyrics.length > 0
      ? liveLyrics
      : isSinglePlaceholder
        ? []
        : rawTrackLyrics;
  const hasAnyTranslation = effectiveLyrics.some((l) => Boolean(l.translation));
  const displayTitle = track ? cleanSongTitle(track.title) : '';

  // Subtle live audio spectrum visualizer inside full-screen classic player
  useEffect(() => {
    if (!open || !canvasRef.current || uiStyle !== 'classic') return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const data = audioEngine.getFrequencyData();
      const bars = 40;
      const gap = 3;
      const barW = (w - gap * (bars - 1)) / bars;

      for (let i = 0; i < bars; i++) {
        const raw = data
          ? data[i % data.length] / 255
          : isPlaying
            ? 0.18 + 0.12 * Math.sin(Date.now() * 0.004 + i * 0.5)
            : 0.08;
        const barH = Math.max(4, raw * h * 0.85);
        const grad = ctx.createLinearGradient(0, h - barH, 0, h);
        grad.addColorStop(0, '#10b981');
        grad.addColorStop(1, '#7c3aed');
        ctx.fillStyle = grad;
        ctx.globalAlpha = 0.82;
        ctx.fillRect(i * (barW + gap), h - barH, barW, barH);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [open, isPlaying, uiStyle]);

  const activeLyricIdx = findActiveLyricIndex(effectiveLyrics, currentTime);

  useEffect(() => {
    if (initialTab !== 'lyrics' && uiStyle !== 'lyrics_spotlight') return;
    const container = lyricsScrollRef.current;
    const activeEl = activeLyricRef.current;
    if (!container || !activeEl) return;
    // Use getBoundingClientRect delta so nested layout offsets never misalign the glowing active line
    const containerRect = container.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();
    const targetTop =
      container.scrollTop +
      (activeRect.top - containerRect.top) -
      container.clientHeight / 2 +
      activeRect.height / 2;
    container.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
  }, [activeLyricIdx, initialTab, uiStyle, effectiveLyrics.length, track?.id]);

  if (!open || !track) return null;

  const activeQualityId: AudioQualityId = audioSettings.dataSaver
    ? 'low'
    : audioSettings.connectionType === 'wifi'
      ? audioSettings.wifiQuality
      : audioSettings.mobileQuality;
  const qualityTier = getAudioQualityTier(activeQualityId);
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const setLyricsMode = (mode: LyricsDisplayMode) => {
    onUpdateAudioSettings({
      lyricsDisplayMode: mode,
      showLyricTranslations: mode !== 'original',
    });
  };

  const lyricsBlock = (centered = false) => (
    <div className={`flex flex-col h-full min-h-0 ${centered ? 'max-h-[60vh] max-w-2xl mx-auto w-full' : 'max-h-[58vh]'} overflow-hidden`}>
      {/* Pinned header + 3-option mode toggle bar (ALWAYS visible, never scrolls off!) */}
      <div className="shrink-0 relative z-10 flex flex-wrap items-center justify-between gap-2 pb-3 mb-1 border-b border-white/10">
        <div className="flex items-center gap-2 text-xs font-medium text-emerald-300">
          <Mic2 className="w-4 h-4 shrink-0" />
          <span>
            {lyricsLoading
              ? 'Loading synced lyrics…'
              : lyricsEnriching
                ? 'Adding romanized & meanings…'
                : lyricsRateLimited
                  ? 'Time-Synced Lyrics · Translation paused'
                  : 'Time-Synced Lyrics'}
          </span>
        </div>

        {/* Quick Toggle: En + Meaning / Original / Meaning */}
        <div
          role="group"
          aria-label="Lyrics language display mode"
          className="inline-flex items-center p-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold"
        >
          {([
            { id: 'both', label: 'En + Meaning' },
            { id: 'original', label: 'Original' },
            { id: 'english', label: 'Meaning' },
          ] as { id: LyricsDisplayMode; label: string }[]).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setLyricsMode(opt.id)}
              className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                displayMode === opt.id
                  ? 'bg-emerald-400 text-[#07090E]'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={lyricsScrollRef}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-5 pr-2 py-6 relative"
      >
        {effectiveLyrics.length === 0 ? (
          <div className="text-center text-white/60 text-sm py-12">
            {lyricsLoading
              ? 'Loading time-synced lyrics…'
              : 'No lyrics available for this instrumental or track yet.'}
          </div>
        ) : (
          effectiveLyrics.map((line, idx) => {
            const isActive = idx === activeLyricIdx;
            const romanizedText = line.romanized && line.romanized.trim() ? line.romanized.trim() : line.text;
            const meaningText = line.translation && line.translation.trim() ? line.translation.trim() : '';

            // Apple Music-style stacked layout:
            // - 'both': Romanized English (Hinglish/Tanglish/etc.) on top + English meaning below
            // - 'original': Native original script (+ subtle romanized hint if different script)
            // - 'english': English meaning primary
            const primaryText =
              displayMode === 'english' && meaningText
                ? meaningText
                : displayMode === 'both'
                  ? romanizedText
                  : line.text;

            const secondaryText =
              displayMode === 'both'
                ? meaningText
                : displayMode === 'english' && meaningText && romanizedText !== meaningText
                  ? romanizedText
                  : undefined;

            // Universal 3-line stack in 'both' mode for ALL languages & ALL lines:
            // 1st line: Romanized (Tenglish / Tanglish / Hinglish / Manglish / Kanglish / etc.)
            // 2nd line: English meaning
            // 3rd line: Original native language script (shown whenever different from Line 1)
            const showNativeLine =
              displayMode === 'both' &&
              Boolean(line.text) &&
              line.text.trim().toLowerCase() !== romanizedText.trim().toLowerCase();

            return (
              <button
                key={`${track.id}-lyr-${idx}`}
                ref={isActive ? activeLyricRef : undefined}
                type="button"
                onClick={() => onSeek(line.time)}
                className={`relative block w-full ${centered ? 'text-center' : 'text-left'} transition-all duration-300 cursor-pointer ${
                  centered ? 'px-4' : 'pl-3.5'
                } ${isActive ? 'opacity-100' : 'text-white/45 hover:text-white/80'}`}
              >
                {isActive && !centered && (
                  <span
                    aria-hidden="true"
                    className={`lyric-bar-pulse absolute left-0 top-1 bottom-1 w-1 rounded-full bg-gradient-to-b from-emerald-400 via-teal-300 to-violet-500 ${
                      isPlaying ? '' : 'opacity-65'
                    }`}
                  />
                )}
                <div
                  className={`font-display leading-snug transition-all duration-300 ${
                    isActive
                      ? 'lyric-active-glow text-2xl sm:text-3xl font-bold'
                      : 'text-lg sm:text-xl font-medium'
                  }`}
                >
                  {primaryText}
                </div>
                {secondaryText && (
                  <div
                    className={`text-sm sm:text-[15px] mt-1 leading-snug transition-colors ${
                      isActive
                        ? 'text-emerald-300/95 font-medium drop-shadow-[0_0_8px_rgba(16,185,129,0.45)]'
                        : 'text-white/40'
                    }`}
                  >
                    {secondaryText}
                  </div>
                )}
                {showNativeLine && (
                  <div
                    className={`text-xs sm:text-[13px] mt-0.5 leading-snug ${
                      isActive ? 'text-white/70 font-medium' : 'text-white/35'
                    }`}
                  >
                    {line.text}
                  </div>
                )}
              </button>
            );
          })
        )}
        {!hasAnyTranslation && displayMode === 'english' && !lyricsEnriching && (
          <p className="text-[11px] text-white/45 italic pt-2">
            {lyricsRateLimited
              ? 'Translation quota reached temporarily. Showing original synced lyrics — try again shortly.'
              : 'Showing original synced lyrics while English meaning finishes loading.'}
          </p>
        )}
      </div>
    </div>
  );

  const isSpotlight = uiStyle === 'lyrics_spotlight';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Now Playing: ${displayTitle}`}
      className="fixed inset-0 z-50 bg-[#07090E] text-white flex flex-col overflow-hidden"
    >
      {/* Ambient Blurred Canvas Backdrop */}
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none">
        <img
          src={track.coverImage}
          alt=""
          className={`w-full h-full object-cover blur-[72px] opacity-35 ${
            audioSettings.canvasEnabled && isPlaying ? 'animate-canvas-drift' : ''
          }`}
        />
        <div
          className={`absolute inset-0 ${
            uiStyle === 'mood_aura'
              ? 'bg-gradient-to-b from-slate-900/55 via-violet-950/65 to-[#07090E]/92'
              : 'bg-gradient-to-b from-[#07090E]/55 via-[#07090E]/75 to-[#07090E]/95'
          }`}
        />
      </div>

      {/* Top Bar */}
      <header className="relative z-20 flex items-center justify-between px-5 sm:px-8 pt-5 pb-3 gap-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Collapse player"
          className="min-w-[44px] min-h-[44px] rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
        >
          <ChevronDown className="w-5 h-5" />
        </button>

        <div className="inline-flex items-center p-1 rounded-full bg-white/10 backdrop-blur-md">
          <button
            type="button"
            onClick={() => onChangeTab('art')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              initialTab === 'art' && !isSpotlight ? 'bg-white text-[#07090E]' : 'text-white/80 hover:text-white'
            }`}
          >
            Player
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('lyrics')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              initialTab === 'lyrics' || isSpotlight ? 'bg-white text-[#07090E]' : 'text-white/80 hover:text-white'
            }`}
          >
            Lyrics
          </button>
        </div>

        <div className="flex items-center gap-2 relative">
          <button
            type="button"
            onClick={() => setShowStylePicker((v) => !v)}
            aria-label="Change Now Playing UI theme"
            aria-expanded={showStylePicker}
            className="min-w-[40px] min-h-[40px] px-2.5 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer"
          >
            <LayoutGrid className="w-4 h-4" />
            <span className="hidden sm:inline">UI</span>
          </button>
          {showStylePicker && (
            <div className="absolute right-0 top-12 w-72 max-h-80 overflow-y-auto rounded-2xl bg-[#10141f]/98 backdrop-blur-xl border border-white/15 shadow-2xl p-2 z-50 space-y-1">
              <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Player UI Style (10+ Concepts)
              </div>
              {PLAYER_UI_STYLES.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onUpdateAudioSettings({ playerUiStyle: opt.id });
                    setShowStylePicker(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-colors flex items-center gap-2.5 cursor-pointer ${
                    uiStyle === opt.id
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                      : 'hover:bg-white/[0.08] text-slate-200'
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-md shrink-0"
                    style={{ background: `linear-gradient(135deg, ${opt.accent[0]}, ${opt.accent[1]})` }}
                  />
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{opt.name}</div>
                    <div className="text-[10px] text-slate-400 truncate">{opt.tagline}</div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {onOpenTranslate && (
            <button
              type="button"
              onClick={onOpenTranslate}
              aria-label="Open Live Voice Translator"
              title="Live Voice Translator"
              className="min-w-[40px] min-h-[40px] rounded-full bg-white/10 hover:bg-emerald-500/25 hover:text-emerald-300 flex items-center justify-center cursor-pointer transition-colors"
            >
              <Languages className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenShare}
            aria-label="Share song card"
            className="min-w-[40px] min-h-[40px] rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 min-h-0 max-w-6xl w-full mx-auto px-6 py-4 overflow-hidden flex items-center">
        {isSpotlight ? (
          lyricsBlock(true)
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center w-full h-full min-h-0">
            {/* Left: Selected Player UI Concept */}
            <div className={`flex flex-col items-center justify-center gap-5 ${initialTab === 'lyrics' ? 'hidden lg:flex' : 'flex'}`}>
              {uiStyle === 'classic' ? (
                <>
                  <div className="w-full max-w-[460px] aspect-[4/3] relative rounded-3xl overflow-hidden shadow-2xl shadow-black/60 border border-white/15">
                    <AlbumCover
                      src={track.coverImage}
                      videoId={track.youtubeVideoId}
                      alt={displayTitle}
                      palette={track.palette}
                      sizeClass="w-full h-full"
                      roundedClass="rounded-3xl"
                      fit="contain"
                      priority
                    />
                  </div>
                  <canvas
                    ref={canvasRef}
                    width={360}
                    height={42}
                    aria-label="Live audio spectrum visualizer"
                    className="w-full max-w-[360px] h-10 opacity-90"
                  />
                </>
              ) : (
                <PlayerUiStage
                  style={uiStyle}
                  track={track}
                  isPlaying={isPlaying}
                  currentTime={currentTime}
                  duration={duration}
                  audioSettings={audioSettings}
                  onUpdateAudioSettings={onUpdateAudioSettings}
                  onSeek={onSeek}
                />
              )}
            </div>

            {/* Right: Synced Scrolling Lyrics */}
            <div className={`h-full min-h-0 flex flex-col justify-center ${initialTab === 'art' ? 'hidden lg:flex' : 'flex'}`}>
              {lyricsBlock(false)}
            </div>
          </div>
        )}
      </main>

      {/* Bottom Controls Dock */}
      <footer className="relative z-10 shrink-0 max-w-4xl w-full mx-auto px-6 pb-7 pt-2 space-y-3.5">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-xl sm:text-2xl font-bold truncate">{displayTitle}</h2>
            </div>
            <p className="text-sm text-white/70 truncate">
              {track.artistName} · {track.albumTitle} · {track.youtubeVideoId ? 'YouTube HD' : qualityTier.bitrateLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleLike}
            aria-label={isLiked ? 'Unlike song' : 'Like song'}
            className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center cursor-pointer ${
              isLiked ? 'text-emerald-400 bg-emerald-500/15' : 'text-white/70 hover:bg-white/10'
            }`}
          >
            <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Seekbar */}
        <div className="space-y-1">
          <div className="relative h-5 flex items-center">
            <div className="w-full h-1.5 rounded-full bg-white/20 overflow-hidden">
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
              aria-label="Full player seek bar"
              onChange={(e) => onSeek(Number(e.target.value))}
              className="moni-range absolute inset-0 w-full"
            />
          </div>
          <div className="flex items-center justify-between text-xs tabular-nums text-white/60">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Transport Controls */}
        <div className="flex items-center justify-center gap-5 sm:gap-7">
          <button
            type="button"
            onClick={onCycleShuffle}
            aria-label="Toggle shuffle or smart shuffle"
            className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center cursor-pointer ${
              smartShuffle
                ? 'text-violet-300 bg-violet-500/20'
                : shuffle
                  ? 'text-emerald-400'
                  : 'text-white/65 hover:text-white'
            }`}
          >
            {smartShuffle ? <Sparkles className="w-5 h-5" /> : <Shuffle className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous track"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white hover:bg-white/10 cursor-pointer"
          >
            <SkipBack className="w-6 h-6 fill-current" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-16 h-16 rounded-full bg-gradient-to-r from-emerald-400 to-violet-500 text-[#07090E] flex items-center justify-center shadow-xl shadow-emerald-950/50 active:scale-95 transition-transform cursor-pointer"
          >
            {isPlaying ? <Pause className="w-7 h-7 fill-current" /> : <Play className="w-7 h-7 fill-current ml-1" />}
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next track"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white hover:bg-white/10 cursor-pointer"
          >
            <SkipForward className="w-6 h-6 fill-current" />
          </button>
          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label={`Repeat mode: ${repeat}`}
            className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center cursor-pointer ${
              repeat !== 'off' ? 'text-emerald-400' : 'text-white/65 hover:text-white'
            }`}
          >
            {repeat === 'one' ? <Repeat1 className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
          </button>
        </div>

        {/* Utility Row */}
        <div className="flex items-center justify-around pt-1 text-white/75">
          <button
            type="button"
            onClick={onOpenEq}
            className="flex flex-col items-center gap-1 text-[11px] hover:text-emerald-300 cursor-pointer"
          >
            <Sliders className="w-4 h-4" />
            <span>EQ</span>
          </button>
          <button
            type="button"
            onClick={onOpenQueue}
            className="flex flex-col items-center gap-1 text-[11px] hover:text-emerald-300 cursor-pointer"
          >
            <ListMusic className="w-4 h-4" />
            <span>Queue</span>
          </button>
          <button
            type="button"
            onClick={onOpenSleepTimer}
            className="flex flex-col items-center gap-1 text-[11px] hover:text-emerald-300 cursor-pointer"
          >
            <Clock className="w-4 h-4" />
            <span>{sleepLabel || 'Timer'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenConnect}
            className="flex flex-col items-center gap-1 text-[11px] hover:text-emerald-300 cursor-pointer"
          >
            <Cast className="w-4 h-4" />
            <span>Connect</span>
          </button>
          <button
            type="button"
            onClick={onOpenDrivingMode}
            className="flex flex-col items-center gap-1 text-[11px] hover:text-emerald-300 cursor-pointer"
          >
            <Car className="w-4 h-4" />
            <span>Drive</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
