// Eigene Einstellungen des Synthwave-Themes; manifest.json hält dasselbe Schema (Test vergleicht beides).
// Die Shell spiegelt die Werte als data-synth-* auf <html>, damit theme.css auch Dialoge und Popovers außerhalb des Rahmens trifft.
import { useEffect, useMemo } from 'react';
import { useThemeSettings, type ThemeSettingsSchema } from '@nullradix/theme-sdk';
import type { SkyPhase } from './sky.js';
import type { CassetteSide } from './cassette.js';

export const SYNTH_SETTINGS = {
  palette: {
    type: 'select',
    label: 'Color scheme',
    options: [
      { value: 'outrun', label: 'Outrun' },
      { value: 'miami', label: 'Miami' },
      { value: 'nightcall', label: 'Nightcall' },
    ],
    default: 'outrun',
  },
  glow: {
    type: 'select',
    label: 'Glow',
    hint: 'Strength of the neon glow on frames and headings',
    options: [
      { value: 'normal', label: 'Normal' },
      { value: 'low', label: 'Subtle' },
      { value: 'high', label: 'Full' },
    ],
    default: 'normal',
  },
  horizon: {
    type: 'select',
    label: 'Horizon',
    hint: 'Neon grid at the bottom edge',
    options: [
      { value: 'animated', label: 'Moving' },
      { value: 'still', label: 'Still' },
      { value: 'off', label: 'Off' },
    ],
    default: 'animated',
  },
  sky: {
    type: 'select',
    label: 'Sky',
    options: [
      { value: 'auto', label: 'By time of day' },
      { value: 'dawn', label: 'Dawn' },
      { value: 'day', label: 'Day' },
      { value: 'dusk', label: 'Dusk' },
      { value: 'night', label: 'Night' },
    ],
    default: 'auto',
  },
  vhs: { type: 'boolean', label: 'VHS effects', hint: 'Scanlines, dark edges and picture noise on page changes', default: false },
  boot: { type: 'boolean', label: 'Start animation', hint: 'Sunrise over the grid while the interface loads', default: true },
} as const satisfies ThemeSettingsSchema;

type Schema = typeof SYNTH_SETTINGS;

/** Gültige Werte aller Einstellungen */
export type SynthSettings = {
  [K in keyof Schema]: Schema[K] extends { type: 'select'; options: readonly { value: infer V }[] } ? V : boolean;
};

// Nimmt gespeicherte Werte nur, wenn sie zum Schema passen; sonst gilt der Default
export function resolveSettings(values: Record<string, unknown>): SynthSettings {
  const out: Record<string, boolean | string> = {};
  for (const [key, setting] of Object.entries(SYNTH_SETTINGS) as [string, Schema[keyof Schema]][]) {
    const value = values[key];
    if (setting.type === 'boolean') out[key] = typeof value === 'boolean' ? value : setting.default;
    else out[key] = typeof value === 'string' && setting.options.some((o) => o.value === value) ? value : setting.default;
  }
  return out as SynthSettings;
}

/** Einstellungen des Themes, immer vollständig (während des Ladens die Defaults) */
export function useSynthSettings(): SynthSettings & { loading: boolean } {
  const { values, loading } = useThemeSettings();
  return useMemo(() => ({ ...resolveSettings(values ?? {}), loading }), [values, loading]);
}

const onOff = (value: boolean) => (value ? 'on' : 'off');

/** Attribute für <html>, auf die theme.css reagiert; data-synth-sky ist die aufgelöste Phase des Himmels,
    data-synth-side die Seite der Kassette (b = Nachtfahrt) */
export function rootAttributes(settings: SynthSettings, sky: SkyPhase, side: CassetteSide = 'A'): Record<string, string> {
  return {
    'data-synth-palette': settings.palette,
    'data-synth-glow': settings.glow,
    'data-synth-horizon': settings.horizon,
    'data-synth-sky': sky,
    'data-synth-vhs': onOff(settings.vhs),
    'data-synth-side': side.toLowerCase(),
  };
}

/** Setzt die Attribute auf <html>, solange der Rahmen steht, und entfernt sie danach wieder */
export function useRootAttributes(settings: SynthSettings, sky: SkyPhase, side: CassetteSide = 'A'): void {
  const attributes = rootAttributes(settings, sky, side);
  const key = JSON.stringify(attributes);
  useEffect(() => {
    const root = document.documentElement;
    const entries = Object.entries(JSON.parse(key) as Record<string, string>);
    for (const [name, value] of entries) root.setAttribute(name, value);
    return () => {
      for (const [name] of entries) root.removeAttribute(name);
    };
  }, [key]);
}
