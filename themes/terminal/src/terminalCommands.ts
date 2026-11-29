import type { NavIconName } from '@nullradix/theme-sdk';

/** Color of an output cell; the colors themselves live in theme.css */
export type OutputTone = 'plain' | 'muted' | 'error' | 'ok' | 'id' | 'dir' | 'highlight';

/** Part of an output line */
export interface OutputCell {
  text: string;
  tone?: OutputTone;
}

/** Output: a line of cells in a row, or a table with aligned columns */
export type OutputBlock = { kind: 'line'; cells: OutputCell[] } | { kind: 'table'; rows: OutputCell[][] };

/** Board as the commands see it */
export interface TerminalBoard {
  id: string;
  name: string;
  /** Display name of the project */
  project: string;
  /** Project key for choosing the board */
  projectKey: string;
  active: boolean;
}

/** Section of the main navigation as the host currently shows it */
export interface TerminalSection {
  id: NavIconName;
  label: string;
  badge?: number;
}

/** What commands can trigger and read in the UI, implemented with the theme SDK hooks */
export interface TerminalActions {
  /** Path without a leading slash, such as `board/t/ARC-0001` (route /board?ticket=ARC-0001) */
  path(): string;
  /** Sections of the main navigation with their counters */
  sections(): TerminalSection[];
  go(path: string): void;
  openTicket(id: string): void;
  /** Opens the host's global search, without a query as the SDK cannot pass one */
  search(): void;
  /** Whether the host has a global search (the 2.0 host has none) */
  searchAvailable(): boolean;
  boards(): TerminalBoard[];
  switchBoard(board: TerminalBoard): void;
  /** Selected color scheme, data-theme-mode, like "system" or "terminal" */
  theme(): string | null;
  setTheme(mode: string): Promise<void>;
  /** Claude usage in percent for 5 h and 7 days; null when turned off or unavailable */
  usage(): TerminalUsage | null;
  /** Commands submitted so far, oldest first */
  history(): string[];
}

/** Claude usage as fetch shows it */
export interface TerminalUsage {
  fiveHour: number | null;
  sevenDay: number | null;
}

/** Completion candidates beyond the hard-coded ones */
export interface CompletionData {
  boards: string[];
}

interface Named {
  names: string[];
}

interface Section extends Named {
  route: NavIconName;
}

interface ThemeName extends Named {
  mode: string;
}

interface Command {
  name: string;
  /** Other names, e.g. neofetch for fetch */
  aliases?: string[];
  usage: string;
  summary: string;
  /** Longer description and examples for man */
  details?: string[];
  examples?: string[];
  /** Hidden from help and completion, easter eggs */
  hidden?: boolean;
  run(args: string[], actions: TerminalActions): Promise<OutputBlock[] | null> | OutputBlock[] | null;
  pool?(data: CompletionData): string[];
  /** Offered only when no pool entry matches */
  aliasPool?(data: CompletionData): string[];
}

// Main navigation pages; the first name is shown, the rest are older aliases still working
export const TERMINAL_SECTIONS: Section[] = [
  { route: 'board', names: ['board'] },
  { route: 'inbox', names: ['inbox', 'aufgaben'] },
  { route: 'dashboard', names: ['dashboard'] },
  { route: 'questions', names: ['questions', 'fragen'] },
  { route: 'sessions', names: ['sessions'] },
  { route: 'settings', names: ['settings', 'einstellungen'] },
];

// The themes the host lets a theme switch to: the built-in ones only
export const TERMINAL_THEMES: ThemeName[] = [
  { mode: 'nullradix', names: ['nullradix'] },
  { mode: 'system', names: ['system'] },
  { mode: 'light', names: ['light', 'hell'] },
  { mode: 'dark', names: ['dark', 'dunkel'] },
];

const TICKET_ID = /^[a-z][a-z0-9]*-\d+$/i;

const text = (value: string, tone?: OutputTone): OutputCell => (tone ? { text: value, tone } : { text: value });

const line = (...cells: OutputCell[]): OutputBlock => ({ kind: 'line', cells });

const table = (rows: OutputCell[][]): OutputBlock => ({ kind: 'table', rows });

const fail = (message: string, hint?: string): OutputBlock[] => [line(text(message, 'error')), ...(hint ? [line(text(hint, 'muted'))] : [])];

