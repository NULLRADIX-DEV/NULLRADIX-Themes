// Nerd Font glyphs (subset in assets/fonts/term-symbols.woff2) or Unicode; new ones need a new subset
import type { IconName, NavIconName } from '@nullradix/theme-sdk';
import { useTerminalSettings, type TerminalSettings } from './settings.js';

/** All icons the theme shows: navigation, core icons and status line */
export type GlyphName = NavIconName | IconName | 'clock' | 'claude';

// Nerd Font name as comment (from glyphnames.json), codepoint as the character
const NERD: Record<GlyphName, string> = {
  board: '\u{f0db}', // nf-fa-columns
  dashboard: '\u{f056e}', // nf-md-view_dashboard
  inbox: '\u{f01c}', // nf-fa-inbox
  sessions: '\u{f489}', // nf-oct-terminal
  questions: '\u{f420}', // nf-oct-question
  docs: '\u{f405}', // nf-oct-book
  search: '\u{f422}', // nf-oct-search
  guide: '\u{f494}', // nf-oct-mortar_board
  settings: '\u{f423}', // nf-oct-gear
  doc: '\u{f09ee}', // nf-md-file_document_outline
  plan: '\u{f45e}', // nf-oct-checklist
  glossary: '\u{f061d}', // nf-md-book_alphabet
  adr: '\u{f495}', // nf-oct-law
  file: '\u{f4a5}', // nf-oct-file
  folder: '\u{f07b}', // nf-fa-folder
  folderOpen: '\u{f07c}', // nf-fa-folder_open
  empty: '\u{f02a0}', // nf-md-ghost
  edit: '\u{f448}', // nf-oct-pencil
  comment: '\u{f41f}', // nf-oct-comment
  clock: '\u{f43a}', // nf-oct-clock
  claude: '\u{f167a}', // nf-md-robot_outline
};

// Fallback without the symbol font; U+FE0E keeps characters like ⚙ as text, not emoji
const UNICODE: Record<GlyphName, string> = {
  board: '▦',
  dashboard: '◫',
  inbox: '✉\u{fe0e}',
  sessions: '❯',
  questions: '?',
  docs: '≡',
  search: '⌕',
  guide: '◇',
  settings: '⚙\u{fe0e}',
  doc: '¶',
  plan: '☐',
  glossary: '§',
  adr: '⚖\u{fe0e}',
  file: '·',
  folder: '▸',
  folderOpen: '▾',
  empty: '∅',
  edit: '✎',
  comment: '❝',
  clock: '◷',
  claude: '✻',
};

export const GLYPHS = { nerd: NERD, unicode: UNICODE } as const;

/** Character of an icon for the setting; null for "off" */
export function glyphFor(name: GlyphName, mode: TerminalSettings['icons']): string | null {
  return mode === 'off' ? null : GLYPHS[mode][name];
}

/** An icon as text; theme.css sets color and font via data-glyph */
export function TermGlyph({ name }: { name: GlyphName }) {
  const { icons } = useTerminalSettings();
  const glyph = glyphFor(name, icons);
  if (glyph == null) return null;
  return (
    <span className={`term-glyph term-glyph-${icons}`} data-glyph={name} aria-hidden="true">
      {glyph}
    </span>
  );
}
