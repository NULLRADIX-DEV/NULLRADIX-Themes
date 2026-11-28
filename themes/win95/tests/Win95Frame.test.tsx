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

describe('Shell "Windows 95"', () => {
  it('shows the navigation as desktop icons and the page as a titled window', async () => {
    openApp('/sessions');
    const nav = await screen.findByRole('navigation', { name: 'Main navigation' });
    expect(within(nav).getByRole('link', { name: 'Board' }).getAttribute('href')).toBe('/board');
    expect(screen.getByRole('region', { name: 'NULLRADIX – Sessions' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /NULLRADIX - Sessions/ }).getAttribute('aria-pressed')).toBe('true');
  });

  it('opens the Start menu, moves with the arrow keys and closes with Esc', async () => {
    openApp('/sessions');
    const start = await screen.findByRole('button', { name: 'Start' });
    await userEvent.click(start);
    const menu = screen.getByRole('menu', { name: 'Start' });
    const items = within(menu).getAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual(['Board', 'Dashboard', 'Sessions', 'Settings']);
    expect(document.activeElement).toBe(items[0]);
    await userEvent.keyboard('{ArrowUp}');
    expect(document.activeElement).toBe(items[3]);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(start);
  });

  it('highlights the active entry, switches section via the Start menu and updates the title', async () => {
    openApp('/sessions');
    await userEvent.click(await screen.findByRole('button', { name: 'Start' }));
    const menu = screen.getByRole('menu', { name: 'Start' });
    expect(within(menu).getByRole('menuitem', { name: 'Sessions' }).className).toContain('active');
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Settings' }));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(await screen.findByRole('region', { name: 'NULLRADIX – Settings' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /NULLRADIX - Settings/ })).toBeTruthy();
    expect(window.location.pathname).toBe('/settings');
  });

  it('opens the search from "Search…" in the Start menu', async () => {
    const view = openApp('/sessions', true);
    await userEvent.click(await screen.findByRole('button', { name: 'Start' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Search…' }));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(view.openSearch).toHaveBeenCalledTimes(1);
  });

  it('the Start menu has no search entry without a host search', async () => {
    openApp('/sessions');
    await userEvent.click(await screen.findByRole('button', { name: 'Start' }));
    expect(screen.queryByRole('menuitem', { name: 'Search…' })).toBeNull();
    expect(document.querySelector('.w95-start-sep')).toBeNull();
  });

  it('the Start menu has no guide entry any more', async () => {
    openApp('/sessions');
    await userEvent.click(await screen.findByRole('button', { name: 'Start' }));
    expect(screen.queryByRole('menuitem', { name: 'Guide' })).toBeNull();
  });

  it('minimizes the window to the taskbar and restores it via the task button', async () => {
    openApp('/sessions');
    await userEvent.click(await screen.findByRole('button', { name: 'Minimize' }));
    expect(screen.queryByRole('region', { name: 'NULLRADIX – Sessions' })).toBeNull();
    const task = screen.getByRole('button', { name: /NULLRADIX - Sessions/ });
    expect(task.getAttribute('aria-pressed')).toBe('false');
    await userEvent.click(task);
    expect(screen.getByRole('region', { name: 'NULLRADIX – Sessions' })).toBeTruthy();
  });

  it('toggles between maximized and windowed and remembers the choice', async () => {
    openApp('/sessions');
    await userEvent.click(await screen.findByRole('button', { name: 'Restore' }));
    expect(screen.getByRole('region', { name: 'NULLRADIX – Sessions' }).className).not.toContain('maximized');
    expect(window.localStorage.getItem(WIN95_MAXIMIZED_KEY)).toBe('false');
    await userEvent.click(screen.getByRole('button', { name: 'Maximize' }));
    expect(screen.getByRole('region', { name: 'NULLRADIX – Sessions' }).className).toContain('maximized');
  });
});
