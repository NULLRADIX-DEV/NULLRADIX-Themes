// @vitest-environment jsdom
// Theme settings: missing or invalid values give the default; style and boot switch survive reloads
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BOOT_KEY,
  GTA_SETTINGS,
  STYLE_KEY,
  rememberBoot,
  rememberStyle,
  rememberedBoot,
  rememberedStyle,
  resolveSettings,
  rootAttributes,
} from '../src/settings.js';

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('GTA settings', () => {
  it('every select default is one of its options', () => {
    for (const setting of Object.values(GTA_SETTINGS)) {
      if (setting.type === 'select') expect(setting.options.map((o) => o.value)).toContain(setting.default);
    }
  });

  it('fills missing values with the default', () => {
    expect(resolveSettings({})).toEqual({ style: 'v', accent: 'blau', radar: true, banners: true, boot: true, cheats: true });
  });

  it('drops invalid values', () => {
    const resolved = resolveSettings({ style: 'iv', accent: 'red', radar: 'off', banners: 0, boot: false, cheats: false });
    expect(resolved).toEqual({ style: 'v', accent: 'blau', radar: true, banners: true, boot: false, cheats: false });
  });

  it('maps the defaults to data-gta-* attributes', () => {
    expect(rootAttributes(resolveSettings({}), 'v')).toEqual({
      'data-gta-style': 'v',
      'data-gta-accent': 'blau',
      'data-gta-radar': 'on',
    });
  });

  it('maps other values; the style comes as its own argument', () => {
    expect(rootAttributes(resolveSettings({ style: 'v', accent: 'gruen', radar: false }), 'sa')).toEqual({
      'data-gta-style': 'sa',
      'data-gta-accent': 'gruen',
      'data-gta-radar': 'off',
    });
  });
});

describe('remembered style and loading screen', () => {
  it('defaults to GTA V and loading screen on without an entry', () => {
    expect(rememberedStyle()).toBe('v');
    expect(rememberedBoot()).toBe(true);
  });

  it('stores style and switch under their own keys', () => {
    rememberStyle('sa');
    rememberBoot(false);
    expect(window.localStorage.getItem(STYLE_KEY)).toBe('sa');
    expect(STYLE_KEY).toBe('nullradix-gta-style');
    expect(BOOT_KEY).toBe('nullradix-gta-boot');
    expect(rememberedStyle()).toBe('sa');
    expect(rememberedBoot()).toBe(false);
    rememberStyle('v');
    rememberBoot(true);
    expect(rememberedStyle()).toBe('v');
    expect(rememberedBoot()).toBe(true);
  });

  it('an invalid remembered style gives GTA V', () => {
    window.localStorage.setItem(STYLE_KEY, 'vice-city');
    expect(rememberedStyle()).toBe('v');
  });

  it('swallows storage errors', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => rememberStyle('sa')).not.toThrow();
    expect(() => rememberBoot(false)).not.toThrow();
    expect(rememberedStyle()).toBe('v');
    expect(rememberedBoot()).toBe(true);
  });
});
