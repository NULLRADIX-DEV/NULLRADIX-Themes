// Loading screen flow for both styles: BOOT_MS, any key or click ends it, onDone fires exactly once
import { useEffect, useRef, useState } from 'react';
import { rememberedBoot } from '../settings.js';
import { reducedMotion } from './motion.js';

/** Loading screen duration in ms */
export const BOOT_MS = 3200;

/** Starts the flow; returns whether the loading screen is visible */
export function useBoot(onDone: () => void): boolean {
  const [enabled] = useState(() => rememberedBoot() && !reducedMotion());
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
    const timer = window.setTimeout(finish, BOOT_MS);
    window.addEventListener('keydown', finish);
    window.addEventListener('pointerdown', finish);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', finish);
      window.removeEventListener('pointerdown', finish);
    };
  }, [enabled, onDone]);

  return enabled;
}

/** A random tip, fixed for the component's lifetime */
export function useTip(tips: readonly string[]): string {
  const [tip] = useState(() => tips[Math.min(tips.length - 1, Math.floor(Math.random() * tips.length))]!);
  return tip;
}
