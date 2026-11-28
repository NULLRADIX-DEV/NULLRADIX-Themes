// @vitest-environment jsdom
// GTA shell with recognizable host parts: style frame, switching without reload, <html> attributes
import { createElement, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, renderHook, within } from '@testing-library/react';
import { ThemeHostProvider, type ThemeHost } from '@nullradix/theme-sdk';
import { GtaShell } from '../src/GtaShell.js';
import { useGame } from '../src/data/GameContext.js';
import { BOOT_KEY, STYLE_KEY, useActiveStyle } from '../src/settings.js';
import theme from '../src/main.js';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

// Host with parts and stored theme settings; loading = settings still loading
function fakeHost(values: Record<string, boolean | string> = {}, loading = false): ThemeHost {
  const parts = {
    search: <button type="button">part-search</button>,
    boardSwitcher: <span>part-board</span>,
    usage: <span>part-usage</span>,
    navItems: {},
    outlet: <span>part-page</span>,
    connection: <span>part-banner</span>,
    status: <span>part-status</span>,
  };
  return {
    nav: [],
    boards: { current: null, projects: [], boards: [], loading: false, choose: vi.fn() },
    usage: { enabled: false, available: false, reason: null, fiveHour: null, sevenDay: null },
    settings: { values: null, loading: true, update: vi.fn(async () => {}) },
    themeSettings: { values, loading, set: vi.fn(async () => {}) },
    colorScheme: { scheme: 'dark', themeId: 'gta', mode: 'gta' },
    navigate: vi.fn(),
    openSearch: vi.fn(),
    parts,
  };
}

function renderShell(values: Record<string, boolean | string> = {}, loading = false) {
  const host = fakeHost(values, loading);
  return render(
    <ThemeHostProvider value={host}>
      <GtaShell pid="p1" nav={<a href="/board">nav-board</a>} content={<main>page-content</main>} parts={host.parts} />
    </ThemeHostProvider>,
  );
}

const attr = (name: string) => document.documentElement.getAttribute(name);
const shellEl = () => document.querySelector('[data-gta-part="shell"]') as HTMLElement;

describe('GTA shell', () => {
  it('is registered as the Shell slot', () => {
    expect(theme.id).toBe('gta');
    expect(theme.slots.Shell).toBe(GtaShell);
  });

  it('renders each style frame with wordmark, board switcher, own navigation and content', () => {
    for (const style of ['v', 'sa'] as const) {
      renderShell({ style });
      const shell = shellEl();
      expect(shell.classList.contains(`gta-${style}`), style).toBe(true);
      expect(shell.classList.contains(style === 'v' ? 'gta-sa' : 'gta-v'), style).toBe(false);
      expect(within(shell).getByRole('img', { name: 'NULLRADIX' }).getAttribute('data-wordmark')).toBe('nullradix');
      expect(within(shell).getByText('part-board')).toBeTruthy();
      // The core nav fragment stays out: exactly one navigation, the frame's own
      expect(within(shell).getAllByRole('navigation').map((nav) => nav.getAttribute('aria-label'))).toEqual(['Main navigation']);
      expect(within(shell).queryByText('nav-board')).toBeNull();
      expect(within(shell).getByRole('main').textContent).toBe('page-content');
      cleanup();
    }
  });

  it('switching the style in the settings swaps the frame without a reload', () => {
    const host = fakeHost({ style: 'v' });
    const shell = (value: ThemeHost) => (
      <ThemeHostProvider value={value}>
        <GtaShell pid="p1" nav={null} content={<main>page-content</main>} parts={value.parts} />
      </ThemeHostProvider>
    );
    const view = render(shell(host));
    expect(shellEl().classList.contains('gta-v')).toBe(true);
    view.rerender(shell({ ...host, themeSettings: { ...host.themeSettings, values: { style: 'sa' } } }));
    expect(shellEl().classList.contains('gta-sa')).toBe(true);
    expect(attr('data-gta-style')).toBe('sa');
    expect(window.localStorage.getItem(STYLE_KEY)).toBe('sa');
    expect(within(shellEl()).getByRole('main').textContent).toBe('page-content');
    view.rerender(shell(host));
    expect(shellEl().classList.contains('gta-v')).toBe(true);
    expect(attr('data-gta-style')).toBe('v');
  });

  it('shows the frame of the remembered style while the settings load', () => {
    window.localStorage.setItem(STYLE_KEY, 'sa');
    renderShell({}, true);
    expect(shellEl().classList.contains('gta-sa')).toBe(true);
  });

  it('provides the GameProvider to the content', () => {
    function Probe() {
      const game = useGame();
      return <span>game-{game.pid}-{game.loaded ? 'loaded' : 'empty'}</span>;
    }
    const host = fakeHost();
    render(
      <ThemeHostProvider value={host}>
        <GtaShell pid="p1" nav={null} content={<Probe />} parts={host.parts} />
      </ThemeHostProvider>,
    );
    expect(document.querySelector('.gta-v-main')?.textContent).toBe('game-p1-empty');
  });

  it('puts style, accent and radar as data-gta-* on <html> and removes them on unmount', () => {
    const { unmount } = renderShell({ style: 'sa', accent: 'orange', radar: false });
    expect(attr('data-gta-style')).toBe('sa');
    expect(attr('data-gta-accent')).toBe('orange');
    expect(attr('data-gta-radar')).toBe('off');
    unmount();
    for (const name of ['style', 'accent', 'radar']) expect(attr(`data-gta-${name}`), name).toBeNull();
  });

  it('uses the remembered style while settings load and overwrites nothing', () => {
    window.localStorage.setItem(STYLE_KEY, 'sa');
    window.localStorage.setItem(BOOT_KEY, 'off');
    renderShell({}, true);
    expect(attr('data-gta-style')).toBe('sa');
    expect(window.localStorage.getItem(STYLE_KEY)).toBe('sa');
    expect(window.localStorage.getItem(BOOT_KEY)).toBe('off');
  });

  it('remembers style and loading screen switch after loading', () => {
    renderShell({ style: 'sa', boot: false });
    expect(window.localStorage.getItem(STYLE_KEY)).toBe('sa');
    expect(window.localStorage.getItem(BOOT_KEY)).toBe('off');
    cleanup();
    renderShell();
    expect(attr('data-gta-style')).toBe('v');
    expect(window.localStorage.getItem(STYLE_KEY)).toBe('v');
    expect(window.localStorage.getItem(BOOT_KEY)).toBe('on');
  });
});

describe('useActiveStyle', () => {
  const wrapper = (host: ThemeHost) => ({ children }: { children: ReactNode }) =>
    createElement(ThemeHostProvider, { value: host }, children);

  it('returns the remembered style while loading, then the setting', () => {
    window.localStorage.setItem(STYLE_KEY, 'sa');
    expect(renderHook(() => useActiveStyle(), { wrapper: wrapper(fakeHost({}, true)) }).result.current).toBe('sa');
    expect(renderHook(() => useActiveStyle(), { wrapper: wrapper(fakeHost({ style: 'v' })) }).result.current).toBe('v');
  });
});
