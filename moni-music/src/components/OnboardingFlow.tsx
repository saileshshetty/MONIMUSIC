import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Mail,
  Search,
  Sparkles,
} from 'lucide-react';
import { ARTISTS, LANGUAGES, getLanguageMeta } from '../data/catalog';
import { filterArtistsByLanguages } from '../utils/musicLogic';
import type { LanguageId, UserProfile } from '../types/music';
import { ArtistAvatar, MoniLogo, MoniLogoHero } from './Artwork';
import { signInWithGoogle } from '../lib/firebase';

interface OnboardingFlowProps {
  initialLanguages: LanguageId[];
  initialArtists: string[];
  existingProfile: UserProfile | null;
  onComplete: (payload: {
    profile: UserProfile;
    selectedLanguages: LanguageId[];
    selectedArtistIds: string[];
  }) => void;
  startStep?: 0 | 1 | 2;
  onCancel?: () => void;
}

export function OnboardingFlow({
  initialLanguages,
  initialArtists,
  existingProfile,
  onComplete,
  startStep = 0,
  onCancel,
}: OnboardingFlowProps) {
  const [step, setStep] = useState<0 | 1 | 2>(startStep);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState(existingProfile?.email || '');
  const [name, setName] = useState(existingProfile?.name || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);

  const [selectedLanguages, setSelectedLanguages] = useState<LanguageId[]>(
    initialLanguages.length > 0 ? initialLanguages : ['tamil', 'telugu', 'hindi']
  );
  const [selectedArtistIds, setSelectedArtistIds] = useState<string[]>(initialArtists);
  const [artistQuery, setArtistQuery] = useState('');
  const [activeLangTab, setActiveLangTab] = useState<LanguageId | 'all'>('all');

  // STRICT: Only artists from the selected languages are shown in Step 2!
  const eligibleArtists = useMemo(
    () => filterArtistsByLanguages(ARTISTS, selectedLanguages),
    [selectedLanguages]
  );

  const artistCountByLang = useMemo(() => {
    const counts = new Map<LanguageId, number>();
    for (const a of eligibleArtists) {
      counts.set(a.language, (counts.get(a.language) || 0) + 1);
    }
    return counts;
  }, [eligibleArtists]);

  const effectiveLangTab: LanguageId | 'all' =
    activeLangTab === 'all' || selectedLanguages.includes(activeLangTab) ? activeLangTab : 'all';

  const visibleArtists = useMemo(() => {
    const byTab =
      effectiveLangTab === 'all'
        ? eligibleArtists
        : eligibleArtists.filter((a) => a.language === effectiveLangTab);
    const q = artistQuery.trim().toLowerCase();
    if (!q) return byTab;
    return byTab.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.industry.toLowerCase().includes(q) ||
        a.role.toLowerCase().includes(q) ||
        a.language.toLowerCase().includes(q)
    );
  }, [eligibleArtists, effectiveLangTab, artistQuery]);

  const toggleLanguage = (id: LanguageId) => {
    setSelectedLanguages((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      // Clean out any picked artists that no longer match selected languages
      setSelectedArtistIds((curr) =>
        curr.filter((artistId) => {
          const found = ARTISTS.find((a) => a.id === artistId);
          return found ? next.includes(found.language) : false;
        })
      );
      return next;
    });
  };

  const toggleArtist = (id: string) => {
    setSelectedArtistIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setAuthError('Please enter a valid email address.');
      return;
    }
    if (password.length < 4) {
      setAuthError('Please enter a password (4+ characters) or continue as a guest.');
      return;
    }
    setAuthError('');
    setStep(1);
  };

  const handleGuestContinue = () => {
    setAuthError('');
    setStep(1);
  };

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setGoogleLoading(true);
    try {
      const gProfile = await signInWithGoogle();
      setName(gProfile.name);
      setEmail(gProfile.email);
      setStep(1);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in was cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Could not complete Google Sign-In. You can try again or continue as Guest.');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleFinish = () => {
    const finalName =
      name.trim() ||
      (email.includes('@') ? email.split('@')[0].replace(/[._-]/g, ' ') : 'Music Listener');
    const cleanName = finalName
      .split(' ')
      .filter(Boolean)
      .map((s) => s[0].toUpperCase() + s.slice(1))
      .join(' ');
    const initials = cleanName
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    const profile: UserProfile = {
      name: cleanName || 'Music Listener',
      email: email.trim() || 'guest@monimusic.free',
      initials: initials || 'MM',
      signedInAt: Date.now(),
      cloudSyncEnabled: true,
      lastSyncedAt: Date.now(),
    };

    const chosen =
      selectedArtistIds.length > 0
        ? selectedArtistIds
        : eligibleArtists.slice(0, 3).map((a) => a.id);

    onComplete({
      profile,
      selectedLanguages,
      selectedArtistIds: chosen,
    });
  };

  // STEP 0 — Sign In / Welcome Screen
  if (step === 0) {
    return (
      <div className="min-h-screen w-full bg-[#090B10] text-slate-100 flex flex-col lg:flex-row relative overflow-hidden">
        {/* Subtle ambient emerald + violet lighting */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-40 -left-32 w-[480px] h-[480px] rounded-full bg-emerald-500/12 blur-[120px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 -right-24 w-[480px] h-[480px] rounded-full bg-violet-600/15 blur-[130px]"
        />

        {/* Desktop editorial left panel */}
        <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 xl:p-16 relative z-10 border-r border-white/5">
          <MoniLogo size={42} showWordmark />
          <div className="max-w-xl space-y-6">
            <h1 className="font-display text-5xl xl:text-6xl font-bold tracking-tight leading-[1.08] text-balance text-white">
              Where every note feels like home.
            </h1>
            <p className="text-lg text-slate-300 leading-relaxed max-w-md">
              Stream official movie songs, live sessions, synced lyrics, and smart mood autoplay
              completely free — tailored strictly to the languages you love.
            </p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-sm text-emerald-300">
              <span>100% Free Forever</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>HD YouTube Streaming</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>Zero Ads</span>
            </div>
          </div>
          <p className="text-xs text-slate-500">
            8 regional &amp; global music industries · Smart mood autoplay · Local audio support
          </p>
        </div>

        {/* Right authentication card */}
        <div className="flex-1 flex flex-col items-center justify-center px-6 py-10 relative z-10">
          <div className="w-full max-w-md space-y-7">
            <div className="flex flex-col items-center text-center space-y-3">
              <MoniLogoHero size={196} includeWordmark />
              <p className="font-display text-xl font-semibold text-white lg:hidden">
                Where Every Note Feels Like Home.
              </p>
              <p className="text-sm text-slate-400 max-w-xs">
                Free high-fidelity lossless streaming in your chosen languages.
              </p>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label htmlFor="moni-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Display Name
                  </label>
                  <input
                    id="moni-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex"
                    className="w-full h-12 px-4 rounded-xl bg-white/[0.06] border border-white/10 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-400 transition-colors"
                  />
                </div>
              )}

              <div>
                <label htmlFor="moni-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="moni-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full h-12 pl-11 pr-4 rounded-xl bg-white/[0.06] border border-white/10 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-400 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="moni-password" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="moni-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-12 pl-4 pr-11 rounded-xl bg-white/[0.06] border border-white/10 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-400 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authError && (
                <p role="alert" className="text-xs text-rose-400">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                className="w-full h-12 rounded-xl bg-gradient-to-r from-emerald-500 to-violet-600 hover:from-emerald-400 hover:to-violet-500 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/50 transition-all active:scale-[0.99] cursor-pointer"
              >
                <span>{mode === 'signin' ? 'Sign In' : 'Create Free Account'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="flex-1 h-px bg-white/10" />
              <span>or jump right in free</span>
              <span className="flex-1 h-px bg-white/10" />
            </div>

            <button
              type="button"
              disabled={googleLoading}
              onClick={() => void handleGoogleSignIn()}
              className="w-full h-12 rounded-xl bg-white hover:bg-slate-100 text-[#090B10] font-semibold text-sm flex items-center justify-center gap-2.5 shadow-lg transition-colors disabled:opacity-60 cursor-pointer"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="w-4 h-4 shrink-0">
                <path fill="#4285F4" d="M23.5 12.27c0-.82-.07-1.64-.22-2.43H12v4.61h6.45a5.51 5.51 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.57-5.15 3.57-8.8Z"/>
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.92l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"/>
                <path fill="#FBBC05" d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.1Z"/>
                <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.6 4.58 1.79l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"/>
              </svg>
              <span>{googleLoading ? 'Signing in…' : 'Continue with Google'}</span>
            </button>

            <button
              type="button"
              onClick={handleGuestContinue}
              className="w-full h-11 rounded-xl bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-400/30 text-sm font-medium text-emerald-300 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Continue as Guest (Local Device)</span>
            </button>

            <p className="text-center text-xs text-slate-400">
              {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
              <button
                type="button"
                onClick={() => {
                  setMode((m) => (m === 'signin' ? 'signup' : 'signin'));
                  setAuthError('');
                }}
                className="text-emerald-300 hover:text-emerald-200 font-medium underline-offset-4 hover:underline cursor-pointer"
              >
                {mode === 'signin' ? 'Create Account' : 'Sign In'}
              </button>
            </p>
          </div>
        </div>
      </div>
    );
  }

  // STEP 1 & STEP 2 Container
  return (
    <div className="min-h-screen w-full bg-[#090B10] text-slate-100 flex flex-col relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 right-0 w-[440px] h-[440px] rounded-full bg-violet-600/15 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 w-[440px] h-[440px] rounded-full bg-emerald-500/12 blur-[120px]"
      />

      {/* Header with progress bar */}
      <header className="relative z-10 max-w-4xl w-full mx-auto px-6 pt-6 pb-4">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <MoniLogo size={38} />
            <span className="text-xs font-semibold tracking-wider text-emerald-300 uppercase">
              Step {step} of 2
            </span>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-sm text-slate-400 hover:text-white px-3 py-1.5 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
        <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-violet-500 transition-all duration-300"
            style={{ width: step === 1 ? '50%' : '100%' }}
          />
        </div>
      </header>

      {/* Main Step Content */}
      <main className="relative z-10 flex-1 max-w-4xl w-full mx-auto px-6 py-4 pb-28">
        {step === 1 ? (
          <section className="space-y-6">
            <div className="space-y-2 max-w-2xl">
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
                Which languages do you listen to?
              </h1>
              <p className="text-sm sm:text-base text-slate-400">
                Moni Music strictly shows only the artists, albums, charts, and songs from the
                languages you pick here. You can update this anytime in Settings.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {LANGUAGES.map((lang) => {
                const isSelected = selectedLanguages.includes(lang.id);
                return (
                  <button
                    key={lang.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => toggleLanguage(lang.id)}
                    className={`group relative p-4 rounded-2xl border text-left transition-all cursor-pointer min-h-[84px] flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-emerald-500/12 border-emerald-400 shadow-lg shadow-emerald-950/30'
                        : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.07] hover:border-white/20'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-display text-base font-semibold text-white">
                        {lang.name}
                      </div>
                      <div className="text-sm text-slate-300 mt-0.5">{lang.nativeName}</div>
                      <div className="text-[11px] text-slate-500 mt-1 truncate">{lang.region}</div>
                    </div>
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-emerald-400 text-[#090B10]'
                          : 'border border-white/25 text-transparent group-hover:border-white/40'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : (
          <section className="space-y-6">
            <div className="space-y-2 max-w-2xl">
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
                Pick 3 or more artists you like.
              </h1>
              <p className="text-sm sm:text-base text-slate-400">
                Showing full industry rosters for{' '}
                <span className="text-emerald-300 font-medium">
                  {selectedLanguages.map((id) => getLanguageMeta(id).name).join(', ')}
                </span>{' '}
                ({eligibleArtists.length} total artists).
              </p>
            </div>

            {selectedLanguages.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1" role="tablist" aria-label="Filter artists by language industry">
                <button
                  type="button"
                  role="tab"
                  aria-selected={effectiveLangTab === 'all'}
                  onClick={() => setActiveLangTab('all')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    effectiveLangTab === 'all'
                      ? 'bg-emerald-400 text-[#090B10]'
                      : 'bg-white/[0.07] text-slate-300 hover:bg-white/[0.12]'
                  }`}
                >
                  All Selected ({eligibleArtists.length})
                </button>
                {selectedLanguages.map((langId) => {
                  const meta = getLanguageMeta(langId);
                  const count = artistCountByLang.get(langId) || 0;
                  const active = effectiveLangTab === langId;
                  return (
                    <button
                      key={langId}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveLangTab(langId)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bg-emerald-400 text-[#090B10]'
                          : 'bg-white/[0.07] text-slate-300 hover:bg-white/[0.12]'
                      }`}
                    >
                      {meta.name} ({count})
                    </button>
                  );
                })}
              </div>
            )}

            <div className="relative max-w-lg">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Search artists in selected languages"
                value={artistQuery}
                onChange={(e) => setArtistQuery(e.target.value)}
                placeholder="Search singers, composers, music directors..."
                className="w-full h-11 pl-11 pr-4 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-400 transition-colors"
              />
            </div>

            {visibleArtists.length === 0 ? (
              <div className="p-10 rounded-2xl bg-white/[0.03] border border-white/10 text-center text-slate-400 text-sm">
                No artists match &ldquo;{artistQuery}&rdquo; in your selected languages.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
                {visibleArtists.map((artist) => {
                  const isSelected = selectedArtistIds.includes(artist.id);
                  const langMeta = getLanguageMeta(artist.language);
                  return (
                    <button
                      key={artist.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => toggleArtist(artist.id)}
                      className="flex flex-col items-center text-center gap-2.5 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-2xl p-2"
                    >
                      <div className="relative">
                        <ArtistAvatar
                          artist={artist}
                          size="lg"
                          selected={isSelected}
                          className="group-hover:scale-[1.04]"
                        />
                        {isSelected && (
                          <span className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-emerald-400 text-[#090B10] border-2 border-[#090B10] flex items-center justify-center shadow-md">
                            <Check className="w-4 h-4 stroke-[3]" />
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 w-full">
                        <div className="text-sm font-semibold text-white truncate">
                          {artist.name}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {langMeta.name} · {artist.role.split('·')[0].trim()}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Fixed Bottom Action Bar */}
      <footer className="fixed bottom-0 left-0 right-0 z-20 bg-[#090B10]/90 backdrop-blur-xl border-t border-white/10">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              if (step === 2) setStep(1);
              else if (onCancel) onCancel();
              else setStep(0);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          {step === 1 ? (
            <button
              type="button"
              disabled={selectedLanguages.length === 0}
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-violet-600 hover:from-emerald-400 hover:to-violet-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-lg transition-all cursor-pointer"
            >
              <span>Continue ({selectedLanguages.length})</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-violet-600 hover:from-emerald-400 hover:to-violet-500 text-white text-sm font-semibold shadow-lg transition-all cursor-pointer"
            >
              <span>
                {selectedArtistIds.length > 0
                  ? `Enter Moni Music (${selectedArtistIds.length})`
                  : 'Enter Moni Music'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
