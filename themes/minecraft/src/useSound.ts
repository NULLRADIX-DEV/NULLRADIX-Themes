// Plays UI sounds while the "Sounds" setting is on; missing sounds and autoplay blocks stay silent
import { useThemeSettings } from '@nullradix/theme-sdk';
import { useCallback } from 'react';
import { useSounds } from './context.js';
import type { MINECRAFT_SETTINGS } from './settings.js';
import type { SoundKey } from './sounds.js';

/** Fixed sound volume */
const VOLUME = 0.5;

/** Returns `play(key)`; no-op while sounds are off, settings are loading or the sound is missing */
export function useSound(): (key: SoundKey) => void {
  const { values, loading } = useThemeSettings<typeof MINECRAFT_SETTINGS>();
  // One Audio per URL, created on first play (after a user gesture)
  const { urls, players } = useSounds();
  const enabled = !loading && values.sounds !== false;

  return useCallback(
    (key: SoundKey) => {
      const url = urls[key];
      if (!enabled || !url || typeof Audio === 'undefined') return;
      try {
        let audio = players.get(url);
        if (!audio) {
          audio = new Audio(url);
          audio.volume = VOLUME;
          players.set(url, audio);
        }
        audio.currentTime = 0;
        void audio.play()?.catch(() => {});
      } catch {
        // Sound is decoration; errors must not disrupt the UI
      }
    },
    [enabled, urls, players],
  );
}
