import { useEffect, useRef, useState } from 'react';
import { NavLink, useNav } from '@nullradix/theme-sdk';
import { flipSide, useCassetteSide, type CassetteSide } from './cassette.js';

// Track number as on a cassette case: side plus position (A1, A2 … or B1, B2 …)
export const trackNo = (side: CassetteSide, index: number) => `${side}${index + 1}`;

/** Duration of the flip rotation (ms); matches synth-flip in theme.css */
export const FLIP_MS = 500;

// Only a real side change rotates the list, not the first render with a remembered side B
function useFlipping(side: CassetteSide): boolean {
  const last = useRef(side);
  const [flipping, setFlipping] = useState(false);
  useEffect(() => {
    if (side === last.current) return;
    last.current = side;
    setFlipping(true);
    const timer = setTimeout(() => setFlipping(false), FLIP_MS);
    return () => clearTimeout(timer);
  }, [side]);
  return flipping;
}

// Navigation as the cassette's track list; numbers and EQ are decorative, SIDE A/B flips the cassette
export function TrackList() {
  const items = useNav();
  const side = useCassetteSide();
  const flipping = useFlipping(side);
  return (
    <nav className="nav synth-tracks" aria-label="Main navigation" data-side={side} data-flipping={flipping ? '' : undefined}>
      <button
        type="button"
        className="synth-side"
        aria-label={`Flip the cassette, now side ${side}`}
        title="Flip the cassette"
        onClick={flipSide}
      >
        SIDE {side}
      </button>
      {items.map((entry, index) => (
        <NavLink key={entry.id} id={entry.id} className={`synth-track${entry.active ? ' active' : ''}`}>
          {(item) => (
            <>
              <span className="synth-track-no" aria-hidden="true">
                {trackNo(side, index)}
              </span>
              <span className="nav-label">{item.label}</span>
              {item.badge ? <span className="nav-badge">{item.badge}</span> : null}
              {item.active && (
                <span className="synth-eq" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
              )}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
