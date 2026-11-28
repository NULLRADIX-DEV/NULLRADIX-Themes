import { useEffect, useState } from 'react';
import { reducedMotion } from './cassette.js';

/** Pause until the next shooting star: random between 20 and 50 s */
export const nextShootingStar = (random: number = Math.random()) => 20_000 + random * 30_000;

/** How long a shooting star stays in the DOM (ms); matches synth-shoot in theme.css */
export const SHOOTING_MS = 1400;

interface Shot {
  id: number;
  top: number;
  left: number;
}

// Occasional shooting star; only visible where stars shine (tied to --synth-stars-opacity)
function useShootingStar(): Shot | null {
  const [shot, setShot] = useState<Shot | null>(null);

  useEffect(() => {
    if (reducedMotion()) return;
    let timer = 0;
    let id = 0;
    const schedule = () => {
      timer = window.setTimeout(() => {
        id += 1;
        setShot({ id, top: 4 + Math.random() * 26, left: 15 + Math.random() * 60 });
        timer = window.setTimeout(() => {
          setShot(null);
          schedule();
        }, SHOOTING_MS);
      }, nextShootingStar());
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, []);

  return shot;
}

// Layer behind the content: stars, moon, sun and a tilted neon grid; theme.css styles it per sky phase
export function Horizon() {
  const shot = useShootingStar();
  return (
    <div className="synth-horizon" aria-hidden="true">
      <div className="synth-stars" />
      {shot && <i key={shot.id} className="synth-shooting-star" style={{ top: `${shot.top}%`, left: `${shot.left}%` }} />}
      <div className="synth-moon" />
      <div className="synth-sun" />
      <div className="synth-ground">
        <div className="synth-grid" />
      </div>
    </div>
  );
}
