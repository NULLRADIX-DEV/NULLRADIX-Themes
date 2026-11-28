import { useEffect, useRef, useState } from 'react';
import type { StartAnimationProps } from '@nullradix/theme-sdk';

// Runs outside ThemeHostProvider, so the shell mirrors boot switch and palette to localStorage
export const BOOT_KEY = 'nullradix-synthwave-boot';
export const PALETTE_KEY = 'nullradix-synthwave-palette';

/** Duration of the whole scene (ms); all keyframes in theme.css end by then */
export const SUNRISE_MS = 1800;

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // private window or blocked storage: carry on without it
  }
}

/** Remembers whether the start animation should run (the shell calls this with the "boot" setting) */
export function rememberBoot(enabled: boolean): void {
  write(BOOT_KEY, enabled ? 'on' : 'off');
}

/** Remembers the palette so the scene already runs in the right colors before the shell */
export function rememberPalette(palette: string): void {
  write(PALETTE_KEY, palette);
}

function reducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

// Sunrise Drive boot scene; a key or click ends it; off or with reduced motion it ends invisibly
export function SunriseDrive({ onDone }: StartAnimationProps) {
  const [enabled] = useState(() => read(BOOT_KEY) !== 'off' && !reducedMotion());
  const [palette] = useState(() => read(PALETTE_KEY) ?? undefined);
  const done = useRef(false);

  useEffect(() => {
    const finish = () => {
      if (done.current) return;
      done.current = true;
      onDone();
    };
    if (!enabled) {
      finish();
      return;
    }
    const timer = window.setTimeout(finish, SUNRISE_MS);
    window.addEventListener('keydown', finish);
    window.addEventListener('pointerdown', finish);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', finish);
      window.removeEventListener('pointerdown', finish);
    };
  }, [enabled, onDone]);

  if (!enabled) return null;
  return (
    <div className="synth-sunrise" data-testid="synth-sunrise" data-synth-palette={palette}>
      <div className="synth-sunrise-sky" />
      <div className="synth-sunrise-sun" />
      <div className="synth-sunrise-grid" />
      <div className="synth-sunrise-title">
        <span className="synth-sunrise-word">NULLRADIX</span>
      </div>
      <div className="synth-sunrise-skip">PRESS START</div>
    </div>
  );
}
