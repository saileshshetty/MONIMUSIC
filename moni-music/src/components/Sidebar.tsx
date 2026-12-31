import {
  Car,
  Compass,
  Heart,
  Home,
  Languages,
  Library,
  PlusSquare,
  Radio,
  Settings,
  Sparkles,
  Users,
} from 'lucide-react';
import type { AppView, Playlist } from '../types/music';
import { MoniLogo } from './Artwork';

interface SidebarProps {
  activeView: AppView;
  likedCount: number;
  playlists: Playlist[];
  onNavigate: (view: AppView) => void;
  onCreatePlaylist: () => void;
  onOpenJam: () => void;
  onOpenWrapped: () => void;
  onOpenDrivingMode: () => void;
  onOpenTranslate?: () => void;
}

export function Sidebar({
  activeView,
  likedCount,
  playlists,
  onNavigate,
  onCreatePlaylist,
  onOpenJam,
  onOpenWrapped,
  onOpenDrivingMode,
  onOpenTranslate,
}: SidebarProps) {
  const isView = (type: AppView['type']) => activeView.type === type;
  const userPlaylists = playlists.filter((p) => !p.isSystem);

  const navItemClass = (active: boolean) =>
    `w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
      active
        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white'
    }`;

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:flex-col w-64 shrink-0 h-full border-r border-slate-200 dark:border-white/[0.07] bg-white/80 dark:bg-[#0D1017]/95 backdrop-blur-xl px-4 py-5 pb-28 overflow-y-auto">
        <div className="px-1.5 mb-5 flex flex-col items-start">
          <button
            type="button"
            onClick={() => onNavigate({ type: 'home' })}
            className="bg-transparent text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8BB4AC]/60 rounded-xl"
            aria-label="Go to Moni Music Home"
          >
            <MoniLogo size={112} variant="stacked" />
          </button>
        </div>

        <nav aria-label="Main navigation" className="space-y-1">
          <button
            type="button"
            onClick={() => onNavigate({ type: 'home' })}
            className={navItemClass(isView('home'))}
          >
            <Home className="w-4 h-4 shrink-0" />
            <span>Home</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ type: 'search' })}
            className={navItemClass(isView('search'))}
          >
            <Compass className="w-4 h-4 shrink-0" />
            <span>Search</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ type: 'library', tab: 'playlists' })}
            className={navItemClass(activeView.type === 'library' && activeView.tab !== 'liked')}
          >
            <Library className="w-4 h-4 shrink-0" />
            <span>Your Library</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ type: 'radio' })}
            className={navItemClass(isView('radio'))}
          >
            <Radio className="w-4 h-4 shrink-0" />
            <span>Live Radio</span>
          </button>
        </nav>

        <div className="my-5 h-px bg-slate-200 dark:bg-white/[0.07]" />

        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onNavigate({ type: 'library', tab: 'liked' })}
            className={navItemClass(activeView.type === 'library' && activeView.tab === 'liked')}
          >
            <Heart className="w-4 h-4 shrink-0 text-emerald-500" />
            <span className="flex-1 text-left">Liked Songs</span>
            <span className="text-xs tabular-nums text-slate-500">{likedCount}</span>
          </button>
          <button
            type="button"
            onClick={onCreatePlaylist}
            className={navItemClass(false)}
          >
            <PlusSquare className="w-4 h-4 shrink-0 text-violet-500" />
            <span>Create Playlist</span>
          </button>
        </div>

        <div className="my-5 h-px bg-slate-200 dark:bg-white/[0.07]" />

        <div className="space-y-1">
          <button type="button" onClick={onOpenJam} className={navItemClass(false)}>
            <Users className="w-4 h-4 shrink-0" />
            <span>Live Jam Session</span>
          </button>
          {onOpenTranslate && (
            <button type="button" onClick={onOpenTranslate} className={navItemClass(false)}>
              <Languages className="w-4 h-4 shrink-0 text-teal-400" />
              <span>Live Translate</span>
            </button>
          )}
          <button type="button" onClick={onOpenWrapped} className={navItemClass(false)}>
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Listening Recap</span>
          </button>
          <button type="button" onClick={onOpenDrivingMode} className={navItemClass(false)}>
            <Car className="w-4 h-4 shrink-0" />
            <span>Driving Mode</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ type: 'settings' })}
            className={navItemClass(isView('settings'))}
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>Settings</span>
          </button>
        </div>

        {userPlaylists.length > 0 && (
          <>
            <div className="my-5 h-px bg-slate-200 dark:bg-white/[0.07]" />
            <div className="px-3 mb-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Playlists
            </div>
            <div className="space-y-0.5 flex-1">
              {userPlaylists.map((pl) => {
                const active = activeView.type === 'playlist' && activeView.playlistId === pl.id;
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => onNavigate({ type: 'playlist', playlistId: pl.id })}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm truncate transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-medium'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {pl.name}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </aside>

      {/* Mobile 5-Tab Bottom Navigation Bar (kept compact under sticky cap) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 pb-safe bg-white/95 dark:bg-[#0D1017]/95 backdrop-blur-xl border-t border-slate-200 dark:border-white/10 grid grid-cols-5 items-center"
      >
        {[
          { label: 'Home', icon: Home, view: { type: 'home' } as AppView, active: isView('home') },
          { label: 'Explore', icon: Compass, view: { type: 'search' } as AppView, active: isView('search') },
          { label: 'Library', icon: Library, view: { type: 'library', tab: 'playlists' } as AppView, active: isView('library') },
          { label: 'Radio', icon: Radio, view: { type: 'radio' } as AppView, active: isView('radio') },
          { label: 'Profile', icon: Settings, view: { type: 'settings' } as AppView, active: isView('settings') },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigate(item.view)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                item.active
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
