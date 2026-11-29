import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
  boardKey, commonPrefix, completions, parentPath, parseLine, runCommand, type OutputBlock, type TerminalActions, type TerminalBoard,
} from '../src/terminalCommands.js';
import { pathUnderRoot, routeFor } from '../src/useTerminalActions.js';

const BOARDS: TerminalBoard[] = [
  { id: 'b1', name: 'Sprint', project: 'Arches', projectKey: 'ARC', active: true },
  { id: 'b2', name: 'Next Step', project: 'Arches', projectKey: 'ARC', active: false },
  { id: 'b3', name: 'Sprint', project: 'Other', projectKey: 'OTH', active: false },
];

// Actions with a record; path has no leading slash, search is missing like in the 2.0 host
function fakeActions(path = 'board', theme = 'terminal', history: string[] = [], searchAvailable = false) {
  const actions = {
    path: () => path,
    sections: () => [
      { id: 'board' as const, label: 'Board' },
      { id: 'inbox' as const, label: 'My tasks', badge: 3 },
      { id: 'sessions' as const, label: 'Sessions' },
      { id: 'settings' as const, label: 'Settings' },
    ],
    go: vi.fn(),
    openTicket: vi.fn(),
    search: vi.fn(),
    searchAvailable: () => searchAvailable,
    boards: vi.fn(() => BOARDS),
    switchBoard: vi.fn(),
    theme: () => theme,
    setTheme: vi.fn(async () => undefined),
    usage: () => ({ fiveHour: 42, sevenDay: 13 }),
    history: () => history,
  } satisfies TerminalActions;
  return actions;
}

// Output as text, line by line; table columns joined with "|"
function plain(blocks: OutputBlock[] | null): string[] {
  return (blocks ?? []).flatMap((b) => (b.kind === 'line' ? [b.cells.map((c) => c.text).join('')] : b.rows.map((r) => r.map((c) => c.text).join('|'))));
}

