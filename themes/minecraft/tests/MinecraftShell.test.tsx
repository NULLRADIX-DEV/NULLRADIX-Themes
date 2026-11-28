// @vitest-environment jsdom
// Menu layout: hotbar as main nav via click, keys 1–9, wheel; title menu focus, page panel, NavIcon
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeHostProvider, type NavItem, type ShellProps, type ThemeHost } from '@nullradix/theme-sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MinecraftResources } from '../src/resources.js';

const resources = vi.hoisted(() => ({ current: null as unknown as MinecraftResources }));

vi.mock('../src/resources.js', async (importOriginal) => {
  const original = await importOriginal<typeof import('../src/resources.js')>();
  return { ...original, useMinecraftResources: () => resources.current };
});

const { MINECRAFT_ENTRIES } = await import('../src/resources.js');
const { NAV_ITEM_TEXTURE } = await import('../src/navIcons.js');
const { default: theme } = await import('../src/main.js');
const { MinecraftShell } = await import('../src/MinecraftShell.js');
const { NavIcon } = await import('../src/NavIcon.js');
const { ResourcesProvider } = await import('../src/context.js');

const urls = Object.fromEntries(MINECRAFT_ENTRIES.map((e, i) => [e, `/api/themes/minecraft/fetch?i=${i}`]));
const soundUrls = { click: '/snd/click', menuOpen: '/snd/menu', hotbar: '/snd/pop' };
const ready: MinecraftResources = { phase: 'ready', done: 21, total: 21, urls, soundUrls, error: null, retry: () => {} };

const NAV: Array<[NavItem['id'], string]> = [
  ['board', 'Board'],
  ['inbox', 'Inbox'],
  ['dashboard', 'Dashboard'],
  ['questions', 'Questions'],
  ['sessions', 'Sessions'],
  ['settings', 'Settings'],
];

// Host with 6 targets and no search like the real one; `active` null means the title screen
function fakeHost(active: NavItem['id'] | null = 'board', search = false): ThemeHost {
  return {
    nav: NAV.map(([id, label]) => ({ id, label, href: `/${id}`, active: id === active })),
    boards: { current: null, projects: [], boards: [], loading: false, choose: vi.fn() },
    usage: { enabled: false, available: false, reason: null, fiveHour: null, sevenDay: null },
    settings: { values: null, loading: true, update: vi.fn(async () => {}) },
    themeSettings: { values: {}, loading: false, set: vi.fn(async () => {}) },
    colorScheme: { scheme: 'dark', themeId: 'minecraft', mode: 'minecraft' },
    navigate: vi.fn(),
    openSearch: vi.fn(),
    parts: {
      search: search ? <button type="button">part-search</button> : null,
      boardSwitcher: <span>part-board</span>,
      usage: <span>part-usage</span>,
      navItems: {},
      outlet: <p>part-page</p>,
      connection: <span>part-banner</span>,
      status: <span>part-status</span>,
    },
  };
}

function renderShell(host: ThemeHost) {
  const props: ShellProps = { pid: 'p1', nav: null, content: null, parts: host.parts };
  return render(
    <ThemeHostProvider value={host}>
      <MinecraftShell {...props} />
    </ThemeHostProvider>,
  );
}

// Played sounds as a list of URLs; Audio is mocked, never real sound
let played: string[];

beforeEach(() => {
  resources.current = ready;
  played = [];
  vi.stubGlobal(
    'Audio',
    vi.fn(function (this: { src: string; play: () => Promise<void> }, src: string) {
      this.src = src;
      this.play = () => {
        played.push(src);
        return Promise.resolve();
      };
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Theme definition', () => {
  it('replaces the Shell and NavIcon slots', () => {
    expect(Object.keys(theme.slots).sort()).toEqual(['NavIcon', 'Shell']);
  });

  it('manifest.json names the Shell and NavIcon slots', () => {
    const manifest = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'manifest.json'), 'utf8')) as { slots: string[] };
    expect(manifest.slots).toEqual(['Shell', 'NavIcon']);
  });
});

