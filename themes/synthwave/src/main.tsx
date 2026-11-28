import type { ThemeDefinition } from '@nullradix/theme-sdk';
import { SYNTH_SETTINGS } from './settings.js';
import { SynthShell } from './SynthShell.js';
import { NeonIcon } from './NeonIcon.js';
import { SunriseDrive } from './SunriseDrive.js';
import { LaserProgress } from './LaserProgress.js';
import { synthMermaid } from './mermaid.js';

// Synthwave: 80s neon on dark violet; cassette-deck shell, the rest is the standard UI recolored
const synthwaveTheme: ThemeDefinition = {
  id: 'synthwave',
  slots: {
    Shell: SynthShell,
    NavIcon: ({ name }) => <NeonIcon name={name} />,
    Icon: ({ name }) => <NeonIcon name={name} />,
    Progress: LaserProgress,
    StartAnimation: SunriseDrive,
  },
  settingsSchema: SYNTH_SETTINGS,
  mermaid: synthMermaid,
};

export default synthwaveTheme;
