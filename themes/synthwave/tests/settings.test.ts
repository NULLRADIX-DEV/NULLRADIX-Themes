// Settings: same schema in manifest.json and code; missing or invalid values give the default
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import theme from '../src/main.js';
import { SYNTH_SETTINGS, resolveSettings, rootAttributes } from '../src/settings.js';

const manifest = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'manifest.json'), 'utf8'));

describe('Synthwave settings', () => {
  it('are the same in the manifest and the ThemeDefinition', () => {
    expect(manifest.settingsSchema).toEqual(SYNTH_SETTINGS);
    expect(theme.settingsSchema).toEqual(SYNTH_SETTINGS);
  });

  it('every select default is one of its options', () => {
    for (const setting of Object.values(SYNTH_SETTINGS)) {
      if (setting.type === 'select') expect(setting.options.map((o) => o.value)).toContain(setting.default);
    }
  });

  it('fills missing values with the default', () => {
    expect(resolveSettings({})).toEqual({
      palette: 'outrun',
      glow: 'normal',
      horizon: 'animated',
      sky: 'auto',
      vhs: false,
      boot: true,
    });
  });

  it('discards invalid values', () => {
    const resolved = resolveSettings({ palette: 'pink', glow: 3, vhs: 'yes', boot: 0, sky: 'night' });
    expect(resolved.palette).toBe('outrun');
    expect(resolved.glow).toBe('normal');
    expect(resolved.vhs).toBe(false);
    expect(resolved.boot).toBe(true);
    expect(resolved.sky).toBe('night');
  });

  it('maps the default values to data-synth-* attributes', () => {
    expect(rootAttributes(resolveSettings({}), 'dusk')).toEqual({
      'data-synth-palette': 'outrun',
      'data-synth-glow': 'normal',
      'data-synth-horizon': 'animated',
      'data-synth-sky': 'dusk',
      'data-synth-vhs': 'off',
      'data-synth-side': 'a',
    });
  });

  it('maps non-default values to data-synth-* attributes', () => {
    expect(rootAttributes(resolveSettings({ palette: 'miami', glow: 'high', horizon: 'off', vhs: true }), 'night', 'B')).toEqual({
      'data-synth-palette': 'miami',
      'data-synth-glow': 'high',
      'data-synth-horizon': 'off',
      'data-synth-sky': 'night',
      'data-synth-vhs': 'on',
      'data-synth-side': 'b',
    });
  });
});
