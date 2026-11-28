// @vitest-environment jsdom
// Shell of the package in a stateful host: installed like after main.js loaded, with flat routes
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderShell } from '../../../tests/helpers/shellHarness.js';
import theme from '../src/main.js';
import { page } from '../src/useTerminalActions.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete document.documentElement.dataset.themeMode;
  for (const name of [...document.documentElement.getAttributeNames()]) if (name.startsWith('data-term-')) document.documentElement.removeAttribute(name);
});

// Renders the shell on a route; the theme settings are the stored values
function openApp(path: string, themeSettings: Record<string, boolean | string> = {}, search = false) {
  return renderShell(theme, { path, themeSettings, search });
}

const prompt = () => screen.findByRole('textbox', { name: 'Befehl (help zeigt alle Befehle)' });

// Tippt einen Befehl in die Prompt-Zeile und schickt ihn ab
async function type(command: string) {
  await userEvent.click(await prompt());
  await userEvent.keyboard(`${command}{Enter}`);
}

describe('Rahmen „Terminal“', () => {
  it('zeigt Prompt mit Board und Pfad, die Navigation als Liste und die Statuszeile', async () => {
    openApp('/sessions');
    await prompt();
    await waitFor(() => expect(screen.getByText('nullradix@sprint')).toBeTruthy());
    expect(screen.getByText('~/sessions')).toBeTruthy();
    const nav = screen.getByRole('navigation', { name: 'Hauptnavigation' });
    expect(within(nav).getByRole('link', { name: 'Board' }).getAttribute('href')).toBe('/board');
    expect(nav.textContent).toContain('$ ls --icons ~/');
    expect(screen.getByText('SESSIONS')).toBeTruthy();
  });

  it('wechselt mit cd den Bereich über die flache Route', async () => {
    const view = openApp('/sessions');
    await type('cd inbox');
    await waitFor(() => expect(screen.getByText('~/inbox')).toBeTruthy());
    expect(screen.getByText('INBOX')).toBeTruthy();
    expect(view.navigate).toHaveBeenLastCalledWith('/inbox');
    expect(window.location.pathname).toBe('/inbox');
  });

  it('öffnet mit einer Ticket-ID das Ticket auf dem Board', async () => {
    const view = openApp('/sessions');
    await type('ARC-0042');
    await waitFor(() => expect(screen.getByText('~/board/t/ARC-0042')).toBeTruthy());
    expect(view.navigate).toHaveBeenLastCalledWith('/board?ticket=ARC-0042');
  });

  it('meldet unbekannte Befehle in der Ausgabe; Esc schließt sie', async () => {
    openApp('/sessions');
    await type('make me a sandwich');
    const log = await screen.findByRole('log', { name: 'Ausgabe' });
    expect(log.textContent).toContain('command not found: make');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('log')).toBeNull();
  });

  it('ergänzt mit Tab und holt mit ↑ den letzten Befehl zurück', async () => {
    openApp('/sessions');
    const input = (await prompt()) as HTMLInputElement;
    await userEvent.click(input);
    await userEvent.keyboard('he{Tab}');
    expect(input.value).toBe('help ');
    await userEvent.keyboard('{Enter}');
    expect((await screen.findByRole('log')).textContent).toContain('Bereich wechseln');
    await userEvent.keyboard('{ArrowUp}');
    expect(input.value).toBe('help');
  });

  it('springt mit „/“ in die Prompt-Zeile', async () => {
    openApp('/sessions');
    const input = await prompt();
    (document.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard('/');
    expect(document.activeElement).toBe(input);
  });

  it('meldet mit find, dass der Host keine Suche hat, und zeigt keinen Suchhinweis', async () => {
    const view = openApp('/sessions');
    await type('find');
    expect((await screen.findByRole('log', { name: 'Ausgabe' })).textContent).toContain('find: Dieser Host hat keine Suche.');
    expect(view.openSearch).not.toHaveBeenCalled();
    expect(document.querySelector('.term-keys')?.textContent).not.toContain('Suchen');
  });

  it('öffnet mit find die Suche des Hosts, wenn er eine hat', async () => {
    const view = openApp('/sessions', {}, true);
    await type('find');
    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(view.openSearch).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.term-keys')?.textContent).toContain('Suchen');
  });

  it('listet mit board die Boards des Hosts, das gewählte mit Stern', async () => {
    openApp('/sessions');
    await waitFor(async () => expect(screen.getByText('nullradix@sprint')).toBeTruthy());
    await type('board');
    const log = await screen.findByRole('log', { name: 'Ausgabe' });
    expect(log.textContent).toContain('* sprint');
    expect(log.textContent).toContain('nächster');
  });

  it('wechselt mit board <name> das Board über den Host mit String-ID', async () => {
    const view = openApp('/sessions');
    await type('board nächster');
    await waitFor(() => expect(view.choose).toHaveBeenCalledWith({ project: 'ARC', board: 'b2' }));
    await waitFor(() => expect(screen.getByText('nullradix@nächster-schritt')).toBeTruthy());
  });

  it('speichert mit theme das Farbschema über die Einstellungen; danach gilt der Rahmen des neuen Schemas', async () => {
    const reload = vi.spyOn(page, 'reload').mockImplementation(() => undefined);
    const view = openApp('/sessions');
    await type('theme dunkel');
    await waitFor(() => expect(view.update).toHaveBeenCalledWith({ theme: 'dark' }));
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('textbox', { name: 'Befehl (help zeigt alle Befehle)' })).toBeNull();
  });

  it('zeigt im Status-Segment, ob der letzte Befehl geklappt hat', async () => {
    openApp('/sessions');
    await prompt();
    expect(document.querySelector('.term-seg-status')).toBeNull();
    await type('gibtsnicht');
    await waitFor(() => expect(screen.getByTitle('Letzter Befehl fehlgeschlagen').textContent).toBe('✗'));
    await type('ls');
    await waitFor(() => expect(screen.getByTitle('Letzter Befehl erfolgreich').textContent).toBe('✓'));
  });

  it('legt die Einstellungen des Themes als data-term-* auf <html> und räumt sie beim Wechsel weg', async () => {
    vi.spyOn(page, 'reload').mockImplementation(() => undefined);
    openApp('/sessions', { palette: 'dracula', crt: true, icons: 'unicode' });
    await prompt();
    const root = document.documentElement;
    await waitFor(() => expect(root.getAttribute('data-term-palette')).toBe('dracula'));
    expect(root.getAttribute('data-term-crt')).toBe('on');
    expect(root.getAttribute('data-term-font')).toBe('jetbrains');
    expect(root.getAttribute('data-term-icons')).toBe('unicode');
    await type('theme dunkel');
    await waitFor(() => expect(root.getAttribute('data-term-palette')).toBeNull());
  });

  it('zeigt Symbole vor den Einträgen der Navigation, mit „keine“ gar keine', async () => {
    openApp('/sessions');
    const nav = await screen.findByRole('navigation', { name: 'Hauptnavigation' });
    await waitFor(() => expect(nav.querySelector('[data-glyph="sessions"]')?.textContent).toBe(''));
    expect(nav.textContent).toContain('$ ls --icons ~/');
    cleanup();
    openApp('/sessions', { icons: 'off' });
    const bare = await screen.findByRole('navigation', { name: 'Hauptnavigation' });
    await waitFor(() => expect(bare.textContent).toContain('$ ls ~/'));
    expect(bare.querySelector('.term-glyph')).toBeNull();
  });

  it('färbt die Statuszeile nach dem Bereich und schaltet getippte Ausgabe per Einstellung', async () => {
    openApp('/sessions', { typeOutput: true });
    await prompt();
    expect(document.querySelector('.term-statusline')?.getAttribute('data-section')).toBe('sessions');
    await type('help');
    await waitFor(() => expect(screen.getByRole('log').className).toContain('term-typing'));
  });
});
