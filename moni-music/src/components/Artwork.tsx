import { useState } from 'react';
import { Music2 } from 'lucide-react';
import { MONI_LOGO_FULL_PATH, MONI_LOGO_PATH, MONI_LOGO_WORDMARK_PATH } from '../data/catalog';
import type { Artist } from '../types/music';
import { SongCover } from './SongCover';

/**
 * Displays the user's exact transparent Moni Music crescent logo and original
 * sage-teal "MONI MUSIC" wordmark without any background color or box.
 */
export function MoniLogo({
  size = 44,
  showWordmark = false,
  variant = 'horizontal',
  className = '',
}: {
  size?: number;
  showWordmark?: boolean;
  variant?: 'horizontal' | 'stacked' | 'mark';
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (variant === 'stacked') {
    return (
      <div className={`inline-flex items-center justify-center shrink-0 bg-transparent ${className}`}>
        {!failed ? (
          <img
            src={MONI_LOGO_FULL_PATH}
            alt="Moni Music logo"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            style={{ height: size, width: 'auto' }}
            className="object-contain bg-transparent select-none"
          />
        ) : (
          <div className="flex flex-col items-center gap-1">
            <Music2 className="w-8 h-8 text-[#8BB4AC]" />
            <span className="font-brand text-sm tracking-[0.12em] text-[#7BB8AD]">
              MONI MUSIC
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2.5 shrink-0 bg-transparent ${className}`}>
      <div
        className="relative flex items-center justify-center shrink-0 bg-transparent"
        style={{ width: size, height: size }}
      >
        {!failed ? (
          <img
            src={MONI_LOGO_PATH}
            alt="Moni Music logo"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="w-full h-full object-contain bg-transparent select-none"
          />
        ) : (
          <Music2 className="w-3/4 h-3/4 text-[#8BB4AC]" />
        )}
      </div>
      {showWordmark && variant !== 'mark' && (
        <img
          src={MONI_LOGO_WORDMARK_PATH}
          alt="MONI MUSIC"
          referrerPolicy="no-referrer"
          style={{ height: Math.max(16, Math.round(size * 0.44)), width: 'auto' }}
          className="object-contain bg-transparent select-none shrink-0"
        />
      )}
    </div>
  );
}

/**
 * Full transparent crescent emblem (and optional original wordmark) used on the
 * Splash and Welcome / Sign In screens with zero background color.
 */
export function MoniLogoHero({
  size = 148,
  includeWordmark = false,
}: {
  size?: number;
  includeWordmark?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="flex flex-col items-center bg-transparent">
      <div
        className="relative flex items-center justify-center shrink-0 bg-transparent"
        style={{
          width: includeWordmark ? 'auto' : size,
          height: size,
        }}
      >
        {!failed ? (
          <img
            src={includeWordmark ? MONI_LOGO_FULL_PATH : MONI_LOGO_PATH}
            alt="Moni Music logo"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="h-full w-auto max-w-full object-contain bg-transparent select-none"
          />
        ) : (
          <Music2 className="w-16 h-16 text-[#8BB4AC]" />
        )}
      </div>
    </div>
  );
}

/**
 * High-resolution resilient artist avatar with studio-lit gradient backdrop,
 * subtle vinyl ring aesthetic, crisp monogram, and verified ring state.
 */
export function ArtistAvatar({
  artist,
  size = 'md',
  selected = false,
  className = '',
}: {
  artist: Artist;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  selected?: boolean;
  className?: string;
}) {
  const sizeClass = {
    xs: 'w-9 h-9 text-xs',
    sm: 'w-12 h-12 text-sm',
    md: 'w-20 h-20 text-xl',
    lg: 'w-24 h-24 sm:w-28 sm:h-28 text-2xl',
    xl: 'w-32 h-32 sm:w-40 sm:h-40 text-4xl',
  }[size];

  const [c1, c2, c3] = artist.palette;

  return (
    <div
      className={`relative rounded-full overflow-hidden flex items-center justify-center shrink-0 select-none transition-transform duration-200 ${sizeClass} ${
        selected
          ? 'ring-[3px] ring-emerald-400 ring-offset-2 ring-offset-[#090B10] shadow-lg shadow-emerald-500/20'
          : 'ring-1 ring-white/15'
      } ${className}`}
      style={{
        background: `radial-gradient(circle at 28% 24%, ${c2} 0%, ${c1} 52%, ${c3} 100%)`,
      }}
      aria-hidden="true"
    >
      {/* Subtle studio lighting sheen */}
      <div
        className="absolute inset-0 opacity-35"
        style={{
          background: 'linear-gradient(145deg, rgba(255,255,255,0.4) 0%, transparent 45%, rgba(0,0,0,0.45) 100%)',
        }}
      />
      {/* Concentric acoustic ring accent */}
      <div className="absolute inset-1.5 rounded-full border border-white/15" />
      <span className="relative z-10 font-display font-bold tracking-tight text-white drop-shadow-sm">
        {artist.initials}
      </span>
    </div>
  );
}

/**
 * High-resolution album / track cover artwork delegating to SongCover
 * (4:3 uncropped frame, blurred edge fill, maxresdefault -> sddefault -> hqdefault).
 */
export function AlbumCover({
  src,
  videoId,
  alt,
  palette = ['#065f46', '#1e1b4b'],
  sizeClass = 'w-full',
  roundedClass = 'rounded-xl',
  overlayText,
  className = '',
  priority = false,
}: {
  src?: string | null;
  videoId?: string | null;
  alt: string;
  palette?: [string, string];
  sizeClass?: string;
  roundedClass?: string;
  overlayText?: string;
  fit?: 'cover' | 'contain';
  className?: string;
  priority?: boolean;
}) {
  // Normalize fixed square utility sizes (e.g., "w-11 h-11" or "w-14 h-14") to uncropped 4:3 frames
  const normalizedSize = sizeClass
    .replace(/\baspect-square\b/g, '')
    .replace(/\baspect-video\b/g, '')
    .replace(/\bw-(\d+)\s+h-\1\b/g, 'h-$1')
    .replace(/\bsm:w-(\d+)\s+sm:h-\1\b/g, 'sm:h-$1')
    .replace(/\bw-full\s+h-full\b/g, 'w-full')
    .trim() || 'w-full';

  return (
    <SongCover
      src={src}
      videoId={videoId}
      alt={alt}
      palette={palette}
      sizeClass={normalizedSize}
      roundedClass={roundedClass}
      overlayText={overlayText}
      className={className}
      priority={priority}
    />
  );
}

