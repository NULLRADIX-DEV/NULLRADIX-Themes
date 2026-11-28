// @vitest-environment jsdom
// Terminal actions on the flat routes of the host: sections, ticket deep links, board choice
import type { ReactNode } from 'react';
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeHostProvider, type ThemeHost } from '@nullradix/theme-sdk';
import { useTerminalActions, useTerminalPath } from '../src/useTerminalActions.js';

const ROUTES: [ThemeHost['nav'][number]['id'], string][] = [
  ['board', '/board'],
  ['inbox', '/inbox'],
  ['dashboard', '/dashboard'],
  ['questions', '/questions'],
  ['sessions', '/sessions'],
  ['settings', '/settings'],
];

function host(active = 'board'): ThemeHost {
  return {
    nav: ROUTES.map(([id, href]) => ({ id, label: id, href, active: id === active })),
    boards: {
      current: { project: 'ARC', board: 'b1' },
      projects: [{ id: 'ARC', name: 'Arches' }],
      boards: [{ id: 'b1', project: 'ARC', name: 'Sprint' }],
      loading: false,
      choose: vi.fn(),
    },
    usage: { enabled: false, available: false, reason: null, fiveHour: null, sevenDay: null },
    settings: { values: { theme: 'terminal' }, loading: false, update: vi.fn(async () => {}) },
    themeSettings: { values: {}, loading: false, set: vi.fn(async () => {}) },
    colorScheme: { scheme: 'dark', themeId: 'terminal', mode: 'terminal' },
    navigate: vi.fn(),
    openSearch: vi.fn(),
    parts: { search: null, boardSwitcher: null, usage: null, navItems: {}, outlet: null, connection: null, status: null },
  };
}

const wrap = (value: ThemeHost) => ({ children }: { children?: ReactNode }) => <ThemeHostProvider value={value}>{children}</ThemeHostProvider>;

afterEach(() => window.history.replaceState(null, '', '/'));

describe('useTerminalActions', () => {
  it('go() goes to the flat route of a section', () => {
    const value = host();
    const { result } = renderHook(() => useTerminalActions(), { wrapper: wrap(value) });
    for (const [id, href] of ROUTES) {
      result.current.go(id);
      expect(value.navigate).toHaveBeenLastCalledWith(href);
    }
  });

  it('openTicket() opens the ticket through the query of the board page', () => {
    const value = host();
    const { result } = renderHook(() => useTerminalActions(), { wrapper: wrap(value) });
    result.current.openTicket('ARC-0007');
    expect(value.navigate).toHaveBeenLastCalledWith('/board?ticket=ARC-0007');
    result.current.go('board/t/ARC-0009');
    expect(value.navigate).toHaveBeenLastCalledWith('/board?ticket=ARC-0009');
  });

  it('no route carries a project prefix', () => {
    const value = host();
    const { result } = renderHook(() => useTerminalActions(), { wrapper: wrap(value) });
    result.current.go('sessions');
    result.current.openTicket('ARC-0001');
    for (const [to] of vi.mocked(value.navigate).mock.calls) expect(to).not.toMatch(/\/p\//);
  });

  it('boards() keeps the string ids and switchBoard() passes project key and board id', () => {
    const value = host();
    const { result } = renderHook(() => useTerminalActions(), { wrapper: wrap(value) });
    const [board] = result.current.boards();
    expect(board).toEqual({ id: 'b1', name: 'Sprint', project: 'Arches', projectKey: 'ARC', active: true });
    result.current.switchBoard(board!);
    expect(value.boards.choose).toHaveBeenCalledWith({ project: 'ARC', board: 'b1' });
  });
});

describe('useTerminalPath', () => {
  it('is the active section, deeper levels come from the address', () => {
    const { result, rerender } = renderHook(() => useTerminalPath(), { wrapper: wrap(host('board')) });
    expect(result.current).toBe('board');
    window.history.replaceState(null, '', '/board?ticket=ARC-0003');
    rerender();
    expect(result.current).toBe('board/t/ARC-0003');
  });

  it('ignores an address of another section', () => {
    window.history.replaceState(null, '', '/board?ticket=ARC-0003');
    const { result } = renderHook(() => useTerminalPath(), { wrapper: wrap(host('settings')) });
    expect(result.current).toBe('settings');
  });
});
