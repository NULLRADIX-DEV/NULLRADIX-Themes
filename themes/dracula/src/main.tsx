import type { ThemeDefinition } from '@nullradix/theme-sdk';
import { draculaMermaid } from './mermaid.js';
import { DRACULA } from './palette.js';
import { DraculaProgress } from './Progress.js';

// Dracula: default UI in the Dracula palette (theme.css); own code for Mermaid and Progress
const draculaTheme: ThemeDefinition = {
  id: 'dracula',
  slots: { Progress: DraculaProgress },
  mermaid: () => draculaMermaid(DRACULA, true),
};

export default draculaTheme;
