import type { ThemeDefinition } from '@nullradix/theme-sdk';
import { draculaMermaid } from './mermaid.js';
import { ALUCARD } from './palette.js';
import { DraculaProgress } from './Progress.js';

// Alucard: default UI in the light Dracula palette (theme.css); own code for Mermaid and Progress
const alucardTheme: ThemeDefinition = {
  id: 'alucard',
  slots: { Progress: DraculaProgress },
  mermaid: () => draculaMermaid(ALUCARD, false),
};

export default alucardTheme;
