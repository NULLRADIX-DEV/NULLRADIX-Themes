// GTA settings (mirrored in manifest.json); style and boot also go to localStorage, boot runs first
import { useEffect, useMemo } from 'react';
import { useThemeSettings, type ThemeSettingsSchema } from '@nullradix/theme-sdk';

export const GTA_SETTINGS = {
  style: {
    type: 'select',
    label: 'Style',
    hint: 'Frame in the look of GTA V (pause menu) or San Andreas (menu list)',
    options: [
      { value: 'v', label: 'GTA V' },
      { value: 'sa', label: 'San Andreas' },
    ],
    default: 'v',
  },
  accent: {
    type: 'select',
    label: 'Accent color',
    hint: 'Color of the selection in menu and tabs',
    options: [
      { value: 'blau', label: 'Blue' },
      { value: 'gruen', label: 'Green' },
      { value: 'orange', label: 'Orange' },
    ],
    default: 'blau',
  },
  radar: { type: 'boolean', label: 'Radar', hint: 'Minimap or radar at the bottom left with the tickets of the board', default: true },
  banners: { type: 'boolean', label: 'Banners', hint: 'Mission Passed, Busted, Wasted and phone messages about new questions', default: true },
  boot: { type: 'boolean', label: 'Loading screen', hint: 'Loading screen when the interface opens', default: true },
  cheats: { type: 'boolean', label: 'Cheats', hint: 'Key sequences such as HESOYAM; they change the display only', default: true },
} as const satisfies ThemeSettingsSchema;

type Schema = typeof GTA_SETTINGS;

/** Valid values of all settings */
export type GtaSettings = {
  [K in keyof Schema]: Schema[K] extends { type: 'select'; options: readonly { value: infer V }[] } ? V : boolean;
};

type Style = GtaSettings['style'];

// Takes stored values only when they fit the schema; otherwise the default applies
export function resolveSettings(values: Record<string, unknown>): GtaSettings {
  const out: Record<string, boolean | string> = {};
  for (const [key, setting] of Object.entries(GTA_SETTINGS) as [string, Schema[keyof Schema]][]) {
    const value = values[key];
    if (setting.type === 'boolean') out[key] = typeof value === 'boolean' ? value : setting.default;
    else out[key] = typeof value === 'string' && setting.options.some((o) => o.value === value) ? value : setting.default;
  }
  return out as GtaSettings;
}

/** Theme settings, always complete (defaults while loading) */
export function useGtaSettings(): GtaSettings & { loading: boolean } {
  const { values, loading } = useThemeSettings();
  return useMemo(() => ({ ...resolveSettings(values ?? {}), loading }), [values, loading]);
}

export const STYLE_KEY = 'nullradix-gta-style';
export const BOOT_KEY = 'nullradix-gta-boot';

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private window or blocked storage: carry on without it
  }
}

/** Remembers the style for the next load */
export function rememberStyle(style: Style): void {
  write(STYLE_KEY, style);
}

/** Remembered style; GTA V when missing or invalid */
export function rememberedStyle(): Style {
  return read(STYLE_KEY) === 'sa' ? 'sa' : 'v';
}

/** Remembers whether the loading screen should run */
export function rememberBoot(on: boolean): void {
  write(BOOT_KEY, on ? 'on' : 'off');
}

/** Remembered loading screen switch; on when missing */
export function rememberedBoot(): boolean {
  return read(BOOT_KEY) !== 'off';
}

const onOff = (value: boolean) => (value ? 'on' : 'off');

/** Attributes on <html> that theme.css reacts to; style arrives resolved (see useActiveStyle) */
export function rootAttributes(settings: GtaSettings, style: Style): Record<string, string> {
  return {
    'data-gta-style': style,
    'data-gta-accent': settings.accent,
    'data-gta-radar': onOff(settings.radar),
  };
}

// While settings load, the remembered style applies, then the setting
const activeStyle = (settings: GtaSettings & { loading: boolean }): Style => (settings.loading ? rememberedStyle() : settings.style);

/** Resolved style for components: the setting once loaded, else the remembered one */
export function useActiveStyle(): Style {
  return activeStyle(useGtaSettings());
}

/** Style for slots also rendered without a theme host (remembered there); useThemeSettings throws then */
export function useSlotStyle(): Style {
  let state: ReturnType<typeof useThemeSettings>;
  try {
    state = useThemeSettings();
  } catch {
    return rememberedStyle();
  }
  return state.loading ? rememberedStyle() : resolveSettings(state.values ?? {}).style;
}

/** Sets the attributes on <html> while the frame is mounted and removes them afterwards */
export function useRootAttributes(settings: GtaSettings & { loading: boolean }): void {
  const key = JSON.stringify(rootAttributes(settings, activeStyle(settings)));
  useEffect(() => {
    const root = document.documentElement;
    const entries = Object.entries(JSON.parse(key) as Record<string, string>);
    for (const [name, value] of entries) root.setAttribute(name, value);
    return () => {
      for (const [name] of entries) root.removeAttribute(name);
    };
  }, [key]);
}
