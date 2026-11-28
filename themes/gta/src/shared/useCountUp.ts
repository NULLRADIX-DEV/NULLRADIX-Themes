// Number that counts up to its new value in small steps (HUD balance); jumps with reduced motion
import { useEffect, useRef, useState } from 'react';
import { reducedMotion } from './motion.js';

/** Count-up duration (ms) */
export const COUNT_MS = 1200;
const STEP_MS = 40;

/** Shown value and counting flag; counts only between two live states, so a board switch jumps */
export function useCountUp(target: number, live = true): { value: number; counting: boolean } {
  const [state, setState] = useState({ value: target, counting: false });
  const shown = useRef(target);
  const wasLive = useRef(live);

  useEffect(() => {
    const from = shown.current;
    const counts = live && wasLive.current;
    wasLive.current = live;
    if (from === target) return;
    if (!counts || reducedMotion()) {
      shown.current = target;
      setState({ value: target, counting: false });
      return;
    }
    const start = Date.now();
    const timer = setInterval(() => {
      const k = Math.min(1, (Date.now() - start) / COUNT_MS);
      shown.current = from + (target - from) * k;
      setState({ value: shown.current, counting: k < 1 });
      if (k >= 1) clearInterval(timer);
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [target, live]);

  // Jumps show in this render (no stale frame); report counting before step one so the color changes
  if (!live || !wasLive.current || state.value === target) return { value: target, counting: false };
  return { value: state.value, counting: true };
}
