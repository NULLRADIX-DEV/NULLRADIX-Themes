// Eigene Einstellungen des Terminal-Themes; manifest.json hält dasselbe Schema (Test vergleicht beides).
// Die Shell spiegelt die Werte als data-term-* auf <html>, damit theme.css auch Dialoge und Popovers außerhalb des Rahmens trifft.
import { useEffect, useMemo } from 'react';
import { useThemeSettings, type ThemeSettingsSchema } from '@nullradix/theme-sdk';

export const TERMINAL_SETTINGS = {
  font: {
    type: 'select',
    label: 'Font',
    options: [
      { value: 'jetbrains', label: 'JetBrains Mono' },
      { value: 'plex', label: 'IBM Plex Mono' },
      { value: 'geist', label: 'Geist Mono' },
    ],
    default: 'jetbrains',
  },
  ligatures: { type: 'boolean', label: 'Ligatures', hint: 'Character sequences such as => or != as one glyph (JetBrains Mono and Geist Mono only)', default: false },
  fontSize: {
    type: 'select',
    label: 'Font size',
    options: [
      { value: '12', label: '12 px' },
      { value: '13', label: '13 px' },
      { value: '14', label: '14 px' },
    ],
    default: '13',
  },
  icons: {
    type: 'select',
    label: 'Icons',
    hint: 'Icons in the navigation',
    options: [
      { value: 'nerd', label: 'Nerd Font' },
      { value: 'unicode', label: 'Unicode' },
      { value: 'off', label: 'None' },
    ],
    default: 'nerd',
  },
  palette: {
    type: 'select',
    label: 'Color scheme',
    options: [
      { value: 'github', label: 'GitHub Dark' },
      { value: 'dracula', label: 'Dracula' },
      { value: 'gruvbox', label: 'Gruvbox' },
      { value: 'tokyonight', label: 'Tokyo Night' },
      { value: 'solarized', label: 'Solarized Dark' },
      { value: 'nord', label: 'Nord' },
      { value: 'green', label: 'Phosphor green' },
      { value: 'amber', label: 'Phosphor amber' },
    ],
    default: 'github',
  },
  crt: { type: 'boolean', label: 'CRT monitor', hint: 'Scanlines, a slight glow and dark edges', default: false },
  cursorBlink: { type: 'boolean', label: 'Cursor blinks', default: true },
  typeOutput: { type: 'boolean', label: 'Type output', hint: 'Output of the prompt line appears character by character', default: false },
  boot: { type: 'boolean', label: 'Start animation', hint: 'Boot messages while the interface loads', default: true },
} as const satisfies ThemeSettingsSchema;

type Schema = typeof TERMINAL_SETTINGS;

/** Gültige Werte aller Einstellungen */
export type TerminalSettings = {
  [K in keyof Schema]: Schema[K] extends { type: 'select'; options: readonly { value: infer V }[] } ? V : boolean;
};

// Nimmt gespeicherte Werte nur, wenn sie zum Schema passen; sonst gilt der Default
export function resolveSettings(values: Record<string, unknown>): TerminalSettings {
  const out: Record<string, boolean | string> = {};
  for (const [key, setting] of Object.entries(TERMINAL_SETTINGS) as [string, Schema[keyof Schema]][]) {
    const value = values[key];
    if (setting.type === 'boolean') out[key] = typeof value === 'boolean' ? value : setting.default;
    else out[key] = typeof value === 'string' && setting.options.some((o) => o.value === value) ? value : setting.default;
  }
  return out as TerminalSettings;
}

/** Einstellungen des Themes, immer vollständig (während des Ladens die Defaults) */
export function useTerminalSettings(): TerminalSettings & { loading: boolean } {
  const { values, loading } = useThemeSettings();
  return useMemo(() => ({ ...resolveSettings(values ?? {}), loading }), [values, loading]);
}

const onOff = (value: boolean) => (value ? 'on' : 'off');

/** Attribute für <html>, auf die theme.css reagiert */
export function rootAttributes(settings: TerminalSettings): Record<string, string> {
  return {
    'data-term-font': settings.font,
    'data-term-ligatures': onOff(settings.ligatures),
    'data-term-size': settings.fontSize,
    'data-term-icons': settings.icons,
    'data-term-palette': settings.palette,
    'data-term-crt': onOff(settings.crt),
    'data-term-blink': onOff(settings.cursorBlink),
  };
}

/** Setzt die Attribute auf <html>, solange der Rahmen steht, und entfernt sie danach wieder */
export function useRootAttributes(settings: TerminalSettings): void {
  const attributes = rootAttributes(settings);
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
