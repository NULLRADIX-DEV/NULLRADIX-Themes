// Cassette side A/B, flipped via SIDE A or auto-reverse; kept in localStorage, side B = night drive
import { useEffect, useState } from 'react';

export type CassetteSide = 'A' | 'B';

export const SIDE_KEY = 'nullradix-synthwave-side';

/** Play time of one C90 side in ms; then auto-reverse flips the cassette */
export const SIDE_MS = 45 * 60 * 1000;

const listeners = new Set<() => void>();

function readSide(): CassetteSide {
  try {
    return window.localStorage.getItem(SIDE_KEY) === 'B' ? 'B' : 'A';
  } catch {
    return 'A';
  }
}

let current: CassetteSide | null = null;

function snapshot(): CassetteSide {
  if (current === null) current = readSide();
  return current;
}

/** Sets the side and persists it */
export function setSide(side: CassetteSide): void {
  current = side;
  try {
    window.localStorage.setItem(SIDE_KEY, side);
  } catch {
    // private window: keep it for this session only
  }
  for (const listener of listeners) listener();
}

export function flipSide(): void {
  setSide(snapshot() === 'A' ? 'B' : 'A');
}

/** Tests only: forgets the remembered side */
export function resetSide(): void {
  current = null;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Current cassette side, follows every flip */
export function useCassetteSide(): CassetteSide {
  const [side, setState] = useState<CassetteSide>(snapshot);
  useEffect(() => {
    const update = () => setState(snapshot());
    update();
    return subscribe(update);
  }, []);
  return side;
}

/** Does the user prefer reduced motion? Without matchMedia: no */
export function reducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}
