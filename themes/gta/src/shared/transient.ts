// Briefly shown values: zone after a page change, board after a board switch, call on new questions
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type Timer = ReturnType<typeof setTimeout> | undefined;

// Timer that is cleared on unmount
function useTimer(): { start(ms: number, done: () => void): void; stop(): void } {
  const timer = useRef<Timer>(undefined);
  const stop = useCallback(() => clearTimeout(timer.current), []);
  const start = useCallback((ms: number, done: () => void) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(done, ms);
  }, []);
  useEffect(() => stop, [stop]);
  return useMemo(() => ({ start, stop }), [start, stop]);
}

/** Returns the new value for `ms` after it changed; the first defined value triggers nothing */
export function useChanged<T>(value: T | null | undefined, ms: number): T | null {
  const [shown, setShown] = useState<{ value: T } | null>(null);
  // Last defined value; null and undefined in between do not count as a change
  const known = useRef<{ value: T } | null>(null);
  const timer = useTimer();

  useEffect(() => {
    if (value === null || value === undefined) return;
    const before = known.current;
    known.current = { value };
    if (!before || Object.is(before.value, value)) return;
    setShown({ value });
    timer.start(ms, () => setShown(null));
  }, [value, ms, timer]);

  return shown ? shown.value : null;
}

/** Flag that is on for `ms` after `fire()`; another `fire()` restarts the timer */
export function useFlash(ms: number): { on: boolean; fire(): void } {
  const [on, setOn] = useState(false);
  const timer = useTimer();
  const fire = useCallback(() => {
    setOn(true);
    timer.start(ms, () => setOn(false));
  }, [ms, timer]);
  return useMemo(() => ({ on, fire }), [on, fire]);
}

/** Settle time after mount: the host reports counters as 0 first, then the real number; not an increase */
export const SETTLE_MS = 5000;
/** How long the old count stays the baseline after a drop to 0 (project switch, reload) */
export const HOLD_MS = 30_000;

/** Reports a counter increase (not while settling); stays until `clear()` or `ms` */
export function useIncrease(count: number, ms: number, enabled: boolean): { value: number | null; clear(): void } {
  // Number of new items since shown; further increases add up
  const [value, setValue] = useState<number | null>(null);
  const known = useRef<number | null>(null);
  const settled = useRef(false);
  // Count before a drop to 0, while the hold time runs
  const held = useRef<number | null>(null);
  const timer = useTimer();
  const settle = useTimer();
  const hold = useTimer();

  const clear = useCallback(() => {
    timer.stop();
    setValue(null);
  }, [timer]);

  useEffect(() => {
    settle.start(SETTLE_MS, () => (settled.current = true));
  }, [settle]);

  useEffect(() => {
    const before = known.current;
    known.current = count;
    if (before === null || !settled.current || count === before) return;
    if (count === 0) {
      held.current = before;
      hold.start(HOLD_MS, () => (held.current = null));
      return;
    }
    const base = Math.max(before, held.current ?? 0);
    held.current = null;
    hold.stop();
    if (!enabled || count <= base) return;
    setValue((shown) => (shown ?? 0) + count - base);
    timer.start(ms, () => setValue(null));
  }, [count, enabled, ms, timer, hold]);

  useEffect(() => {
    if (!enabled) clear();
  }, [enabled, clear]);

  const shown = enabled ? value : null;
  return useMemo(() => ({ value: shown, clear }), [shown, clear]);
}
