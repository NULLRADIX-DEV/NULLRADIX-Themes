import type { ThemeDefinition } from '@nullradix/theme-sdk';
import { GTA_SETTINGS } from './settings.js';
import { GtaShell } from './GtaShell.js';
import { gtaMermaid } from './mermaid.js';
import { GtaIcon, GtaNavIcon, GtaProgress, GtaStartAnimation } from './slots.js';

// GTA theme: NULLRADIX as GTA V (pause menu) or San Andreas (menu list); theme.css styles core pages
const gtaTheme: ThemeDefinition = {
  id: 'gta',
  slots: {
    Shell: GtaShell,
    NavIcon: GtaNavIcon,
    Icon: GtaIcon,
    Progress: GtaProgress,
    StartAnimation: GtaStartAnimation,
  },
  settingsSchema: GTA_SETTINGS,
  mermaid: gtaMermaid,
};

export default gtaTheme;
