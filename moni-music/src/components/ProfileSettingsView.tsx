import {
  Cast,
  Clock,
  Globe,
  Headphones,
  LogOut,
  Moon,
  Sliders,
  Sparkles,
  Sun,
  Wifi,
  Smartphone,
} from 'lucide-react';
import { getLanguageMeta } from '../data/catalog';
import { AUDIO_QUALITIES, PLAYER_UI_STYLES, estimateDataUsageMbPerHour } from '../utils/musicLogic';
import type { AudioQualityId, AudioSettings, ConnectDevice, LanguageId, UserProfile } from '../types/music';

interface ProfileSettingsViewProps {
  profile: UserProfile;
  theme: 'dark' | 'light';
  selectedLanguages: LanguageId[];
  audioSettings: AudioSettings;
  sleepLabel: string | null;
  activeDevice: ConnectDevice;
  onUpdateAudioSettings: (patch: Partial<AudioSettings>) => void;
  onToggleTheme: () => void;
  onChangeLanguages: () => void;
  onOpenEq: () => void;
  onOpenSleepTimer: () => void;
  onOpenConnect: () => void;
  onOpenWrapped: () => void;
  onToggleCloudSync: () => void;
  onSignOut: () => void;
  isCloudSignedIn?: boolean;
  onGoogleSignIn?: () => void;
}

