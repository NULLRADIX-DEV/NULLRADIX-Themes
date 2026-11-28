// Eigene Einstellungen des Minecraft-Themes; manifest.json hält dasselbe Schema (Test vergleicht beides)
import type { ThemeSettingsSchema } from '@nullradix/theme-sdk';

export const MINECRAFT_SETTINGS = {
  sounds: { type: 'boolean', label: 'Sounds', hint: 'Click and menu sounds from Minecraft', default: true },
} as const satisfies ThemeSettingsSchema;
