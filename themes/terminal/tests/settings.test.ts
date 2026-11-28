// Theme settings: same schema in manifest.json and code; missing or invalid values give the default
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import theme from '../src/main.js';
import { TERMINAL_SETTINGS, resolveSettings, rootAttributes } from '../src/settings.js';

const manifest = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'manifest.json'), 'utf8'));

describe('Terminal settings', () => {
  it('match in the manifest and the ThemeDefinition', () => {
    expect(manifest.settingsSchema).toEqual(TERMINAL_SETTINGS);
    expect(theme.settingsSchema).toEqual(TERMINAL_SETTINGS);
  });

  it('every select default is one of its options', () => {
    for (const setting of Object.values(TERMINAL_SETTINGS)) {
      if (setting.type === 'select') expect(setting.options.map((o) => o.value)).toContain(setting.default);
    }
  });

  it('fills missing values with the default', () => {
    expect(resolveSettings({})).toEqual({
      font: 'jetbrains',
      ligatures: false,
      fontSize: '13',
      icons: 'nerd',
      palette: 'github',
      crt: false,
      cursorBlink: true,
      typeOutput: false,
      boot: true,
    });
  });

  it('discards invalid values', () => {
    const resolved = resolveSettings({ palette: 'pink', crt: 'yes', font: 'plex' });
    expect(resolved.palette).toBe('github');
    expect(resolved.crt).toBe(false);
    expect(resolved.font).toBe('plex');
  });

  it('maps the values to data-term-* attributes', () => {
    expect(rootAttributes(resolveSettings({ crt: true, ligatures: true, palette: 'nord', cursorBlink: false }))).toEqual({
      'data-term-font': 'jetbrains',
      'data-term-ligatures': 'on',
      'data-term-size': '13',
      'data-term-icons': 'nerd',
      'data-term-palette': 'nord',
      'data-term-crt': 'on',
      'data-term-blink': 'off',
    });
  });
});