describe('Hotbar', () => {
  it('is the main navigation with one slot per page in the order of the host', () => {
    renderShell(fakeHost());
    const hotbar = screen.getByRole('navigation', { name: 'Main navigation' });
    const links = within(hotbar).getAllByRole('link');
    expect(links).toHaveLength(6);
    expect(links.map((l) => l.getAttribute('href'))).toEqual(NAV.map(([id]) => `/${id}`));
    expect(links[1].textContent).toContain('Inbox');
  });

  it('the active slot has aria-current=page and the selection frame', () => {
    renderShell(fakeHost('sessions'));
    const hotbar = screen.getByRole('navigation', { name: 'Main navigation' });
    const active = within(hotbar).getByRole('link', { current: 'page' });
    expect(active.getAttribute('href')).toBe('/sessions');
    expect(active.classList.contains('mc-hotbar-slot--selected')).toBe(true);
    expect(hotbar.querySelectorAll('.mc-hotbar-slot--selected')).toHaveLength(1);
  });

  it('clicking a slot switches the page', () => {
    const host = fakeHost();
    renderShell(host);
    const hotbar = screen.getByRole('navigation', { name: 'Main navigation' });
    fireEvent.click(within(hotbar).getByRole('link', { name: /Sessions/ }));
    expect(host.navigate).toHaveBeenCalledWith('/sessions');
  });

  it('keys 1–9 pick the slot, not in inputs and not with Ctrl/Alt', () => {
    const host = fakeHost();
    const { container } = renderShell(host);
    fireEvent.keyDown(document.body, { key: '3' });
    expect(host.navigate).toHaveBeenLastCalledWith('/dashboard');
    fireEvent.keyDown(document.body, { key: '6' });
    expect(host.navigate).toHaveBeenLastCalledWith('/settings');
    // there is no seventh field
    fireEvent.keyDown(document.body, { key: '9' });
    expect(host.navigate).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(document.body, { key: '2', ctrlKey: true });
    fireEvent.keyDown(document.body, { key: '2', altKey: true });
    const input = document.createElement('input');
    container.appendChild(input);
    fireEvent.keyDown(input, { key: '2' });
    expect(host.navigate).toHaveBeenCalledTimes(2);
  });

  it('mouse wheel over the hotbar moves to the neighbour, wrapping at the edges', () => {
    const host = fakeHost('board');
    renderShell(host);
    const hotbar = screen.getByRole('navigation', { name: 'Main navigation' });
    fireEvent.wheel(hotbar, { deltaY: 100 });
    expect(host.navigate).toHaveBeenLastCalledWith('/inbox');
    cleanup();

    const host2 = fakeHost('board');
    renderShell(host2);
    fireEvent.wheel(screen.getByRole('navigation', { name: 'Main navigation' }), { deltaY: -100 });
    expect(host2.navigate).toHaveBeenLastCalledWith('/settings');
  });

  it('shows the item icons via the asset proxy', () => {
    renderShell(fakeHost());
    const hotbar = screen.getByRole('navigation', { name: 'Main navigation' });
    const icons = hotbar.querySelectorAll('img');
    expect(icons).toHaveLength(6);
    expect(icons[0].getAttribute('src')).toBe(urls[NAV_ITEM_TEXTURE.board]);
  });
});

describe('Title menu', () => {
  it('"Menu" button opens the main menu with all targets and "Search…", focus on the first item', async () => {
    const user = userEvent.setup();
    renderShell(fakeHost('board', true));
    expect(screen.queryByRole('menu', { name: 'Main menu' })).toBeNull();
    const button = screen.getByRole('button', { name: 'Menu' });
    expect(button.getAttribute('aria-haspopup')).toBe('menu');
    await user.click(button);
    const menu = screen.getByRole('menu', { name: 'Main menu' });
    const items = within(menu).getAllByRole('menuitem');
    expect(items).toHaveLength(7);
    expect(items[6].textContent).toContain('Search…');
    expect(document.activeElement).toBe(items[0]);
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });

  it('without a host search the main menu holds only the targets', async () => {
    const user = userEvent.setup();
    renderShell(fakeHost());
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    const items = within(screen.getByRole('menu', { name: 'Main menu' })).getAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual(NAV.map(([, label]) => label));
    expect(screen.queryByRole('menuitem', { name: 'Search…' })).toBeNull();
  });

  it('arrow keys wrap around, Enter opens the target', async () => {
    const user = userEvent.setup();
    const host = fakeHost('board', true);
    renderShell(host);
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    const items = within(screen.getByRole('menu', { name: 'Main menu' })).getAllByRole('menuitem');
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(items[1]);
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(document.activeElement).toBe(items[6]);
    await user.keyboard('{ArrowUp}{Enter}');
    expect(host.navigate).toHaveBeenCalledWith('/settings');
    expect(screen.queryByRole('menu', { name: 'Main menu' })).toBeNull();
  });

  it('Esc closes and returns focus to the menu button', async () => {
    const user = userEvent.setup();
    renderShell(fakeHost());
    const button = screen.getByRole('button', { name: 'Menu' });
    await user.click(button);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu', { name: 'Main menu' })).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('Esc outside inputs opens the menu', () => {
    renderShell(fakeHost());
    act(() => {
      fireEvent.keyDown(document.body, { key: 'Escape' });
    });
    expect(screen.getByRole('menu', { name: 'Main menu' })).toBeTruthy();
  });

  it('"Search…" opens the global search', async () => {
    const user = userEvent.setup();
    const host = fakeHost('board', true);
    renderShell(host);
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await user.click(screen.getByRole('menuitem', { name: 'Search…' }));
    expect(host.openSearch).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu', { name: 'Main menu' })).toBeNull();
  });

  it('without an open page the shell shows the title screen', () => {
    renderShell(fakeHost(null));
    expect(screen.getByRole('menu', { name: 'Main menu' })).toBeTruthy();
  });
});

