// @vitest-environment jsdom
// Sky by time of day: phase bounds, fixed setting, change with a running clock, horizon in the shell
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, renderHook } from '@testing-library/react';
import { ThemeHostProvider, type ThemeHost } from '@nullradix/theme-sdk';
import { skyPhase, useSkyPhase } from '../src/sky.js';
import { SynthShell } from '../src/SynthShell.js';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const at = (hours: number, minutes: number) => new Date(2026, 10, 10, hours, minutes);

function fakeHost(values: Record<string, boolean | string> = {}): ThemeHost {
  const parts = {
    search: createElement('button', { type: 'button' }, 'part-search'),
    boardSwitcher: createElement('span', null, 'part-board'),
    usage: createElement('span', null, 'part-usage'),
    navItems: {},
    outlet: createElement('span', null, 'part-page'),
    connection: createElement('span', null, 'part-banner'),
    status: createElement('span', null, 'part-status'),
  };
  return {
    nav: [],
    boards: { current: null, projects: [], boards: [], loading: false, choose: vi.fn() },
    usage: { enabled: false, available: false, reason: null, fiveHour: null, sevenDay: null },
    settings: { values: null, loading: true, update: vi.fn(async () => {}) },
    themeSettings: { values, loading: false, set: vi.fn(async () => {}) },
    colorScheme: { scheme: 'dark', themeId: 'synthwave', mode: 'synthwave' },
    navigate: vi.fn(),
    openSearch: vi.fn(),
    parts,
  };
}

function renderShell(values: Record<string, boolean | string> = {}) {
  const host = fakeHost(values);
  return render(
    createElement(
      ThemeHostProvider,
      { value: host },
      createElement(SynthShell, { pid: 'p1', nav: null, content: createElement('main', null, 'page'), parts: host.parts }),
    ),
  );
}

describe('skyPhase', () => {
  it.each([
    [4, 59, 'night'],
    [5, 0, 'dawn'],
    [8, 59, 'dawn'],
    [9, 0, 'day'],
    [16, 59, 'day'],
    [17, 0, 'dusk'],
    [20, 59, 'dusk'],
    [21, 0, 'night'],
  ] as const)('%i:%i is %s', (hours, minutes, phase) => {
    expect(skyPhase(at(hours, minutes))).toBe(phase);
  });
});

describe('useSkyPhase', () => {
  it('follows the running clock with "auto"', () => {
    vi.useFakeTimers();
    vi.setSystemTime(at(20, 59));
    const { result } = renderHook(() => useSkyPhase('auto'));
    expect(result.current).toBe('dusk');
    act(() => {
      vi.advanceTimersByTime(2 * 60_000);
    });
    expect(result.current).toBe('night');
  });

  it('a fixed setting wins over the clock', () => {
    vi.useFakeTimers();
    vi.setSystemTime(at(23, 0));
    const { result } = renderHook(() => useSkyPhase('day'));
    expect(result.current).toBe('day');
    act(() => {
      vi.advanceTimersByTime(2 * 60_000);
    });
    expect(result.current).toBe('day');
  });
});

describe('Horizon in the shell', () => {
  it('renders the layer behind the content and sets data-synth-sky', () => {
    const { unmount } = renderShell({ sky: 'night' });
    const horizon = document.querySelector('.synth-body > .synth-horizon') as HTMLElement;
    expect(horizon).toBeTruthy();
    expect(horizon.getAttribute('aria-hidden')).toBe('true');
    expect(horizon.parentElement?.firstElementChild).toBe(horizon);
    for (const part of ['synth-stars', 'synth-moon', 'synth-sun', 'synth-grid']) expect(horizon.querySelector(`.${part}`), part).toBeTruthy();
    expect(document.documentElement.getAttribute('data-synth-sky')).toBe('night');
    unmount();
    expect(document.documentElement.getAttribute('data-synth-sky')).toBeNull();
  });

  it('omits the layer when Horizon is "Off"', () => {
    renderShell({ horizon: 'off' });
    expect(document.querySelector('.synth-horizon')).toBeNull();
  });
});
