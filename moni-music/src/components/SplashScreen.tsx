import { useEffect, useState } from 'react';
import { MoniLogoHero } from './Artwork';

interface SplashScreenProps {
  durationMs?: number;
  onDone: () => void;
}

/**
 * 2.5-second opening logo splash screen displaying ONLY the transparent
 * Moni Music crescent emblem and wordmark before entering the login screen.
 */
export function SplashScreen({ durationMs = 2500, onDone }: SplashScreenProps) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setFading(true), Math.max(0, durationMs - 380));
    const doneTimer = window.setTimeout(onDone, durationMs);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [durationMs, onDone]);

  return (
    <div
      data-testid="moni-splash"
      aria-label="Moni Music loading"
      className={`fixed inset-0 z-[100] bg-[#090B10] flex flex-col items-center justify-center gap-5 transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="animate-canvas-drift">
        <MoniLogoHero size={250} includeWordmark />
      </div>
    </div>
  );
}