describe('Page and header', () => {
  it('the page sits in the panel with its title, the host parts in the header', () => {
    renderShell(fakeHost('inbox', true));
    const panel = screen.getByRole('region', { name: 'Inbox' });
    expect(within(panel).getByText('part-page')).toBeTruthy();
    const header = screen.getByRole('banner');
    for (const part of ['part-search', 'part-board', 'part-usage', 'part-status']) {
      expect(within(header).getByText(part)).toBeTruthy();
    }
    expect(screen.getByText('part-banner')).toBeTruthy();
  });

  it('panorama with 6 cube faces, no rotation with reduced motion', () => {
    const { container } = renderShell(fakeHost());
    const panorama = container.querySelector('.mc-panorama')!;
    expect(panorama.getAttribute('aria-hidden')).toBe('true');
    expect(panorama.querySelectorAll('.mc-panorama-face')).toHaveLength(6);
    const css = readFileSync(join(import.meta.dirname, '..', 'theme.css'), 'utf8');
    expect(css).toMatch(/prefers-reduced-motion:\s*reduce[\s\S]*\.mc-panorama-cube[\s\S]*animation:\s*none/);
  });

  it('without resources (offline) the hotbar stays usable and the notice shows', () => {
    resources.current = {
      phase: 'error',
      done: 0,
      total: 21,
      urls: {},
      soundUrls: {},
      error: { status: null, code: 'network', message: 'x', offline: true },
      retry: () => {},
    };
    const host = fakeHost();
    renderShell(host);
    expect(screen.getByTestId('mc-error')).toBeTruthy();
    const hotbar = screen.getByRole('navigation', { name: 'Main navigation' });
    expect(hotbar.querySelectorAll('img')).toHaveLength(0);
    fireEvent.click(within(hotbar).getByRole('link', { name: /Dashboard/ }));
    expect(host.navigate).toHaveBeenCalledWith('/dashboard');
    fireEvent.keyDown(document.body, { key: '4' });
    expect(host.navigate).toHaveBeenLastCalledWith('/questions');
  });
});

describe('Sounds', () => {
  it('"Menu" button clicks and opens the menu with sound, Esc opens with sound', async () => {
    const user = userEvent.setup();
    renderShell(fakeHost());
    expect(played).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    expect(played).toEqual(['/snd/click', '/snd/menu']);
    await user.keyboard('{Escape}');
    played = [];
    act(() => {
      fireEvent.keyDown(document.body, { key: 'Escape' });
    });
    expect(played).toEqual(['/snd/menu']);
  });

  it('title screen without a page stays silent on first render', () => {
    renderShell(fakeHost(null));
    expect(played).toEqual([]);
  });

  it('hotbar switches via click, key and wheel play the sound, the active slot does not', () => {
    renderShell(fakeHost('board'));
    const hotbar = screen.getByRole('navigation', { name: 'Main navigation' });
    fireEvent.click(within(hotbar).getByRole('link', { name: /Sessions/ }));
    fireEvent.keyDown(document.body, { key: '3' });
    fireEvent.wheel(hotbar, { deltaY: 100 });
    expect(played).toEqual(['/snd/pop', '/snd/pop', '/snd/pop']);
    fireEvent.click(within(hotbar).getByRole('link', { name: /Board/ }));
    fireEvent.keyDown(document.body, { key: '1' });
    expect(played).toHaveLength(3);
  });

  it('with sounds: false everything stays silent', async () => {
    const user = userEvent.setup();
    const host = fakeHost('board');
    host.themeSettings = { values: { sounds: false }, loading: false, set: vi.fn(async () => {}) };
    renderShell(host);
    const hotbar = screen.getByRole('navigation', { name: 'Main navigation' });
    fireEvent.click(within(hotbar).getByRole('link', { name: /Sessions/ }));
    fireEvent.keyDown(document.body, { key: '3' });
    fireEvent.wheel(hotbar, { deltaY: 100 });
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    expect(played).toEqual([]);
    expect(host.navigate).toHaveBeenCalled();
  });
});

describe('NavIcon', () => {
  it('renders the item icon via the asset proxy with empty alt', () => {
    const { container } = render(
      <ResourcesProvider urls={urls}>
        <NavIcon name="guide" />
      </ResourcesProvider>,
    );
    const img = container.querySelector('img')!;
    expect(img.getAttribute('src')).toBe(urls[NAV_ITEM_TEXTURE.guide]);
    expect(img.getAttribute('alt')).toBe('');
  });

  it('without resources a pixel box with the initial letter', () => {
    const { container } = render(<NavIcon name="settings" />);
    expect(container.querySelector('img')).toBeNull();
    const fallback = container.querySelector('.mc-nav-icon--fallback')!;
    expect(fallback.textContent).toBe('S');
    expect(fallback.getAttribute('aria-hidden')).toBe('true');
  });
});
