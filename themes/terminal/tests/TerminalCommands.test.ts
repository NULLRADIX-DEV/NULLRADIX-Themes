import { describe, expect, it, vi } from 'vitest';
import {
  boardKey, commonPrefix, completions, parentPath, parseLine, runCommand, type OutputBlock, type TerminalActions, type TerminalBoard,
} from '../src/terminalCommands.js';
import { pathUnderRoot, routeFor } from '../src/useTerminalActions.js';

const BOARDS: TerminalBoard[] = [
  { id: 'b1', name: 'Sprint', project: 'Arches', projectKey: 'ARC', active: true },
  { id: 'b2', name: 'Nächster Schritt', project: 'Arches', projectKey: 'ARC', active: false },
  { id: 'b3', name: 'Sprint', project: 'Other', projectKey: 'OTH', active: false },
];

// Actions with a record; path has no leading slash, search is missing like in the 2.0 host
function fakeActions(path = 'board', theme = 'terminal', history: string[] = [], searchAvailable = false) {
  const actions = {
    path: () => path,
    sections: () => [
      { id: 'board' as const, label: 'Board' },
      { id: 'inbox' as const, label: 'Meine Aufgaben', badge: 3 },
      { id: 'sessions' as const, label: 'Sessions' },
      { id: 'settings' as const, label: 'Einstellungen' },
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

// Ausgabe als Text, Zeile für Zeile (Tabellenspalten mit „|“ getrennt)
function plain(blocks: OutputBlock[] | null): string[] {
  return (blocks ?? []).flatMap((b) => (b.kind === 'line' ? [b.cells.map((c) => c.text).join('')] : b.rows.map((r) => r.map((c) => c.text).join('|'))));
}

describe('Terminal-Befehle', () => {
  it('zerlegt Eingaben, Text in Anführungszeichen bleibt ein Wort', () => {
    expect(parseLine('new "Export bauen"  jetzt')).toEqual(['new', 'Export bauen', 'jetzt']);
    expect(parseLine("grep 'a b'")).toEqual(['grep', 'a b']);
    expect(parseLine('   ')).toEqual([]);
  });

  it('wechselt mit cd den Bereich, auch über deutsche Namen und Anfänge', async () => {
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

  it('geht mit cd .. eine Stufe nach oben, vom Ticket aufs Board', () => {
    expect(parentPath('board/t/ARC-0001')).toBe('board');
    expect(parentPath('docs/handbuch/start')).toBe('docs/handbuch');
    expect(parentPath('sessions')).toBe('board');
  });

  it('meldet unbekannte Bereiche und Befehle, ohne etwas auszulösen', async () => {
    const actions = fakeActions();
    expect(plain(await runCommand('cd keller', actions))[0]).toBe('cd: kein solcher Bereich: keller');
    expect(plain(await runCommand('rm -rf /', actions))).toEqual(['command not found: rm', 'help zeigt alle Befehle']);
    expect(actions.go).not.toHaveBeenCalled();
  });

  it('öffnet Tickets über open oder die ID allein, in Großbuchstaben', async () => {
    const actions = fakeActions();
    expect(await runCommand('arc-0002', actions)).toBeNull();
    expect(actions.openTicket).toHaveBeenLastCalledWith('ARC-0002');
    await runCommand('open ARC-0001', actions);
    expect(actions.openTicket).toHaveBeenLastCalledWith('ARC-0001');
    expect(plain(await runCommand('open hallo', actions))).toEqual(['open: keine Ticket-ID: hallo']);
    expect(plain(await runCommand('open', actions))).toEqual(['open: Ticket-ID fehlt, z. B. open ARC-0042']);
  });

  it('listet mit ls die Bereiche der Navigation samt Zählern', async () => {
    expect(plain(await runCommand('ls', fakeActions()))).toEqual([
      'board/|Board',
      'inbox/|Meine Aufgaben|[3]',
      'sessions/|Sessions',
      'settings/|Einstellungen',
    ]);
  });

  it('öffnet mit find die Suche des Hosts, wenn er eine hat', async () => {
    const actions = fakeActions('board', 'terminal', [], true);
    expect(await runCommand('find versand', actions)).toBeNull();
    expect(actions.search).toHaveBeenCalledTimes(1);
  });

  it('meldet bei find, dass der Host keine Suche hat', async () => {
    const actions = fakeActions();
    expect(plain(await runCommand('find', actions))).toEqual(['find: Dieser Host hat keine Suche.']);
    expect(actions.search).not.toHaveBeenCalled();
  });

  it('zeigt und wechselt Boards; gleiche Namen bekommen das Projekt davor', async () => {
    const actions = fakeActions();
    expect(plain(await runCommand('board', actions))).toEqual(['* arches/sprint|Arches', '  nächster-schritt|Arches', '  other/sprint|Other']);
    expect(plain(await runCommand('board nächster', actions))).toEqual(['board → nächster-schritt']);
    expect(actions.switchBoard).toHaveBeenCalledWith(BOARDS[1]);
    expect(plain(await runCommand('board keins', actions))[0]).toBe('board: unbekannt: keins');
    expect(boardKey(BOARDS[1]!, BOARDS)).toBe('nächster-schritt');
  });

  it('zeigt genau die eingebauten Themes und wechselt auch mit deutschen Namen', async () => {
    const actions = fakeActions('board', 'dark');
    expect(plain(await runCommand('theme', actions))).toEqual(['  nullradix', '  system', '  light', '* dark']);
    expect(plain(await runCommand('theme dunkel', actions))).toEqual(['Farbschema → dark']);
    expect(actions.setTheme).toHaveBeenLastCalledWith('dark');
    expect(plain(await runCommand('theme hell', actions))).toEqual(['Farbschema → light']);
    expect(actions.setTheme).toHaveBeenLastCalledWith('light');
  });

  it('lehnt Themes ab, auf die der Host nicht wechseln lässt', async () => {
    const actions = fakeActions();
    for (const name of ['nacht-blau', 'catppuccin', 'win95', 'Ä!']) {
      expect(plain(await runCommand(`theme ${name}`, actions))[0]).toBe(`theme: unbekannt: ${name}`);
    }
    expect(actions.setTheme).not.toHaveBeenCalled();
  });

  it('meldet Fehler der Oberfläche als Ausgabe statt abzubrechen', async () => {
    const actions = { ...fakeActions(), setTheme: vi.fn(async () => Promise.reject(new Error('Speichern fehlgeschlagen.'))) };
    expect(plain(await runCommand('theme dark', actions))).toEqual(['theme: Speichern fehlgeschlagen.']);
  });

  it('zeigt mit help alle Befehle', async () => {
    const names = plain(await runCommand('help', fakeActions())).map((row) => row.split(/[ |]/)[0]);
    expect(names).toEqual(['help', 'man', 'cd', 'ls', 'open', 'find', 'board', 'theme', 'top', 'fetch', 'history', 'cowsay', 'clear']);
  });

  it('ergänzt Befehle und Argumente des Befehls', () => {
    const data = { boards: ['arches/sprint', 'nächster-schritt'] };
    expect(completions('he', data)).toEqual(['help']);
    expect(completions('cd se', data)).toEqual(['cd sessions', 'cd settings']);
    expect(completions('board n', data)).toEqual(['board nächster-schritt']);
    expect(completions('theme li', data)).toEqual(['theme light']);
    expect(completions('find x', data)).toEqual([]);
    expect(commonPrefix(['cd sessions', 'cd settings'])).toBe('cd se');
  });

  it('liest den Pfad aus der Adresse der flachen Routen', () => {
    expect(pathUnderRoot('/board', '?ticket=ARC-0001')).toBe('board/t/ARC-0001');
    expect(pathUnderRoot('/board', '')).toBe('board');
    expect(pathUnderRoot('/board/', '?board=b1')).toBe('board');
    expect(pathUnderRoot('/sessions/abc-123')).toBe('sessions/abc-123');
    expect(pathUnderRoot('/settings/')).toBe('settings');
    expect(pathUnderRoot('/')).toBe('');
    expect(pathUnderRoot('/board', `?ticket=${'x'.repeat(65)}`)).toBe('board');
    expect(pathUnderRoot('/sessions/%E0%A4%A')).toBe('sessions/%E0%A4%A');
  });

  it('macht aus einem Terminal-Pfad die Route des Hosts', () => {
    expect(routeFor('board')).toBe('/board');
    expect(routeFor('sessions')).toBe('/sessions');
    expect(routeFor('board/t/ARC-0001')).toBe('/board?ticket=ARC-0001');
    expect(routeFor('board/t/A B&C')).toBe('/board?ticket=A%20B%26C');
  });

  it('kennt die Seiten docs und guide nicht mehr', async () => {
    for (const name of ['docs', 'guide', 'anleitung']) {
      const actions = fakeActions();
      expect(plain(await runCommand(`cd ${name}`, actions))[0]).toBe(`cd: kein solcher Bereich: ${name}`);
      expect(actions.go).not.toHaveBeenCalled();
    }
    expect(plain(await runCommand('cd xyz', fakeActions()))[1]).toBe('Bereiche: board  inbox  dashboard  questions  sessions  settings');
  });

  it('zeigt mit fetch (auch neofetch) Logo, Board, Zähler, Nutzung und Theme', async () => {
    for (const name of ['fetch', 'neofetch']) {
      const out = plain(await runCommand(name, fakeActions())).join('\n');
      expect(out).toContain('board|sprint · Arches');
      expect(out).toContain('inbox 3');
      expect(out).toContain('claude|5h 42 % · 7d 13 %');
      expect(out).toContain('theme|terminal');
      expect(out).toMatch(/_ __/);
    }
  });

  it('zeigt mit fetch „aus“, wenn die Claude-Nutzung fehlt', async () => {
    const actions = { ...fakeActions(), usage: () => null };
    expect(plain(await runCommand('fetch', actions)).join('\n')).toContain('claude|aus');
  });

  it('erklärt mit man einen Befehl samt Beispielen', async () => {
    const out = plain(await runCommand('man cd', fakeActions()));
    expect(out[0]).toBe('CD(1)');
    expect(out.join('\n')).toContain('cd <bereich> · cd .. · cd ~');
    expect(out.join('\n')).toContain('cd inbox');
    expect(plain(await runCommand('man neofetch', fakeActions()))[0]).toBe('FETCH(1)');
    expect(plain(await runCommand('man', fakeActions()))).toEqual(['man: welcher Befehl? z. B. man cd']);
    expect(plain(await runCommand('man rm', fakeActions()))).toEqual(['man: kein Eintrag für rm', 'help zeigt alle Befehle']);
  });

  it('listet mit history die bisherigen Befehle nummeriert', async () => {
    expect(plain(await runCommand('history', fakeActions('board', 'terminal', ['ls', 'cd inbox'])))).toEqual(['   1|ls', '   2|cd inbox']);
    expect(plain(await runCommand('history', fakeActions()))).toEqual(['Noch keine Befehle.']);
  });

  it('springt mit top zu den Sessions', async () => {
    const actions = fakeActions();
    expect(await runCommand('top', actions)).toBeNull();
    expect(actions.go).toHaveBeenLastCalledWith('sessions');
  });

  it('lehnt sudo freundlich ab', async () => {
    expect(plain(await runCommand('sudo rm -rf /', fakeActions()))).toEqual(['Nice try.', 'Hier gibt es keine Root-Rechte – nur Tickets.']);
  });

  it('lässt mit cowsay eine Kuh sprechen', async () => {
    const out = plain(await runCommand('cowsay hallo welt', fakeActions()));
    expect(out[0]).toBe(' ____________');
    expect(out[1]).toBe('< hallo welt >');
    expect(out[2]).toBe(' ------------');
    expect(out.join('\n')).toContain('(oo)');
    expect(plain(await runCommand('cowsay', fakeActions()))[1]).toBe('< Muh. >');
  });

  it('ergänzt neue Befehle und Namen für man', () => {
    const data = { boards: [] };
    expect(completions('neo', data)).toEqual(['neofetch']);
    expect(completions('man th', data)).toEqual(['man theme']);
    expect(completions('to', data)).toEqual(['top']);
  });
});