// Lowercase with dashes for whitespace, to type and complete names
export function slug(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '-');
}

// Splits input into words; quoted text stays one word
export function parseLine(input: string): string[] {
  return [...input.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map((m) => m[1] ?? m[2] ?? m[3]!);
}

// First entry with an exact name match, else the first whose name starts with the input
function findNamed<T extends Named>(list: T[], input: string): T | undefined {
  const wanted = input.toLowerCase();
  return list.find((item) => item.names.includes(wanted)) ?? list.find((item) => item.names.some((name) => name.startsWith(wanted)));
}

// Unique typeable name per board; duplicate names get the project prefixed
export function boardKey(board: TerminalBoard, all: TerminalBoard[]): string {
  const name = slug(board.name);
  return all.filter((b) => slug(b.name) === name).length > 1 ? `${slug(board.project)}/${name}` : name;
}

// Parent path for "cd .."; at the top it stays on the board
export function parentPath(path: string): string {
  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 'board' && parts[1] === 't') return 'board';
  return parts.length > 1 ? parts.slice(0, -1).join('/') : 'board';
}

const help: Command = {
  name: 'help',
  usage: 'help',
  summary: 'show this help',
  details: ['Lists all commands with a short description. For details on one command: man <command>.'],
  run: () => [table(COMMANDS.filter((c) => !c.hidden).map((c) => [text(c.usage, 'ok'), text(c.summary, 'muted')]))],
};

const man: Command = {
  name: 'man',
  usage: 'man <command>',
  summary: 'show the manual page of a command',
  examples: ['man cd', 'man fetch'],
  pool: () => COMMANDS.filter((c) => !c.hidden).map((c) => c.name),
  run: ([name]) => {
    if (!name) return fail('man: what manual page do you want? e.g. man cd');
    const command = commandNamed(name);
    if (!command || command.hidden) return fail(`man: no manual entry for ${name}`, 'help lists all commands');
    return [
      line(text(`${command.name.toUpperCase()}(1)`, 'highlight')),
      line(text('SYNOPSIS', 'dir')),
      line(text(`  ${command.usage}`, 'ok')),
      ...(command.aliases?.length ? [line(text(`  aliases: ${command.aliases.join(', ')}`, 'muted'))] : []),
      line(text('DESCRIPTION', 'dir')),
      ...[command.summary, ...(command.details ?? [])].map((d) => line(text(`  ${d}`))),
      ...(command.examples?.length ? [line(text('EXAMPLES', 'dir')), ...command.examples.map((e) => line(text('  $ ', 'muted'), text(e)))] : []),
    ];
  },
};

