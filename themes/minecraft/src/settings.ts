// Minecraft theme settings; manifest.json holds the same schema and a test compares both
import type { ThemeSettingsSchema } from '@nullradix/theme-sdk';

export const MINECRAFT_SETTINGS = {
  sounds: { type: 'boolean', label: 'Sounds', hint: 'Click and menu sounds from Minecraft', default: true },
} as const satisfies ThemeSettingsSchema;
