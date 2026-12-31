import { useMemo, useState } from 'react';
import { AudioLines, Disc3, Volume2, VolumeX } from 'lucide-react';
import { EQ_BANDS, EQ_PRESETS, computeEqResponseDb, formatTime } from '../utils/musicLogic';
import { ART } from '../data/catalog';
import type { AudioSettings, PlayerUiStyle, Track } from '../types/music';
import { AlbumCover } from './Artwork';
import { cleanSongTitle } from '../utils/mediaHelpers';

interface EqCurveSvgProps {
  gains: number[];
  enabled: boolean;
  height?: number;
}

export function EqResponseCurve({ gains, enabled, height = 110 }: EqCurveSvgProps) {
  const width = 420;
  const effectiveGains = enabled ? gains : [0, 0, 0, 0, 0];

  const pathData = useMemo(() => {
    const pts: string[] = [];
    const steps = 60;
    const minLog = Math.log10(30);
    const maxLog = Math.log10(18000);
    for (let i = 0; i <= steps; i++) {
      const logF = minLog + (i / steps) * (maxLog - minLog);
      const freq = Math.pow(10, logF);
      const db = computeEqResponseDb(effectiveGains, freq);
      const x = (i / steps) * width;
      const y = height / 2 - (db / 14) * (height * 0.42);
      pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [effectiveGains, height]);

  const fillData = `${pathData} L${width},${height} L0,${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full rounded-2xl bg-slate-950/60 border border-white/10 overflow-hidden"
      style={{ height }}
      aria-label="Live EQ frequency response curve"
    >
      <defs>
        <linearGradient id="eqCurveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="50%" stopColor="#2dd4bf" />
          <stop offset="100%" stopColor="#8b5cf6" />
        </linearGradient>
        <linearGradient id="eqFillGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {/* Horizontal 0dB baseline + guide lines */}
      <line x1={0} y1={height / 2} x2={width} y2={height / 2} stroke="rgba(255,255,255,0.18)" strokeDasharray="4 4" />
      <line x1={0} y1={height * 0.25} x2={width} y2={height * 0.25} stroke="rgba(255,255,255,0.06)" />
      <line x1={0} y1={height * 0.75} x2={width} y2={height * 0.75} stroke="rgba(255,255,255,0.06)" />
      <path d={fillData} fill="url(#eqFillGrad)" />
      <path d={pathData} fill="none" stroke="url(#eqCurveGrad)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

interface PlayerStageProps {
  style: Exclude<PlayerUiStyle, 'classic' | 'lyrics_spotlight'>;
  track: Track;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  audioSettings: AudioSettings;
  onUpdateAudioSettings: (patch: Partial<AudioSettings>) => void;
  onSeek: (time: number) => void;
}

export function PlayerUiStage({
  style,
  track,
  isPlaying,
  currentTime,
  duration,
  audioSettings,
  onUpdateAudioSettings,
  onSeek,
}: PlayerStageProps) {
  const [rpm45, setRpm45] = useState(false);
  const [stems, setStems] = useState({ vocals: 85, drums: 72, bass: 78, synth: 68 });
  const [stemMuted, setStemMuted] = useState({ vocals: false, drums: false, bass: false, synth: false });
  const [crossfade, setCrossfade] = useState(0.5);
  const [spatialMode, setSpatialMode] = useState<'center' | 'wide' | 'surround'>('wide');

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  // Map interactive stem faders directly to real 5-band EQ curve!
  const applyStemToEq = (nextStems: typeof stems, nextMuted: typeof stemMuted) => {
    const bass = nextMuted.bass ? -12 : Math.round(((nextStems.bass - 50) / 50) * 10);
    const drums = nextMuted.drums ? -10 : Math.round(((nextStems.drums - 50) / 50) * 8);
    const vocals = nextMuted.vocals ? -12 : Math.round(((nextStems.vocals - 50) / 50) * 10);
    const synth = nextMuted.synth ? -10 : Math.round(((nextStems.synth - 50) / 50) * 10);
    onUpdateAudioSettings({
      eqEnabled: true,
      eqPresetId: 'custom',
      eqGains: [bass, Math.round((bass + drums) / 2), vocals, Math.round((vocals + synth) / 2), synth],
    });
  };

  if (style === 'turntable') {
    return (
      <div className="flex flex-col items-center justify-center gap-5 w-full">
        <div className="relative w-[270px] h-[270px] sm:w-[320px] sm:h-[320px] flex items-center justify-center">
          {/* Spinning Vinyl Record */}
          <div
            className={`w-full h-full rounded-full bg-[radial-gradient(circle_at_center,#111_26%,#09090b_27%,#18181b_40%,#09090b_41%,#1c1c21_62%,#0a0a0f_63%,#1f1f26_82%,#050507_100%)] border border-white/15 shadow-2xl flex items-center justify-center ${
              isPlaying ? (rpm45 ? 'animate-vinyl-spin-fast' : 'animate-vinyl-spin') : ''
            }`}
          >
            <div className="w-[44%] h-[44%] rounded-full overflow-hidden border-4 border-zinc-900 shadow-inner">
              <AlbumCover src={track.coverImage} videoId={track.youtubeVideoId} alt={cleanSongTitle(track.title)} palette={track.palette} sizeClass="w-full h-full" roundedClass="rounded-full" />
            </div>
            <div className="absolute w-3.5 h-3.5 rounded-full bg-[#090B10] border border-white/40" />
          </div>
          {/* Tonearm */}
          <div
            aria-hidden="true"
            className={`absolute -top-2 right-2 w-24 h-2 origin-top-right rounded-full bg-gradient-to-l from-slate-300 via-slate-100 to-emerald-400 shadow-lg transition-transform duration-700 ${
              isPlaying ? 'rotate-[26deg]' : 'rotate-[4deg]'
            }`}
          />
        </div>
        <div className="flex items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() => setRpm45((v) => !v)}
            className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 font-mono cursor-pointer"
          >
            {rpm45 ? '45 RPM' : '33 RPM'}
          </button>
          <span className="text-emerald-300 font-medium inline-flex items-center gap-1">
            <Disc3 className="w-3.5 h-3.5" /> Analog Vinyl Mode
          </span>
        </div>
      </div>
    );
  }

  if (style === 'spatial_orb') {
    return (
      <div className="flex flex-col items-center justify-center gap-6 w-full py-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[11px] font-semibold tracking-wide text-cyan-200">
          <AudioLines className="w-3.5 h-3.5" />
          <span>Spatial Audio · HD Stream</span>
        </div>
        <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center">
          <div
            aria-hidden="true"
            className={`absolute inset-4 rounded-full border border-cyan-300/45 ${isPlaying ? 'animate-spatial-ring' : ''}`}
          />
          <div
            aria-hidden="true"
            className={`absolute inset-4 rounded-full border border-violet-300/40 ${isPlaying ? 'animate-spatial-ring-delay' : ''}`}
          />
          <div
            className={`relative w-44 h-44 sm:w-52 sm:h-52 rounded-full p-1 shadow-[0_0_80px_rgba(56,189,248,0.45)] ${
              isPlaying ? 'animate-aura-wave' : ''
            }`}
            style={{
              background: 'conic-gradient(from 40deg, #22d3ee, #a855f7, #f472b6, #34d399, #22d3ee)',
            }}
          >
            <div className="w-full h-full rounded-full overflow-hidden bg-slate-950/35 backdrop-blur-xl flex items-center justify-center p-2">
              <AlbumCover src={track.coverImage} videoId={track.youtubeVideoId} alt={cleanSongTitle(track.title)} palette={track.palette} sizeClass="w-full h-full opacity-90" roundedClass="rounded-full" />
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {(['center', 'wide', 'surround'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setSpatialMode(m);
                const gains: [number, number, number, number, number] =
                  m === 'center' ? [0, 2, 4, 2, 0] : m === 'wide' ? [3, 0, -1, 4, 6] : [6, 2, -2, 5, 8];
                onUpdateAudioSettings({ eqEnabled: true, eqPresetId: 'custom', eqGains: gains });
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold capitalize cursor-pointer transition-colors ${
                spatialMode === m ? 'bg-cyan-400 text-[#07090E]' : 'bg-white/10 text-white/75 hover:bg-white/20'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (style === 'radial_wave') {
    const bars = 48;
    return (
      <div className="flex flex-col items-center justify-center gap-4 w-full">
        <div className="relative w-[290px] h-[290px] sm:w-[340px] sm:h-[340px] flex items-center justify-center">
          <svg viewBox="0 0 320 320" className="absolute inset-0 w-full h-full" aria-hidden="true">
            <circle cx="160" cy="160" r="118" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="4" />
            <circle
              cx="160"
              cy="160"
              r="118"
              fill="none"
              stroke="url(#radialProg)"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={`${2 * Math.PI * 118}`}
              strokeDashoffset={`${2 * Math.PI * 118 * (1 - progressPct / 100)}`}
              transform="rotate(-90 160 160)"
            />
            <defs>
              <linearGradient id="radialProg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#10b981" />
                <stop offset="100%" stopColor="#8b5cf6" />
              </linearGradient>
            </defs>
            {Array.from({ length: bars }).map((_, i) => {
              const angle = (i / bars) * Math.PI * 2 - Math.PI / 2;
              const amp = isPlaying ? 10 + 18 * Math.abs(Math.sin(currentTime * 3 + i * 0.65)) : 8;
              const x1 = 160 + Math.cos(angle) * 126;
              const y1 = 160 + Math.sin(angle) * 126;
              const x2 = 160 + Math.cos(angle) * (126 + amp);
              const y2 = 160 + Math.sin(angle) * (126 + amp);
              return (
                <line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={i / bars <= progressPct / 100 ? '#34d399' : '#a78bfa'}
                  strokeWidth="3"
                  strokeLinecap="round"
                  opacity={i / bars <= progressPct / 100 ? 0.95 : 0.45}
                />
              );
            })}
          </svg>
          <div className="w-[196px] h-[196px] sm:w-[228px] sm:h-[228px] rounded-full overflow-hidden shadow-2xl border-4 border-white/15">
            <AlbumCover src={track.coverImage} videoId={track.youtubeVideoId} alt={cleanSongTitle(track.title)} palette={track.palette} sizeClass="w-full h-full" roundedClass="rounded-full" />
          </div>
        </div>
      </div>
    );
  }

  if (style === 'mood_aura') {
    return (
      <div className="relative w-full max-w-[360px] h-[340px] sm:h-[380px] rounded-[2.2rem] overflow-hidden border border-white/25 shadow-2xl flex flex-col items-center justify-end p-6">
        <div
          aria-hidden="true"
          className={`absolute -inset-12 ${isPlaying ? 'animate-aura-wave' : ''}`}
          style={{
            background:
              'radial-gradient(circle at 25% 25%, rgba(251,207,232,0.85), transparent 55%), radial-gradient(circle at 75% 30%, rgba(196,181,253,0.9), transparent 52%), radial-gradient(circle at 40% 75%, rgba(167,243,208,0.8), transparent 56%), radial-gradient(circle at 80% 80%, rgba(254,215,170,0.85), transparent 50%), linear-gradient(135deg, #f8fafc 0%, #ede9fe 50%, #e0f2fe 100%)',
          }}
        />
        <div className="relative z-10 w-44 aspect-[4/3] rounded-3xl overflow-hidden shadow-xl border border-white/60 mb-auto mt-10">
          <AlbumCover src={track.coverImage} videoId={track.youtubeVideoId} alt={cleanSongTitle(track.title)} palette={track.palette} sizeClass="w-full h-full" roundedClass="rounded-3xl" />
        </div>
        <div className="relative z-10 px-4 py-2 rounded-full bg-white/80 backdrop-blur-xl text-slate-900 text-xs font-semibold shadow-lg border border-white/70">
          {track.mood.charAt(0).toUpperCase() + track.mood.slice(1)} · {track.synth.bpm} BPM · HD Audio
        </div>
      </div>
    );
  }

  if (style === 'stem_mixer') {
    const stemItems: { key: keyof typeof stems; label: string; color: string }[] = [
      { key: 'vocals', label: 'Vocals', color: 'accent-emerald-400' },
      { key: 'drums', label: 'Drums', color: 'accent-violet-400' },
      { key: 'bass', label: 'Bass', color: 'accent-cyan-400' },
      { key: 'synth', label: 'Synth', color: 'accent-pink-400' },
    ];
    return (
      <div className="w-full max-w-sm rounded-3xl bg-white/[0.06] backdrop-blur-xl border border-white/15 p-5 space-y-5">
        <div className="flex items-center gap-3">
          <AlbumCover src={track.coverImage} videoId={track.youtubeVideoId} alt={cleanSongTitle(track.title)} palette={track.palette} sizeClass="h-12" roundedClass="rounded-xl" />
          <div className="min-w-0">
            <div className="font-display font-bold text-sm truncate">{cleanSongTitle(track.title)}</div>
            <div className="text-[11px] text-emerald-300">Interactive Stem Mixer (Live EQ)</div>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-3">
          {stemItems.map((s) => (
            <div key={s.key} className="flex flex-col items-center gap-2.5">
              <span className="text-[10px] font-mono tabular-nums text-white/75">
                {stemMuted[s.key] ? 'MUTE' : `${stems[s.key]}%`}
              </span>
              <input
                type="range"
                min={0}
                max={100}
                aria-label={`${s.label} stem level`}
                value={stems[s.key]}
                onChange={(e) => {
                  const next = { ...stems, [s.key]: Number(e.target.value) };
                  setStems(next);
                  applyStemToEq(next, stemMuted);
                }}
                className={`eq-slider ${s.color}`}
              />
              <span className="text-xs font-semibold">{s.label}</span>
              <button
                type="button"
                onClick={() => {
                  const nextM = { ...stemMuted, [s.key]: !stemMuted[s.key] };
                  setStemMuted(nextM);
                  applyStemToEq(stems, nextM);
                }}
                aria-label={`Mute ${s.label}`}
                className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                  stemMuted[s.key] ? 'bg-rose-500/25 text-rose-300' : 'bg-white/10 text-white/75 hover:bg-white/20'
                }`}
              >
                {stemMuted[s.key] ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (style === 'dual_deck') {
    return (
      <div className="w-full max-w-md rounded-3xl bg-white/[0.06] backdrop-blur-xl border border-white/15 p-5 space-y-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-cyan-300">Deck A · Active</span>
          <span className="px-2.5 py-1 rounded-full bg-violet-500/25 text-violet-200 font-mono text-[11px] font-bold">
            {track.synth.bpm} BPM SYNC
          </span>
          <span className="text-xs font-semibold text-violet-300">Deck B · Ready</span>
        </div>
        <div className="space-y-2.5">
          <div className="h-12 rounded-xl bg-slate-950/60 border border-cyan-400/25 flex items-center gap-[2px] px-2 overflow-hidden">
            {Array.from({ length: 42 }).map((_, i) => (
              <span
                key={i}
                className="flex-1 rounded-full bg-gradient-to-t from-emerald-400 to-cyan-300"
                style={{
                  height: `${24 + 62 * Math.abs(Math.sin((currentTime * 1.4 + i) * 0.45))}%`,
                  opacity: i / 42 <= progressPct / 100 ? 1 : 0.35,
                }}
              />
            ))}
          </div>
          <div className="h-12 rounded-xl bg-slate-950/60 border border-violet-400/25 flex items-center gap-[2px] px-2 overflow-hidden">
            {Array.from({ length: 42 }).map((_, i) => (
              <span
                key={i}
                className="flex-1 rounded-full bg-gradient-to-t from-violet-500 to-pink-400"
                style={{ height: `${20 + 58 * Math.abs(Math.cos(i * 0.38))}%`, opacity: 0.55 }}
              />
            ))}
          </div>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-white/60">
            <span>Deck A</span>
            <span>Crossfader</span>
            <span>Deck B</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={crossfade}
            aria-label="DJ Crossfader"
            onChange={(e) => setCrossfade(Number(e.target.value))}
            className="w-full accent-violet-400 cursor-pointer"
          />
          <button
            type="button"
            onClick={() => onSeek(Math.max(0, currentTime - 5))}
            className="text-[11px] text-emerald-300 hover:underline cursor-pointer"
          >
            Jump Back 5s ({formatTime(currentTime)})
          </button>
        </div>
      </div>
    );
  }

  if (style === 'glass_card') {
    return (
      <div className="p-5 sm:p-6 rounded-[2.2rem] bg-white/12 backdrop-blur-2xl border border-white/25 shadow-[0_24px_80px_rgba(0,0,0,0.45)] flex flex-col items-center gap-4 max-w-[340px] w-full">
        <AlbumCover src={track.coverImage} videoId={track.youtubeVideoId} alt={cleanSongTitle(track.title)} palette={track.palette} sizeClass="w-full aspect-[4/3]" roundedClass="rounded-2xl shadow-xl" />
        <div className="text-center space-y-1 w-full">
          <div className="font-display text-lg font-bold truncate">{cleanSongTitle(track.title)}</div>
          <div className="text-xs text-white/75 truncate">{track.artistName}</div>
          <div className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300 pt-1">
            <AudioLines className="w-3 h-3" /> {track.youtubeVideoId ? 'YouTube HD Stream' : 'HD Audio'}
          </div>
        </div>
      </div>
    );
  }

  if (style === 'parametric_eq') {
    return (
      <div className="w-full max-w-md rounded-3xl bg-white/[0.06] backdrop-blur-xl border border-white/15 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-emerald-300">Audiophile Parametric EQ</span>
          <span className="font-mono text-[10px] text-white/70">Studio EQ · Live Curve</span>
        </div>
        <EqResponseCurve gains={audioSettings.eqGains} enabled={audioSettings.eqEnabled} height={110} />
        <div className="flex flex-wrap gap-1.5">
          {EQ_PRESETS.slice(0, 5).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() =>
                onUpdateAudioSettings({
                  eqEnabled: true,
                  eqPresetId: p.id,
                  eqGains: [...p.gains] as [number, number, number, number, number],
                })
              }
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                audioSettings.eqPresetId === p.id ? 'bg-emerald-400 text-[#090B10]' : 'bg-white/10 text-white/80'
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-5 gap-2">
          {EQ_BANDS.map((band, idx) => (
            <div key={band.hz} className="flex flex-col items-center gap-1">
              <span className="text-[10px] font-mono text-emerald-300">
                {audioSettings.eqGains[idx] > 0 ? `+${audioSettings.eqGains[idx]}` : audioSettings.eqGains[idx]}
              </span>
              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                aria-label={`${band.label} band`}
                value={audioSettings.eqGains[idx]}
                onChange={(e) => {
                  const next = [...audioSettings.eqGains] as [number, number, number, number, number];
                  next[idx] = Number(e.target.value);
                  onUpdateAudioSettings({ eqEnabled: true, eqPresetId: 'custom', eqGains: next });
                }}
                className="eq-slider h-[105px]"
              />
              <span className="text-[10px] text-white/65">{band.label}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // concert_stage
  return (
    <div className="relative w-full max-w-md h-[340px] sm:h-[380px] rounded-3xl overflow-hidden border border-white/15 shadow-2xl flex items-end p-4">
      <img
        src={ART.heroStage}
        alt="Live concert stage backdrop"
        className={`absolute inset-0 w-full h-full object-cover ${isPlaying ? 'animate-canvas-drift' : ''}`}
      />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
      <div className="relative z-10 w-full flex items-center gap-3 p-3.5 rounded-2xl bg-black/55 backdrop-blur-xl border border-white/15">
        <AlbumCover src={track.coverImage} videoId={track.youtubeVideoId} alt={cleanSongTitle(track.title)} palette={track.palette} sizeClass="h-14" roundedClass="rounded-xl" />
        <div className="min-w-0 flex-1">
          <div className="font-display font-bold text-sm truncate">{cleanSongTitle(track.title)}</div>
          <div className="text-xs text-white/75 truncate">{track.artistName}</div>
          <div className="text-[10px] text-emerald-300 mt-0.5">Live Stage View · HD Stream</div>
        </div>
      </div>
    </div>
  );
}