const cd: Command = {
  name: 'cd',
  usage: 'cd <section> · cd .. · cd ~',
  summary: 'change section',
  details: [
    'Sections: board, inbox (aufgaben), dashboard, questions (fragen), sessions, settings (einstellungen).',
    'A unique prefix is enough; cd .. goes up one level, cd ~ goes back to the board.',
  ],
  examples: ['cd inbox', 'cd sess', 'cd ..'],
  pool: () => TERMINAL_SECTIONS.map((s) => s.names[0]!),
  aliasPool: () => TERMINAL_SECTIONS.flatMap((s) => s.names.slice(1)),
  run: ([target = '~'], actions) => {
    if (target === '~' || target === '/') {
      actions.go('board');
      return null;
    }
    if (target === '..') {
      actions.go(parentPath(actions.path()));
      return null;
    }
    const section = findNamed(TERMINAL_SECTIONS, target.replace(/^~?\//, '').replace(/\/$/, ''));
    if (!section) return fail(`cd: no such section: ${target}`, `sections: ${TERMINAL_SECTIONS.map((s) => s.names[0]).join('  ')}`);
    actions.go(section.route);
    return null;
  },
};

const ls: Command = {
  name: 'ls',
  usage: 'ls',
  summary: 'list sections with counters',
  run: (_args, actions) => {
    const shown = actions.sections();
    const rows = TERMINAL_SECTIONS.flatMap((s) => {
      const item = shown.find((n) => n.id === s.route);
      if (!item) return [];
      return [[text(`${s.names[0]}/`, 'dir'), text(item.label, 'muted'), ...(item.badge ? [text(`[${item.badge}]`, 'error')] : [])]];
    });
    return rows.length ? [table(rows)] : [line(text('no sections', 'muted'))];
  },
};

const open: Command = {
  name: 'open',
  usage: 'open <ID>',
  summary: 'open a ticket (the id alone works too)',
  examples: ['open ARC-0042', 'ARC-0042'],
  run: ([id], actions) => {
    if (!id) return fail('open: missing ticket id, e.g. open ARC-0042');
    if (!TICKET_ID.test(id)) return fail(`open: not a ticket id: ${id}`);
    actions.openTicket(id.toUpperCase());
    return null;
  },
};

const find: Command = {
  name: 'find',
  usage: 'find',
  summary: 'open search (only if the host has one)',
  run: (_args, actions) => {
    if (!actions.searchAvailable()) return fail('find: This host has no search.');
    actions.search();
    return null;
  },
};

const board: Command = {
  name: 'board',
  usage: 'board [name]',
  summary: 'list or switch boards',
  details: ['Without a name, board lists all boards, the active one marked with *. Duplicate names get the project prefixed.'],
  examples: ['board', 'board sprint'],
  pool: (data) => data.boards,
  run: (args, actions) => {
    const boards = actions.boards();
    const wanted = args.join(' ');
    if (!wanted) {
      if (!boards.length) return [line(text('no boards', 'muted'))];
      return [table(boards.map((b) => [text(`${b.active ? '*' : ' '} ${boardKey(b, boards)}`, b.active ? 'ok' : 'plain'), text(b.project, 'muted')]))];
    }
    const named = boards.map((b) => ({ board: b, names: [boardKey(b, boards), slug(b.name)] }));
    const match = findNamed(named, slug(wanted));
    if (!match) return fail(`board: unknown board: ${wanted}`, `boards: ${named.map((n) => n.names[0]).join('  ')}`);
    actions.switchBoard(match.board);
    return [line(text(`board → ${match.names[0]}`, 'ok'))];
  },
};

const theme: Command = {
  name: 'theme',
  usage: 'theme [name]',
  summary: 'list or switch the color scheme',
  details: ['Switches to a built-in theme (nullradix, system, light, dark). The terminal\'s own options are under Settings.'],
  examples: ['theme', 'theme dark'],
  pool: () => TERMINAL_THEMES.map((t) => t.names[0]!),
  aliasPool: () => TERMINAL_THEMES.flatMap((t) => t.names.slice(1)),
  run: async ([name], actions) => {
    const current = actions.theme();
    if (!name) return [table(TERMINAL_THEMES.map((t) => [text(`${t.mode === current ? '*' : ' '} ${t.names[0]}`, t.mode === current ? 'ok' : 'plain')]))];
    const match = findNamed(TERMINAL_THEMES, name);
    if (!match) return fail(`theme: unknown theme: ${name}`, `themes: ${TERMINAL_THEMES.map((t) => t.names[0]).join('  ')}`);
    await actions.setTheme(match.mode);
    return [line(text(`theme → ${match.names[0]}`, 'ok'))];
  },
};

const clear: Command = {
  name: 'clear',
  usage: 'clear',
  summary: 'close the output (also Esc or Ctrl+L)',
  run: () => null,
};

const top: Command = {
  name: 'top',
  usage: 'top',
  summary: 'show running sessions',
  details: ['Jumps to the Sessions page.'],
  run: (_args, actions) => {
    actions.go('sessions');
    return null;
  },
};

// "nullradix" lettering, figlet font standard
const LOGO = [
  String.raw` _ __   _____  ___   _ ___ `,
  String.raw`| '_ \ / _ \ \/ / | | / __|`,
  String.raw`| | | |  __/>  <| |_| \__ \ `,
  String.raw`|_| |_|\___/_/\_\\__,_|___/`,
];

const percent = (value: number | null) => (value == null ? '–' : `${Math.round(value)} %`);

const fetch: Command = {
  name: 'fetch',
  aliases: ['neofetch'],
  usage: 'fetch',
  summary: 'overview: board, open counters, Claude usage',
  examples: ['fetch'],
  run: (_args, actions) => {
    const active = actions.boards().find((b) => b.active);
    const counts = actions.sections().filter((s) => s.badge).map((s) => `${s.id} ${s.badge}`);
    const usage = actions.usage();
    const info: [string, string][] = [
      ['board', active ? `${slug(active.name)} · ${active.project}` : 'none'],
      ['path', `~/${actions.path()}`],
      ['open', counts.length ? counts.join(' · ') : 'nothing'],
      ['claude', usage ? `5h ${percent(usage.fiveHour)} · 7d ${percent(usage.sevenDay)}` : 'off'],
      ['theme', actions.theme() ?? 'system'],
      ['shell', `nullradix-terminal ${__TERMINAL_VERSION__}`],
    ];
    const width = Math.max(...LOGO.map((l) => l.length));
    const rows = Array.from({ length: Math.max(LOGO.length, info.length) }, (_, i) => {
      const [key, value] = info[i] ?? ['', ''];
      return [text((LOGO[i] ?? '').padEnd(width), 'ok'), text(key, 'dir'), text(value)];
    });
    return [table(rows)];
  },
};

const history: Command = {
  name: 'history',
  usage: 'history',
  summary: 'list previous commands (↑↓ browses them)',
  run: (_args, actions) => {
    const entries = actions.history();
    if (!entries.length) return [line(text('no commands yet', 'muted'))];
    return [table(entries.map((entry, i) => [text(String(i + 1).padStart(4), 'muted'), text(entry)]))];
  },
};

// The cowsay cow; the speech bubble above it is as wide as the text
const COW = [
  String.raw`        \   ^__^`,
  String.raw`         \  (oo)\_______`,
  String.raw`            (__)\       )\/\ `,
  String.raw`                ||----w |`,
  String.raw`                ||     ||`,
];

const cowsay: Command = {
  name: 'cowsay',
  usage: 'cowsay [text]',
  summary: 'make a cow say something',
  examples: ['cowsay Moo!'],
  run: (args) => {
    const said = args.join(' ') || 'Moo.';
    const bubble = [` ${'_'.repeat(said.length + 2)}`, `< ${said} >`, ` ${'-'.repeat(said.length + 2)}`];
    return [...bubble, ...COW].map((l) => line(text(l)));
  },
};

const sudo: Command = {
  name: 'sudo',
  usage: 'sudo',
  summary: 'root privileges',
  hidden: true,
  run: () => [line(text('Nice try.', 'error')), line(text('No root here, only tickets.', 'muted'))],
};

const COMMANDS: Command[] = [help, man, cd, ls, open, find, board, theme, top, fetch, history, cowsay, clear, sudo];

function commandNamed(name: string): Command | undefined {
  const wanted = name.toLowerCase();
  return COMMANDS.find((c) => c.name === wanted || c.aliases?.includes(wanted));
}

// Runs one input line; null closes the output, otherwise the blocks to show
export async function runCommand(input: string, actions: TerminalActions): Promise<OutputBlock[] | null> {
  const [name, ...args] = parseLine(input);
  if (!name) return null;
  if (TICKET_ID.test(name) && args.length === 0) return open.run([name], actions);
  const command = commandNamed(name);
  if (!command) return fail(`command not found: ${name}`, 'help lists all commands');
  try {
    return await command.run(args, actions);
  } catch (error) {
    return fail(`${command.name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// Full inputs matching the typed text; argument aliases only complete when no primary name matches
export function completions(value: string, data: CompletionData): string[] {
  const match = /^(\S*)(\s+)(.*)$/.exec(value);
  if (!match) {
    const prefix = value.toLowerCase();
    return COMMANDS.filter((c) => !c.hidden).flatMap((c) => [c.name, ...(c.aliases ?? [])]).filter((c) => c.startsWith(prefix));
  }
  const [, name, gap, rest] = match as unknown as [string, string, string, string];
  const command = commandNamed(name);
  const prefix = rest.toLowerCase();
  const matching = (pool: string[]) => [...new Set(pool)].filter((c) => c.toLowerCase().startsWith(prefix));
  const primary = matching(command?.pool?.(data) ?? []);
  const found = primary.length ? primary : matching(command?.aliasPool?.(data) ?? []);
  return found.map((c) => `${name}${gap}${c}`);
}

// Longest case-insensitive common prefix of the candidates, spelled as in the first one
export function commonPrefix(values: string[]): string {
  if (!values.length) return '';
  return values.reduce((common, value) => {
    let i = 0;
    while (i < common.length && common[i]!.toLowerCase() === value[i]?.toLowerCase()) i++;
    return common.slice(0, i);
  });
}
