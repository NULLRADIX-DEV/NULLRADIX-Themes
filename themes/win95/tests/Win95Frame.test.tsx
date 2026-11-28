// @vitest-environment jsdom
// Shell of the package in a stateful host: installed like after main.js loaded, with flat routes
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderShell } from '../../../tests/helpers/shellHarness.js';
import theme from '../src/main.js';
import { WIN95_MAXIMIZED_KEY } from '../src/Win95Frame.js';

beforeEach(() => {
  window.localStorage.removeItem(WIN95_MAXIMIZED_KEY);
});

afterEach(cleanup);

// Renders the shell in the scheme "Windows 95"
function openApp(path: string, search = false) {
  return renderShell(theme, { path, search });
}

describe('Rahmen „Windows 95“', () => {
  it('zeigt die Navigation als Desktop-Symbole und die Seite als Fenster mit Titel', async () => {
    openApp('/sessions');
    const nav = await screen.findByRole('navigation', { name: 'Hauptnavigation' });
    expect(within(nav).getByRole('link', { name: 'Board' }).getAttribute('href')).toBe('/board');
    expect(screen.getByRole('region', { name: 'NULLRADIX – Sessions' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /NULLRADIX - Sessions/ }).getAttribute('aria-pressed')).toBe('true');
  });

  it('öffnet das Startmenü, wandert mit den Pfeiltasten und schließt mit Esc', async () => {
    openApp('/sessions');
    const start = await screen.findByRole('button', { name: 'Start' });
    await userEvent.click(start);
    const menu = screen.getByRole('menu', { name: 'Start' });
    const items = within(menu).getAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual(['Board', 'Dashboard', 'Sessions', 'Einstellungen']);
    expect(document.activeElement).toBe(items[0]);
    await userEvent.keyboard('{ArrowUp}');
    expect(document.activeElement).toBe(items[3]);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(start);
  });

  it('hebt den aktiven Eintrag hervor, wechselt über das Startmenü den Bereich und passt den Titel an', async () => {
    openApp('/sessions');
    await userEvent.click(await screen.findByRole('button', { name: 'Start' }));
    const menu = screen.getByRole('menu', { name: 'Start' });
    expect(within(menu).getByRole('menuitem', { name: 'Sessions' }).className).toContain('active');
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Einstellungen' }));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(await screen.findByRole('region', { name: 'NULLRADIX – Einstellungen' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /NULLRADIX - Einstellungen/ })).toBeTruthy();
    expect(window.location.pathname).toBe('/settings');
  });

  it('öffnet über „Suchen …“ im Startmenü die Suche', async () => {
    const view = openApp('/sessions', true);
    await userEvent.click(await screen.findByRole('button', { name: 'Start' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Suchen …' }));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(view.openSearch).toHaveBeenCalledTimes(1);
  });

  it('zeigt im Startmenü kein Suchen ohne Suche des Hosts', async () => {
    openApp('/sessions');
    await userEvent.click(await screen.findByRole('button', { name: 'Start' }));
    expect(screen.queryByRole('menuitem', { name: 'Suchen …' })).toBeNull();
    expect(document.querySelector('.w95-start-sep')).toBeNull();
  });

  it('zeigt im Startmenü keine Anleitung mehr, die es im Host nicht gibt', async () => {
    openApp('/sessions');
    await userEvent.click(await screen.findByRole('button', { name: 'Start' }));
    expect(screen.queryByRole('menuitem', { name: 'Anleitung' })).toBeNull();
  });

  it('minimiert das Fenster in die Taskleiste und holt es über den Task-Knopf zurück', async () => {
    openApp('/sessions');
    await userEvent.click(await screen.findByRole('button', { name: 'Minimieren' }));
    expect(screen.queryByRole('region', { name: 'NULLRADIX – Sessions' })).toBeNull();
    const task = screen.getByRole('button', { name: /NULLRADIX - Sessions/ });
    expect(task.getAttribute('aria-pressed')).toBe('false');
    await userEvent.click(task);
    expect(screen.getByRole('region', { name: 'NULLRADIX – Sessions' })).toBeTruthy();
  });

  it('wechselt zwischen maximiert und Fenster und merkt sich die Wahl', async () => {
    openApp('/sessions');
    await userEvent.click(await screen.findByRole('button', { name: 'Wiederherstellen' }));
    expect(screen.getByRole('region', { name: 'NULLRADIX – Sessions' }).className).not.toContain('maximized');
    expect(window.localStorage.getItem(WIN95_MAXIMIZED_KEY)).toBe('false');
    await userEvent.click(screen.getByRole('button', { name: 'Maximieren' }));
    expect(screen.getByRole('region', { name: 'NULLRADIX – Sessions' }).className).toContain('maximized');
  });
});
