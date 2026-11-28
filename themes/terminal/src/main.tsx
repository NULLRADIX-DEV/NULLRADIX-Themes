import type { ThemeDefinition } from '@nullradix/theme-sdk';
import { BootScreen } from './BootScreen.js';
import { TermGlyph } from './glyphs.js';
import { terminalMermaid } from './mermaid.js';
import { TERMINAL_SETTINGS } from './settings.js';
import { TerminalFrame } from './TerminalFrame.js';
import { TerminalProgress } from './TerminalProgress.js';

// Dark terminal: powerline prompt, nav as "ls --icons", vim/tmux status line, boot screen
const terminalTheme: ThemeDefinition = {
  id: 'terminal',
  slots: {
    Shell: TerminalFrame,
    NavIcon: ({ name }) => <TermGlyph name={name} />,
    Icon: ({ name }) => <TermGlyph name={name} />,
    Progress: TerminalProgress,
    StartAnimation: BootScreen,
  },
  settingsSchema: TERMINAL_SETTINGS,
  mermaid: terminalMermaid,
};

export default terminalTheme;