describe('Terminal commands', () => {
  it('splits input into words, quoted text stays one word', () => {
    expect(parseLine('new "Build export"  now')).toEqual(['new', 'Build export', 'now']);
    expect(parseLine("grep 'a b'")).toEqual(['grep', 'a b']);
    expect(parseLine('   ')).toEqual([]);
  });

  it('cd changes the section, also by prefixes and the older German aliases', async () => {
    const actions = fakeActions('board/t/ARC-0001');
    expect(await runCommand('cd sess', actions)).toBeNull();
    expect(actions.go).toHaveBeenLastCalledWith('sessions');
    await runCommand('cd einstellungen', actions);
    expect(actions.go).toHaveBeenLastCalledWith('settings');
    await runCommand('cd ~/fragen/', actions);
    expect(actions.go).toHaveBeenLastCalledWith('questions');
    await runCommand('cd ..', actions);
    expect(actions.go).toHaveBeenLastCalledWith('board');
    await runCommand('cd', actions);
    expect(actions.go).toHaveBeenLastCalledWith('board');
  });

  it('cd .. goes up one level, from the ticket to the board', () => {
    expect(parentPath('board/t/ARC-0001')).toBe('board');
    expect(parentPath('docs/handbook/start')).toBe('docs/handbook');
    expect(parentPath('sessions')).toBe('board');
  });

  it('reports unknown sections and commands without triggering anything', async () => {
    const actions = fakeActions();
    expect(plain(await runCommand('cd basement', actions))[0]).toBe('cd: no such section: basement');
    expect(plain(await runCommand('rm -rf /', actions))).toEqual(['command not found: rm', 'help lists all commands']);
    expect(actions.go).not.toHaveBeenCalled();
  });

  it('opens tickets via open or the id alone, in upper case', async () => {
    const actions = fakeActions();
    expect(await runCommand('arc-0002', actions)).toBeNull();
    expect(actions.openTicket).toHaveBeenLastCalledWith('ARC-0002');
    await runCommand('open ARC-0001', actions);
    expect(actions.openTicket).toHaveBeenLastCalledWith('ARC-0001');
    expect(plain(await runCommand('open hello', actions))).toEqual(['open: not a ticket id: hello']);
    expect(plain(await runCommand('open', actions))).toEqual(['open: missing ticket id, e.g. open ARC-0042']);
  });

  it('ls lists the navigation sections with counters', async () => {
    expect(plain(await runCommand('ls', fakeActions()))).toEqual([
      'board/|Board',
      'inbox/|My tasks|[3]',
      'sessions/|Sessions',
      'settings/|Settings',
    ]);
  });

  it('find opens the host search when there is one', async () => {
    const actions = fakeActions('board', 'terminal', [], true);
    expect(await runCommand('find shipping', actions)).toBeNull();
    expect(actions.search).toHaveBeenCalledTimes(1);
  });

  it('find says that the host has no search', async () => {
    const actions = fakeActions();
    expect(plain(await runCommand('find', actions))).toEqual(['find: This host has no search.']);
    expect(actions.search).not.toHaveBeenCalled();
  });

  it('lists and switches boards; duplicate names get the project prefixed', async () => {
    const actions = fakeActions();
    expect(plain(await runCommand('board', actions))).toEqual(['* arches/sprint|Arches', '  next-step|Arches', '  other/sprint|Other']);
    expect(plain(await runCommand('board next', actions))).toEqual(['board → next-step']);
    expect(actions.switchBoard).toHaveBeenCalledWith(BOARDS[1]);
    expect(plain(await runCommand('board none', actions))[0]).toBe('board: unknown board: none');
    expect(boardKey(BOARDS[1]!, BOARDS)).toBe('next-step');
  });

  it('lists exactly the built-in themes and still accepts the older German aliases', async () => {
    const actions = fakeActions('board', 'dark');
    expect(plain(await runCommand('theme', actions))).toEqual(['  nullradix', '  system', '  light', '* dark']);
    expect(plain(await runCommand('theme dunkel', actions))).toEqual(['theme → dark']);
    expect(actions.setTheme).toHaveBeenLastCalledWith('dark');
    expect(plain(await runCommand('theme hell', actions))).toEqual(['theme → light']);
    expect(actions.setTheme).toHaveBeenLastCalledWith('light');
  });

  it('refuses themes the host does not switch to', async () => {
    const actions = fakeActions();
    for (const name of ['night-blue', 'catppuccin', 'win95', 'Ä!']) {
      expect(plain(await runCommand(`theme ${name}`, actions))[0]).toBe(`theme: unknown theme: ${name}`);
    }
    expect(actions.setTheme).not.toHaveBeenCalled();
  });

  it('reports UI errors as output instead of aborting', async () => {
    const actions = { ...fakeActions(), setTheme: vi.fn(async () => Promise.reject(new Error('Saving failed.'))) };
    expect(plain(await runCommand('theme dark', actions))).toEqual(['theme: Saving failed.']);
  });

  it('man cd lists the section aliases', async () => {
    expect(plain(await runCommand('man cd', fakeActions())).join('\n')).toContain('inbox (aufgaben)');
  });

  it('help lists all commands', async () => {
    const names = plain(await runCommand('help', fakeActions())).map((row) => row.split(/[ |]/)[0]);
    expect(names).toEqual(['help', 'man', 'cd', 'ls', 'open', 'find', 'board', 'theme', 'top', 'fetch', 'history', 'cowsay', 'clear']);
  });

  it('completes commands and their arguments', () => {
    const data = { boards: ['arches/sprint', 'next-step'] };
    expect(completions('he', data)).toEqual(['help']);
    expect(completions('cd se', data)).toEqual(['cd sessions', 'cd settings']);
    expect(completions('board n', data)).toEqual(['board next-step']);
    expect(completions('theme li', data)).toEqual(['theme light']);
    expect(completions('theme d', data)).toEqual(['theme dark']);
    expect(completions('theme he', data)).toEqual(['theme hell']);
    expect(completions('theme du', data)).toEqual(['theme dunkel']);
    expect(completions('cd auf', data)).toEqual(['cd aufgaben']);
    expect(completions('cd fr', data)).toEqual(['cd fragen']);
    expect(completions('cd ein', data)).toEqual(['cd einstellungen']);
    expect(completions('find x', data)).toEqual([]);
    expect(commonPrefix(['cd sessions', 'cd settings'])).toBe('cd se');
  });

  it('completes to primary names and offers aliases only when no primary name matches', () => {
    const data = { boards: [] };
    expect(completions('theme d', data)).toEqual(['theme dark']);
    expect(commonPrefix(completions('theme d', data))).toBe('theme dark');
    expect(completions('theme h', data)).toEqual(['theme hell']);
    expect(completions('cd s', data)).toEqual(['cd sessions', 'cd settings']);
    expect(completions('cd e', data)).toEqual(['cd einstellungen']);
    expect(completions('cd a', data)).toEqual(['cd aufgaben']);
  });

  it('reads the path from the address of the flat routes', () => {
    expect(pathUnderRoot('/board', '?ticket=ARC-0001')).toBe('board/t/ARC-0001');
    expect(pathUnderRoot('/board', '')).toBe('board');
    expect(pathUnderRoot('/board/', '?board=b1')).toBe('board');
    expect(pathUnderRoot('/sessions/abc-123')).toBe('sessions/abc-123');
    expect(pathUnderRoot('/settings/')).toBe('settings');
    expect(pathUnderRoot('/')).toBe('');
    expect(pathUnderRoot('/board', `?ticket=${'x'.repeat(65)}`)).toBe('board');
    expect(pathUnderRoot('/sessions/%E0%A4%A')).toBe('sessions/%E0%A4%A');
  });

  it('turns a terminal path into a route of the host', () => {
    expect(routeFor('board')).toBe('/board');
    expect(routeFor('sessions')).toBe('/sessions');
    expect(routeFor('board/t/ARC-0001')).toBe('/board?ticket=ARC-0001');
    expect(routeFor('board/t/A B&C')).toBe('/board?ticket=A%20B%26C');
  });

  it('no longer knows the pages docs and guide', async () => {
    for (const name of ['docs', 'guide', 'anleitung']) {
      const actions = fakeActions();
      expect(plain(await runCommand(`cd ${name}`, actions))[0]).toBe(`cd: no such section: ${name}`);
      expect(actions.go).not.toHaveBeenCalled();
    }
    expect(plain(await runCommand('cd xyz', fakeActions()))[1]).toBe('sections: board  inbox  dashboard  questions  sessions  settings');
  });

  it('fetch (also neofetch) shows logo, board, counters, usage and theme', async () => {
    for (const name of ['fetch', 'neofetch']) {
      const out = plain(await runCommand(name, fakeActions())).join('\n');
      expect(out).toContain('board|sprint · Arches');
      expect(out).toContain('inbox 3');
      expect(out).toContain('claude|5h 42 % · 7d 13 %');
      expect(out).toContain('theme|terminal');
      expect(out).toMatch(/_ __/);
    }
  });

  it('fetch reports the version from manifest.json', async () => {
    const { version } = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
    expect(plain(await runCommand('fetch', fakeActions())).join('\n')).toContain(`shell|nullradix-terminal ${version}`);
  });

  it('fetch shows "off" when Claude usage is missing', async () => {
    const actions = { ...fakeActions(), usage: () => null };
    expect(plain(await runCommand('fetch', actions)).join('\n')).toContain('claude|off');
  });

  it('man explains a command with examples', async () => {
    const out = plain(await runCommand('man cd', fakeActions()));
    expect(out[0]).toBe('CD(1)');
    expect(out.join('\n')).toContain('cd <section> · cd .. · cd ~');
    expect(out.join('\n')).toContain('cd inbox');
    expect(plain(await runCommand('man neofetch', fakeActions()))[0]).toBe('FETCH(1)');
    expect(plain(await runCommand('man', fakeActions()))).toEqual(['man: what manual page do you want? e.g. man cd']);
    expect(plain(await runCommand('man rm', fakeActions()))).toEqual(['man: no manual entry for rm', 'help lists all commands']);
  });

  it('history lists previous commands, numbered', async () => {
    expect(plain(await runCommand('history', fakeActions('board', 'terminal', ['ls', 'cd inbox'])))).toEqual(['   1|ls', '   2|cd inbox']);
    expect(plain(await runCommand('history', fakeActions()))).toEqual(['no commands yet']);
  });

  it('top jumps to the sessions', async () => {
    const actions = fakeActions();
    expect(await runCommand('top', actions)).toBeNull();
    expect(actions.go).toHaveBeenLastCalledWith('sessions');
  });

  it('politely refuses sudo', async () => {
    expect(plain(await runCommand('sudo rm -rf /', fakeActions()))).toEqual(['Nice try.', 'No root here, only tickets.']);
  });

  it('cowsay makes a cow talk', async () => {
    const out = plain(await runCommand('cowsay hello world', fakeActions()));
    expect(out[0]).toBe(' _____________');
    expect(out[1]).toBe('< hello world >');
    expect(out[2]).toBe(' -------------');
    expect(out.join('\n')).toContain('(oo)');
    expect(plain(await runCommand('cowsay', fakeActions()))[1]).toBe('< Moo. >');
  });

  it('completes new commands and names for man', () => {
    const data = { boards: [] };
    expect(completions('neo', data)).toEqual(['neofetch']);
    expect(completions('man th', data)).toEqual(['man theme']);
    expect(completions('to', data)).toEqual(['top']);
  });
});