export function ProfileSettingsView({
  profile,
  theme,
  selectedLanguages,
  audioSettings,
  sleepLabel,
  activeDevice,
  onUpdateAudioSettings,
  onToggleTheme,
  onChangeLanguages,
  onOpenEq,
  onOpenSleepTimer,
  onOpenConnect,
  onOpenWrapped,
  onToggleCloudSync,
  onSignOut,
  isCloudSignedIn = false,
  onGoogleSignIn,
}: ProfileSettingsViewProps) {
  const renderQualitySelector = (
    title: string,
    icon: React.ReactNode,
    current: AudioQualityId,
    onSelect: (id: AudioQualityId) => void
  ) => (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          {icon}
          <span>{title}</span>
        </div>
        <span className="text-xs text-slate-500 tabular-nums">
          ~{estimateDataUsageMbPerHour(current, false)} MB / hr
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2">
        {AUDIO_QUALITIES.map((tier) => {
          const active = current === tier.id;
          return (
            <button
              key={`${title}-${tier.id}`}
              type="button"
              onClick={() => onSelect(tier.id)}
              className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                active
                  ? 'bg-emerald-500/12 border-emerald-400'
                  : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/[0.07] hover:bg-slate-100 dark:hover:bg-white/[0.06]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                  {tier.label}
                </div>
                <span className={`text-xs font-mono tabular-nums ${active ? 'text-emerald-600 dark:text-emerald-300 font-semibold' : 'text-slate-500'}`}>
                  {tier.bitrateLabel}
                </span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {tier.description}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {tier.codecLabel} · {tier.bitDepthNote}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-8 max-w-4xl pb-10">
      {/* Profile Header */}
      <div className="rounded-3xl p-6 bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-emerald-500 to-violet-600 flex items-center justify-center text-white font-display text-2xl font-bold shrink-0">
            {profile.initials}
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {profile.name}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">{profile.email}</p>
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 mt-1">
              Free Forever Plan · All Lossless Tiers Unlocked
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!isCloudSignedIn && onGoogleSignIn && (
            <button
              type="button"
              onClick={onGoogleSignIn}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-[#090B10] text-xs font-semibold hover:bg-slate-100 cursor-pointer"
            >
              <span>Sign in with Google to Sync</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenWrapped}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-400/30 text-xs font-semibold cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Listening Recap</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-200 dark:bg-white/[0.07] text-slate-700 dark:text-slate-300 text-xs font-semibold hover:text-rose-500 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{isCloudSignedIn ? 'Sign Out' : 'Reset / Sign Out'}</span>
          </button>
        </div>
      </div>

      {/* Language Industry Control */}
      <section className="rounded-3xl p-6 bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Globe className="w-5 h-5 text-emerald-500" />
              <span>Music Languages</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Only artists, albums, radio stations, and mixes from these languages appear in your app.
            </p>
          </div>
          <button
            type="button"
            onClick={onChangeLanguages}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#090B10] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            Edit Languages & Artists
          </button>
        </div>
        <div className="flex flex-wrap gap-2 text-xs text-slate-700 dark:text-slate-200">
          {selectedLanguages.map((id) => (
            <span
              key={id}
              className="px-3 py-1.5 rounded-full bg-slate-100 dark:bg-white/[0.07] border border-slate-200 dark:border-white/10 font-medium"
            >
              {getLanguageMeta(id).name} · {getLanguageMeta(id).nativeName}
            </span>
          ))}
        </div>
      </section>

      {/* Audio Quality Tiers (All 5 tiers for Wi-Fi vs Mobile Data) */}
      <section className="rounded-3xl p-6 bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Headphones className="w-5 h-5 text-emerald-500" />
              <span>Audio Quality & Data Saver</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              All five tiers including Lossless FLAC / ALAC are completely free on Moni Music.
            </p>
          </div>
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-white/[0.06]">
            <button
              type="button"
              onClick={() => onUpdateAudioSettings({ connectionType: 'wifi' })}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                audioSettings.connectionType === 'wifi'
                  ? 'bg-emerald-500 text-[#090B10]'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Using Wi-Fi
            </button>
            <button
              type="button"
              onClick={() => onUpdateAudioSettings({ connectionType: 'mobile' })}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                audioSettings.connectionType === 'mobile'
                  ? 'bg-emerald-500 text-[#090B10]'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Using Mobile Data
            </button>
          </div>
        </div>

        <label className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.07] cursor-pointer">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">Data Saver Mode</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Forces Low (~24 kbps) audio stream to preserve mobile bandwidth.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={audioSettings.dataSaver}
            aria-label="Toggle Data Saver Mode"
            onClick={() => onUpdateAudioSettings({ dataSaver: !audioSettings.dataSaver })}
            className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
              audioSettings.dataSaver ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-white/15'
            }`}
          >
            <span
              className={`block w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                audioSettings.dataSaver ? 'translate-x-[22px]' : 'translate-x-[3px]'
              }`}
            />
          </button>
        </label>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {renderQualitySelector(
            'Wi-Fi Streaming',
            <Wifi className="w-4 h-4 text-emerald-500" />,
            audioSettings.wifiQuality,
            (wifiQuality) => onUpdateAudioSettings({ wifiQuality })
          )}
          {renderQualitySelector(
            'Mobile Data Streaming',
            <Smartphone className="w-4 h-4 text-violet-500" />,
            audioSettings.mobileQuality,
            (mobileQuality) => onUpdateAudioSettings({ mobileQuality })
          )}
        </div>
      </section>

      {/* Customizable Now Playing Player UI Gallery (10+ Concepts) */}
      <section className="rounded-3xl p-6 bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Now Playing Player UI
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Optional player designs — pick your favorite look for the full-screen music player anytime.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {PLAYER_UI_STYLES.map((opt) => {
            const active = (audioSettings.playerUiStyle || 'classic') === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => onUpdateAudioSettings({ playerUiStyle: opt.id })}
                className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                  active
                    ? 'bg-emerald-500/12 border-emerald-400 shadow-md shadow-emerald-950/20'
                    : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/[0.08] hover:bg-slate-100 dark:hover:bg-white/[0.07]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-10 h-10 rounded-xl shrink-0 shadow-inner border border-white/15"
                  style={{ background: `linear-gradient(135deg, ${opt.accent[0]}, ${opt.accent[1]})` }}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white flex items-center justify-between gap-1">
                    <span className="truncate">{opt.name}</span>
                    {active && <span className="text-[10px] font-bold text-emerald-500 shrink-0">Active</span>}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                    {opt.tagline}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Playback Controls, Crossfade, Gapless, Theme, Connect */}
      <section className="rounded-3xl p-6 bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.08] space-y-5">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
          Playback & Studio Controls
        </h2>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-slate-900 dark:text-white">Crossfade</span>
            <span className="font-mono text-xs tabular-nums text-emerald-500">
              {audioSettings.crossfadeSeconds === 0 ? 'Off' : `${audioSettings.crossfadeSeconds}s`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={12}
            step={1}
            aria-label="Crossfade seconds"
            value={audioSettings.crossfadeSeconds}
            onChange={(e) => onUpdateAudioSettings({ crossfadeSeconds: Number(e.target.value) })}
            className="w-full accent-emerald-500 cursor-pointer"
          />
        </div>

        <label className="flex items-center justify-between gap-4 py-2 border-t border-slate-200 dark:border-white/[0.06] cursor-pointer">
          <div>
            <div className="text-sm font-medium text-slate-900 dark:text-white">Gapless Playback</div>
            <div className="text-xs text-slate-500">Seamless transitions between consecutive album tracks</div>
          </div>
          <input
            type="checkbox"
            checked={audioSettings.gaplessPlayback}
            onChange={(e) => onUpdateAudioSettings({ gaplessPlayback: e.target.checked })}
            className="w-5 h-5 accent-emerald-500 cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-4 py-2 border-t border-slate-200 dark:border-white/[0.06] cursor-pointer">
          <div>
            <div className="text-sm font-medium text-slate-900 dark:text-white">Canvas Background Motion</div>
            <div className="text-xs text-slate-500">Subtle looping visual backdrop on Now Playing screen</div>
          </div>
          <input
            type="checkbox"
            checked={audioSettings.canvasEnabled}
            onChange={(e) => onUpdateAudioSettings({ canvasEnabled: e.target.checked })}
            className="w-5 h-5 accent-emerald-500 cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-4 py-2 border-t border-slate-200 dark:border-white/[0.06] cursor-pointer">
          <div>
            <div className="text-sm font-medium text-slate-900 dark:text-white">Cloud Library Sync</div>
            <div className="text-xs text-slate-500">Sync playlists, liked songs, and history across devices</div>
          </div>
          <input
            type="checkbox"
            checked={profile.cloudSyncEnabled}
            onChange={onToggleCloudSync}
            className="w-5 h-5 accent-emerald-500 cursor-pointer"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-200 dark:border-white/[0.06]">
          <button
            type="button"
            onClick={onOpenEq}
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.1] text-sm font-medium text-slate-900 dark:text-white cursor-pointer"
          >
            <Sliders className="w-4 h-4 text-emerald-500" />
            <span>5-Band EQ</span>
          </button>

          <button
            type="button"
            onClick={onOpenSleepTimer}
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.1] text-sm font-medium text-slate-900 dark:text-white cursor-pointer"
          >
            <Clock className="w-4 h-4 text-violet-500" />
            <span>{sleepLabel ? `Timer: ${sleepLabel}` : 'Sleep Timer'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenConnect}
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.1] text-sm font-medium text-slate-900 dark:text-white cursor-pointer"
          >
            <Cast className="w-4 h-4 text-emerald-500" />
            <span className="truncate">{activeDevice.name}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.1] text-sm font-medium text-slate-900 dark:text-white cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-violet-600" />
            )}
            <span>{theme === 'dark' ? 'Light Theme' : 'Dark Theme'}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
