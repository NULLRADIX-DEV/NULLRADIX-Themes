// Overdrive: Konami code sets data-synth-overdrive on <html> briefly; not in fields/reduced motion
import { useEffect, useState } from 'react';
import { reducedMotion } from './cassette.js';

export const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

/** Turbo duration (ms); the car's drive (synth-car-drive in theme.css, 0.4 s + 3.2 s) ends before it */
export const OVERDRIVE_MS = 6000;

const ATTRIBUTE = 'data-synth-overdrive';

function editable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/** Feeds the next key into the sequence; returns the new position (KONAMI.length = code complete) */
export function advance(position: number, key: string): number {
  const normalized = key.length === 1 ? key.toLowerCase() : key;
  if (normalized === KONAMI[position]) return position + 1;
  // one extra ↑ at the start does not break the sequence
  if (normalized === 'ArrowUp' && position === 2) return 2;
  return normalized === KONAMI[0] ? 1 : 0;
}

/** Listens for the Konami code and holds the turbo for OVERDRIVE_MS; returns whether it is active */
export function useOverdrive(): boolean {
  const [active, setActive] = useState(false);

  useEffect(() => {
    let position = 0;
    const onKey = (event: KeyboardEvent) => {
      if (editable(event.target)) {
        position = 0;
        return;
      }
      position = advance(position, event.key);
      if (position < KONAMI.length) return;
      position = 0;
      if (!reducedMotion()) setActive(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    root.setAttribute(ATTRIBUTE, '');
    const timer = setTimeout(() => setActive(false), OVERDRIVE_MS);
    return () => {
      clearTimeout(timer);
      root.removeAttribute(ATTRIBUTE);
    };
  }, [active]);

  return active;
}
