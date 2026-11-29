// @vitest-environment jsdom
// Easter eggs: side A/B, auto-reverse, neon tube, shooting star, overdrive, OFF AIR, STAGE CLEAR
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { ThemeHostProvider, type NavItem, type ThemeHost } from '@nullradix/theme-sdk';
import { SIDE_KEY, SIDE_MS, flipSide, resetSide, setSide, useCassetteSide } from '../src/cassette.js';
import { KONAMI, OVERDRIVE_MS, advance, useOverdrive } from '../src/overdrive.js';
import { REVERSE_MS, TapeCounter, sidesPlayed } from '../src/TapeCounter.js';
import { FLICKER_MS, NeonLogo, nextFlickerDelay } from '../src/NeonLogo.js';
import { OnAir } from '../src/OnAir.js';
import { LaserProgress } from '../src/LaserProgress.js';
import { FLIP_MS, TrackList, trackNo } from '../src/TrackList.js';
import { SHOOTING_MS, nextShootingStar } from '../src/Horizon.js';

let reduce = false;

beforeEach(() => {
  reduce = false;
  window.matchMedia = vi.fn(() => ({ matches: reduce })) as unknown as typeof window.matchMedia;
  window.localStorage.clear();
  resetSide();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.documentElement.removeAttribute('data-synth-overdrive');
});

const NAV: NavItem[] = [
  { id: 'board', label: 'Board', href: '/board', active: true },
  { id: 'dashboard', label: 'Dashboard', href: '/dashboard', active: false },
];

function host(tone = 'down'): ThemeHost {
  return {
    nav: NAV,
    boards: { current: null, projects: [], boards: [], loading: false, choose: vi.fn() },
    usage: { enabled: false, available: false, reason: null, fiveHour: null, sevenDay: null },
    settings: { values: null, loading: true, update: vi.fn(async () => {}) },
    themeSettings: { values: {}, loading: false, set: vi.fn(async () => {}) },
    colorScheme: { scheme: 'dark', themeId: 'synthwave', mode: 'synthwave' },
    navigate: vi.fn(),
    openSearch: vi.fn(),
    parts: {
      search: <span />,
      boardSwitcher: <span />,
      usage: <span />,
      navItems: {},
      outlet: <span />,
      connection: <span />,
      status: <span className={`live ${tone}`}>disconnected</span>,
    },
  };
}

describe('Cassette', () => {
  it('starts on A without a remembered side, flipping gives B and is remembered', () => {
    const { result } = renderHook(() => useCassetteSide());
    expect(result.current).toBe('A');
    act(() => flipSide());
    expect(result.current).toBe('B');
    expect(window.localStorage.getItem(SIDE_KEY)).toBe('B');
    act(() => flipSide());
    expect(result.current).toBe('A');
  });

  it('reads the remembered side on load', () => {
    window.localStorage.setItem(SIDE_KEY, 'B');
    const { result } = renderHook(() => useCassetteSide());
    expect(result.current).toBe('B');
  });

  it('track numbers follow the side', () => {
    expect(trackNo('A', 0)).toBe('A1');
    expect(trackNo('B', 3)).toBe('B4');
  });

  it('the "SIDE A" button flips the cassette, the tracks are then B1, B2 …', () => {
    const { container } = render(
      <ThemeHostProvider value={host()}>
        <TrackList />
      </ThemeHostProvider>,
    );
    const button = screen.getByRole('button', { name: /Flip the cassette, now side A/ });
    expect(button.textContent).toBe('SIDE A');
    fireEvent.click(button);
    expect(button.textContent).toBe('SIDE B');
    expect(container.querySelector('.synth-tracks')?.getAttribute('data-side')).toBe('B');
    expect(container.textContent).toContain('B1');
    expect(container.textContent).not.toContain('A1');
  });

  it('rotates only on a flip, not when loading with a remembered side B', () => {
    vi.useFakeTimers();
    window.localStorage.setItem(SIDE_KEY, 'B');
    const { container } = render(
      <ThemeHostProvider value={host()}>
        <TrackList />
      </ThemeHostProvider>,
    );
    const nav = () => container.querySelector('.synth-tracks');
    expect(nav()?.hasAttribute('data-flipping')).toBe(false);
    act(() => flipSide());
    expect(nav()?.hasAttribute('data-flipping')).toBe(true);
    act(() => vi.advanceTimersByTime(FLIP_MS));
    expect(nav()?.hasAttribute('data-flipping')).toBe(false);
  });
});

