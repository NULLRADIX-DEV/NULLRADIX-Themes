// Theme entry: Vite builds dist/main.js as ESM; NULLRADIX provides React and the SDK at runtime
import type { ThemeDefinition } from '@nullradix/theme-sdk';
import { MinecraftShell } from './MinecraftShell.js';
import { NavIcon } from './NavIcon.js';
import { THEME_ID } from './resources.js';
import { MINECRAFT_SETTINGS } from './settings.js';

const theme: ThemeDefinition = { id: THEME_ID, slots: { Shell: MinecraftShell, NavIcon }, settingsSchema: MINECRAFT_SETTINGS };

export default theme;
