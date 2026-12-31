import type { AudioQualityId, AudioSettings, Track } from '../types/music';
import { EQ_BANDS, getAudioQualityTier } from './musicLogic';

/**
 * MoniAudioEngine — Local file HTML5 <audio> playback engine with 5-band parametric EQ.
 * Synthesized BGM/fake beat generation has been completely removed: all online music
 * streams exclusively through the official YouTube IFrame Player API.
 */
class MoniAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private qualityFilter: BiquadFilterNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private analyser: AnalyserNode | null = null;
  private localAudioEl: HTMLAudioElement | null = null;
  private localSource: MediaElementAudioSourceNode | null = null;

  private activeTrack: Track | null = null;
  private isPlaying = false;
  private currentTime = 0;
  private volume = 0.78;
  private muted = false;
  private currentSettings: AudioSettings | null = null;

  public onTimeUpdate?: (timeSec: number, durationSec: number) => void;
  public onTrackEnded?: () => void;
  public onStreamError?: (message: string) => void;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();

    const eqFilters = EQ_BANDS.map((band, idx) => {
      const f = ctx.createBiquadFilter();
      f.type = idx === 0 ? 'lowshelf' : idx === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking';
      f.frequency.value = band.hz;
      f.Q.value = idx === 0 || idx === EQ_BANDS.length - 1 ? 0.85 : 1.0;
      f.gain.value = 0;
      return f;
    });

    const qualityFilter = ctx.createBiquadFilter();
    qualityFilter.type = 'lowpass';
    qualityFilter.frequency.value = 22050;
    qualityFilter.Q.value = 0.5;

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.muted ? 0 : this.volume;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.78;

    for (let i = 0; i < eqFilters.length - 1; i++) {
      eqFilters[i].connect(eqFilters[i + 1]);
    }
    eqFilters[eqFilters.length - 1].connect(qualityFilter);
    qualityFilter.connect(masterGain);
    masterGain.connect(analyser);
    analyser.connect(ctx.destination);

    this.ctx = ctx;
    this.eqFilters = eqFilters;
    this.qualityFilter = qualityFilter;
    this.masterGain = masterGain;
    this.analyser = analyser;

    if (this.currentSettings) {
      this.applySettings(this.currentSettings);
    }
    return ctx;
  }

  public applySettings(settings: AudioSettings): void {
    this.currentSettings = settings;
    if (!this.ctx || !this.qualityFilter) return;

    const effectiveQualityId: AudioQualityId = settings.dataSaver
      ? 'low'
      : settings.connectionType === 'wifi'
        ? settings.wifiQuality
        : settings.mobileQuality;

    const tier = getAudioQualityTier(effectiveQualityId);
    const now = this.ctx.currentTime;
    this.qualityFilter.frequency.setTargetAtTime(tier.lowpassHz, now, 0.04);

    this.eqFilters.forEach((filter, idx) => {
      const rawGain = settings.eqEnabled ? Number(settings.eqGains[idx] || 0) : 0;
      const clamped = Math.max(-12, Math.min(12, rawGain));
      filter.gain.cancelScheduledValues(now);
      filter.gain.setTargetAtTime(clamped, now, 0.02);
    });
  }

  /** No-op retained for EQ modal compatibility (never generates fake synth BGM). */
  public toggleEqAudition(_start: boolean): void {
    // Intentionally silent — EQ applies directly to real uploaded local audio files.
  }

  public isEqAuditioning(): boolean {
    return false;
  }

  public setVolume(volume: number, muted = false): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
    if (this.localAudioEl) {
      this.localAudioEl.muted = muted;
      this.localAudioEl.volume = this.localSource ? 1 : this.volume;
    }
  }

  public loadAndPlay(track: Track, startTimeSec = 0, _crossfadeSeconds = 0): void {
    this.activeTrack = track;
    this.currentTime = startTimeSec;

    if (track.isLocal && track.localUrl) {
      this.isPlaying = true;
      this.updateMediaSession(track, true);
      this.startLocalAudio(track.localUrl, startTimeSec);
      return;
    }

    // Never play synthesized BGM for non-local tracks
    this.pause();
  }

  public pause(): void {
    this.isPlaying = false;
    if (this.localAudioEl) {
      this.localAudioEl.pause();
    }
    if (this.activeTrack) {
      this.updateMediaSession(this.activeTrack, false);
    }
  }

  public resume(): void {
    if (!this.activeTrack || !this.activeTrack.isLocal || !this.activeTrack.localUrl) return;
    if (this.isPlaying) return;
    this.loadAndPlay(this.activeTrack, this.currentTime, 0);
  }

  public seek(timeSec: number): void {
    if (!this.activeTrack || !this.activeTrack.isLocal) return;
    const clamped = Math.max(0, Math.min(timeSec, this.activeTrack.duration));
    this.currentTime = clamped;
    if (this.localAudioEl) {
      this.localAudioEl.currentTime = clamped;
    }
    this.onTimeUpdate?.(clamped, this.activeTrack.duration);
  }

  public getFrequencyData(): Uint8Array | null {
    if (!this.analyser || !this.isPlaying) return null;
    const data = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(data);
    return data;
  }

  public bindMediaSessionHandlers(handlers: {
    onPlay: () => void;
    onPause: () => void;
    onPrev: () => void;
    onNext: () => void;
    onSeekTo: (time: number) => void;
  }): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', handlers.onPlay);
      navigator.mediaSession.setActionHandler('pause', handlers.onPause);
      navigator.mediaSession.setActionHandler('previoustrack', handlers.onPrev);
      navigator.mediaSession.setActionHandler('nexttrack', handlers.onNext);
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') handlers.onSeekTo(details.seekTime);
      });
    } catch {
      // Browser may reject unsupported action handlers
    }
  }

  public updateMediaSession(track: Track, playing: boolean): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artistName,
        album: track.albumTitle,
        artwork: [{ src: track.coverImage, sizes: '512x512', type: 'image/jpeg' }],
      });
      navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
    } catch {
      // Ignore unsupported MediaMetadata environments
    }
  }

  private startLocalAudio(url: string, startTimeSec: number): void {
    const ctx = this.ensureContext();
    if (!this.localAudioEl) {
      this.localAudioEl = new Audio();
      this.localAudioEl.preload = 'auto';
      this.localAudioEl.ontimeupdate = () => {
        if (!this.activeTrack || !this.localAudioEl) return;
        this.currentTime = this.localAudioEl.currentTime;
        const dur =
          Number.isFinite(this.localAudioEl.duration) && this.localAudioEl.duration > 0
            ? this.localAudioEl.duration
            : this.activeTrack.duration;
        this.onTimeUpdate?.(this.currentTime, dur);
      };
      this.localAudioEl.onended = () => {
        this.isPlaying = false;
        this.onTrackEnded?.();
      };
      this.localAudioEl.onerror = () => {
        this.isPlaying = false;
        this.onStreamError?.('Could not play this local audio file.');
      };
    }

    if (ctx && this.eqFilters[0] && !this.localSource) {
      try {
        this.localSource = ctx.createMediaElementSource(this.localAudioEl);
        this.localSource.connect(this.eqFilters[0]);
      } catch {
        // Fallback: audio element plays directly
      }
    }

    if (this.localAudioEl.src !== url) {
      this.localAudioEl.src = url;
      this.localAudioEl.load();
    }
    this.localAudioEl.muted = this.muted;
    this.localAudioEl.volume = this.localSource ? 1 : this.volume;
    if (startTimeSec > 0) {
      try {
        this.localAudioEl.currentTime = startTimeSec;
      } catch {
        // Will seek once metadata loads
      }
    }
    void this.localAudioEl.play().catch(() => {
      // Autoplay policies may block until next user gesture
    });
  }
}

export const audioEngine = new MoniAudioEngine();