describe('Auto-reverse', () => {
  it('counts full sides of a C90', () => {
    expect(sidesPlayed(0)).toBe(0);
    expect(sidesPlayed(SIDE_MS - 1)).toBe(0);
    expect(sidesPlayed(SIDE_MS)).toBe(1);
    expect(sidesPlayed(-5)).toBe(0);
  });

  it('with VHS flips the cassette after 45 minutes, briefly shows AUTO REVERSE, then ◀ PLAY', () => {
    vi.useFakeTimers();
    const { container } = render(<TapeCounter vhs />);
    expect(container.textContent).toContain('PLAY ▶');
    act(() => vi.advanceTimersByTime(SIDE_MS));
    const osd = container.querySelector('.synth-osd');
    expect(osd?.textContent).toContain('AUTO REVERSE');
    expect(osd?.hasAttribute('data-reversing')).toBe(true);
    expect(window.localStorage.getItem(SIDE_KEY)).toBe('B');
    act(() => vi.advanceTimersByTime(REVERSE_MS));
    expect(container.querySelector('.synth-osd')?.textContent).toContain('◀ PLAY');
    expect(container.querySelector('.synth-osd')?.hasAttribute('data-reversing')).toBe(false);
  });

  it('without VHS nothing flips', () => {
    vi.useFakeTimers();
    render(<TapeCounter vhs={false} />);
    act(() => vi.advanceTimersByTime(SIDE_MS + 30_000));
    expect(window.localStorage.getItem(SIDE_KEY)).toBeNull();
  });

  it('side B shows ◀ PLAY', () => {
    act(() => setSide('B'));
    const { container } = render(<TapeCounter vhs />);
    expect(container.textContent).toContain('◀ PLAY');
  });
});

describe('Neon tube', () => {
  it('the logo consists of single letters, none drops out at the start', () => {
    const { container } = render(<NeonLogo />);
    const letters = container.querySelectorAll('.synth-logo-letter');
    expect([...letters].map((letter) => letter.textContent).join('')).toBe('NULLRADIX');
    expect(container.querySelector('[data-flicker]')).toBeNull();
  });

  it('after the pause one letter briefly drops out and then lights up again', () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const { container } = render(<NeonLogo />);
    act(() => vi.advanceTimersByTime(nextFlickerDelay(0.5)));
    expect(container.querySelectorAll('[data-flicker]')).toHaveLength(1);
    act(() => vi.advanceTimersByTime(FLICKER_MS));
    expect(container.querySelector('[data-flicker]')).toBeNull();
  });

  it('nothing flickers with reduced motion', () => {
    reduce = true;
    vi.useFakeTimers();
    const { container } = render(<NeonLogo />);
    act(() => vi.advanceTimersByTime(nextFlickerDelay(1) + FLICKER_MS));
    expect(container.querySelector('[data-flicker]')).toBeNull();
  });

  it('pauses are between 25 and 60 s', () => {
    expect(nextFlickerDelay(0)).toBe(25_000);
    expect(nextFlickerDelay(1)).toBe(60_000);
  });
});

describe('Shooting star', () => {
  it('the pause until the next is between 20 and 50 s, the star itself is brief', () => {
    expect(nextShootingStar(0)).toBe(20_000);
    expect(nextShootingStar(1)).toBe(50_000);
    expect(SHOOTING_MS).toBeLessThan(2000);
  });
});

