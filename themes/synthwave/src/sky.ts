// Sky by time of day: the phase follows the local clock or is fixed, depending on the Sky setting
import { useEffect, useState } from 'react';
import type { SynthSettings } from './settings.js';

export type SkyPhase = 'dawn' | 'day' | 'dusk' | 'night';

/** Phase by local hour: 05–09 dawn, 09–17 day, 17–21 dusk, else night (lower bound inclusive) */
export function skyPhase(date: Date): SkyPhase {
  const hour = date.getHours();
  if (hour >= 5 && hour < 9) return 'dawn';
  if (hour >= 9 && hour < 17) return 'day';
  if (hour >= 17 && hour < 21) return 'dusk';
  return 'night';
}

/** Resolved phase; recomputed every minute for "auto", otherwise the fixed setting */
export function useSkyPhase(setting: SynthSettings['sky']): SkyPhase {
  const [now, setNow] = useState<SkyPhase>(() => skyPhase(new Date()));

  useEffect(() => {
    if (setting !== 'auto') return;
    setNow(skyPhase(new Date()));
    // setState with an equal value does not re-render, so only a phase change re-renders
    const timer = setInterval(() => setNow(skyPhase(new Date())), 60_000);
    return () => clearInterval(timer);
  }, [setting]);

  return setting === 'auto' ? now : setting;
}
