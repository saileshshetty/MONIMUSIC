import { useEffect, useMemo, useState } from 'react';
import { Disc3 } from 'lucide-react';
import { getYouTubeCoverCandidates } from '../utils/mediaHelpers';

interface SongCoverProps {
  src?: string | null;
  videoId?: string | null;
  alt: string;
  palette?: [string, string];
  sizeClass?: string;
  roundedClass?: string;
  overlayText?: string;
  className?: string;
  priority?: boolean;
}

/**
 * Reusable global 4:3 uncropped album cover component:
 * - Extracts the YouTube videoId for every track and loads maxresdefault.jpg first.
 * - Uses both onError and onLoad (naturalWidth <= 120) to step down cleanly to
 *   sddefault.jpg -> hqdefault.jpg -> styled fallback gradient.
 * - Renders inside a consistent aspect-[4/3] container with object-contain and a
 *   subtle blurred duplicate behind it (blur-2xl scale-110 opacity-60) so 100% of
 *   the movie poster, faces, and title text are visible with zero side cropping.
 */
export function SongCover({
  src,
  videoId,
  alt,
  palette = ['#065f46', '#1e1b4b'],
  sizeClass = 'w-full',
  roundedClass = 'rounded-xl',
  overlayText,
  className = '',
  priority = false,
}: SongCoverProps) {
  const candidates = useMemo(
    () => getYouTubeCoverCandidates(videoId, src),
    [videoId, src]
  );
  const candidateKey = candidates.join('|');
  const [candidateIdx, setCandidateIdx] = useState(0);

  useEffect(() => {
    setCandidateIdx(0);
  }, [candidateKey]);

  const activeSrc = candidates[candidateIdx] || '';

  const advanceCandidate = () => {
    setCandidateIdx((prev) => (prev < candidates.length ? prev + 1 : prev));
  };

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    // YouTube returns a 120x90 gray placeholder image when maxresdefault/sddefault is missing
    if (e.currentTarget.naturalWidth <= 120 && candidateIdx < candidates.length - 1) {
      advanceCandidate();
    }
  };

  return (
    <div
      className={`relative aspect-[4/3] overflow-hidden shrink-0 ${sizeClass} ${roundedClass} ${className}`}
      style={{
        background: `linear-gradient(135deg, ${palette[0]} 0%, ${palette[1]} 100%)`,
      }}
    >
      {activeSrc ? (
        <>
          <img
            src={activeSrc}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-60 pointer-events-none select-none"
          />
          <img
            src={activeSrc}
            alt={alt}
            referrerPolicy="no-referrer"
            loading={priority ? 'eager' : 'lazy'}
            onLoad={handleLoad}
            onError={advanceCandidate}
            className="relative z-10 w-full h-full object-contain"
          />
        </>
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-2 text-white/85">
          <Disc3 className="w-1/3 h-1/3 opacity-80" />
          {overlayText && (
            <span className="mt-1 text-[10px] font-medium truncate max-w-full opacity-90">
              {overlayText}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
