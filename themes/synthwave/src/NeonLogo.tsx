import { useEffect, useState } from 'react';
import { reducedMotion } from './cassette.js';

const WORD = 'NULLRADIX';

/** Duration of one dropout (ms); matches synth-tube in theme.css */
export const FLICKER_MS = 900;

/** Pause until the next dropout: random between 25 and 60 s */
export const nextFlickerDelay = (random: number = Math.random()) => 25_000 + random * 35_000;

// Logo as an aging neon tube: letters split so one occasionally drops out; steady with reduced motion
export function NeonLogo() {
  const [flicker, setFlicker] = useState<number | null>(null);

  useEffect(() => {
    if (reducedMotion()) return;
    let timer = 0;
    const schedule = () => {
      timer = window.setTimeout(() => {
        setFlicker(Math.floor(Math.random() * WORD.length));
        timer = window.setTimeout(() => {
          setFlicker(null);
          schedule();
        }, FLICKER_MS);
      }, nextFlickerDelay());
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <span className="synth-logo synth-script" aria-hidden="true">
      {[...WORD].map((letter, index) => (
        <span key={index} className="synth-logo-letter" data-flicker={index === flicker ? '' : undefined}>
          {letter}
        </span>
      ))}
    </span>
  );
}