describe('Overdrive (Konami code)', () => {
  const type = (keys: string[]) => keys.reduce(advance, 0);

  it('recognizes the full sequence, also with uppercase B and A', () => {
    expect(type(KONAMI)).toBe(KONAMI.length);
    expect(type([...KONAMI.slice(0, 8), 'B', 'A'])).toBe(KONAMI.length);
  });

  it('an extra ↑ at the start does no harm, a wrong step starts over', () => {
    expect(type(['ArrowUp', ...KONAMI])).toBe(KONAMI.length);
    expect(type(['ArrowUp', 'ArrowUp', 'ArrowLeft'])).toBe(0);
    expect(type(['ArrowUp', 'ArrowDown', 'ArrowUp'])).toBe(1);
  });

  it('sets data-synth-overdrive on <html> after the code and removes it after the turbo', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useOverdrive());
    act(() => {
      for (const key of KONAMI) window.dispatchEvent(new KeyboardEvent('keydown', { key }));
    });
    expect(result.current).toBe(true);
    expect(document.documentElement.hasAttribute('data-synth-overdrive')).toBe(true);
    act(() => vi.advanceTimersByTime(OVERDRIVE_MS));
    expect(result.current).toBe(false);
    expect(document.documentElement.hasAttribute('data-synth-overdrive')).toBe(false);
  });

  it('typing in a field does not count', () => {
    const { result } = renderHook(() => useOverdrive());
    const input = document.createElement('input');
    document.body.append(input);
    act(() => {
      for (const key of KONAMI) input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    });
    expect(result.current).toBe(false);
    input.remove();
  });

  it('stays calm with reduced motion', () => {
    reduce = true;
    const { result } = renderHook(() => useOverdrive());
    act(() => {
      for (const key of KONAMI) window.dispatchEvent(new KeyboardEvent('keydown', { key }));
    });
    expect(result.current).toBe(false);
  });
});

describe('Signs', () => {
  it('ON AIR also carries OFF AIR for a lost connection', () => {
    const { container } = render(
      <ThemeHostProvider value={host()}>
        <OnAir />
      </ThemeHostProvider>,
    );
    expect(container.querySelector('.synth-onair-text')?.textContent).toBe('ON AIR');
    expect(container.querySelector('.synth-offair-text')?.textContent).toBe('OFF AIR');
    expect(container.querySelector('.synth-offair-text')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('OFF AIR shows for the host states down and incompatible and for no other state of the dot', () => {
    const css = readFileSync(join(import.meta.dirname, '..', 'theme.css'), 'utf8');
    const rule = /:root\[data-theme-mode='synthwave'\] (\.synth-onair[^{]*\.synth-offair-text) \{\s*display: inline-block/.exec(css);
    expect(rule, 'rule that shows OFF AIR').not.toBeNull();
    const shown = (tone: string) => {
      const { container, unmount } = render(
        <ThemeHostProvider value={host(tone)}>
          <OnAir />
        </ThemeHostProvider>,
      );
      const visible = container.querySelector(rule![1]!) !== null;
      unmount();
      return visible;
    };
    expect(['down', 'up', 'pending', 'incompatible'].map(shown)).toEqual([true, false, false, true]);
    expect(rule![1]).not.toContain('.off');
  });

  it('STAGE CLEAR appears only when all steps are done', () => {
    const { container, rerender } = render(<LaserProgress done={4} total={5} label="Steps" caption="Steps" />);
    expect(container.querySelector('.synth-clear')).toBeNull();
    rerender(<LaserProgress done={5} total={5} label="Steps" caption="Steps" />);
    expect(container.querySelector('.synth-clear')?.textContent).toBe('STAGE CLEAR');
    rerender(<LaserProgress done={0} total={0} label="Steps" caption="Steps" />);
    expect(container.querySelector('.synth-clear')).toBeNull();
  });
});
