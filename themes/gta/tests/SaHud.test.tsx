// @vitest-environment jsdom
// San Andreas HUD: fist with tasks and questions, clock, armor, health, money and six stars
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { ThemeHostProvider } from '@nullradix/theme-sdk';
import { GameContext, type Game } from '../src/data/GameContext.js';
import { SaHud } from '../src/sa/SaHud.js';
import { COUNT_MS } from '../src/shared/useCountUp.js';
import { fakeGame, fakeHost, renderWithGame } from './helpers/fakes.js';

function mockMotion(reduce: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: reduce && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => mockMotion(false));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const hud = () => document.querySelector('[data-gta-part="hud"]') as HTMLElement;
const filled = () => [...hud().querySelectorAll('.gta-sa-star')].map((star) => star.hasAttribute('data-on'));
const bar = (name: RegExp) => screen.getByRole('progressbar', { name });
const cash = () => hud().querySelector('.gta-sa-cash') as HTMLElement;
const wrap = (game: Game, ui: ReactElement) => (
  <ThemeHostProvider value={fakeHost()}>
    <GameContext.Provider value={game}>{ui}</GameContext.Provider>
  </ThemeHostProvider>
);

describe('SaHud', () => {
  it('fist with open tasks and questions like the ammo counter, with an explanation', () => {
    renderWithGame(<SaHud />, fakeGame({ tasks: 5, questions: 2 }));
    const weapon = hud().querySelector('.gta-sa-weapon') as HTMLElement;
    expect(weapon.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(weapon.querySelector('.gta-sa-ammo')?.textContent).toBe('5-2');
    expect(weapon.getAttribute('title')).toBe('5 open tasks, 2 open questions');
  });

  it('clock and money in San Andreas format', () => {
    renderWithGame(<SaHud />, fakeGame({ moneyShown: 184_000 }));
    expect(hud().querySelector('.gta-sa-clock')?.textContent).toBe('09:41');
    expect(cash().textContent).toBe('$00184000');
  });

  it('without board data eight dashes instead of $00000000', () => {
    renderWithGame(<SaHud />, fakeGame({ loaded: false, moneyShown: 0 }));
    expect(cash().textContent).toBe('$--------');
  });

  it('armor shows what is left of the 7-day quota, health of the 5-hour quota', () => {
    renderWithGame(<SaHud />, fakeGame({ quota5h: 0.62, quota7d: 0.81 }));
    expect(bar(/Armor/).getAttribute('aria-valuenow')).toBe('81');
    expect(bar(/Armor/).style.getPropertyValue('--sa-p')).toBe('81%');
    expect(bar(/Health/).getAttribute('aria-valuenow')).toBe('62');
    expect(bar(/Health/).classList.contains('gta-sa-health')).toBe(true);
    expect(bar(/Armor/).classList.contains('gta-sa-armor')).toBe(true);
    expect(bar(/Armor/).getAttribute('aria-label')).toBe('Armor: remaining 7-day quota');
    expect(bar(/Armor/).getAttribute('title')).toBe('Armor (7-day quota): 81 % free');
    expect(bar(/Health/).getAttribute('title')).toBe('Health (5-hour quota): 62 % free');
  });

  it('bars without a value are empty, dimmed and explain themselves in the title', () => {
    renderWithGame(<SaHud />, fakeGame({ quota5h: null, quota7d: null }));
    for (const name of [/Armor/, /Health/]) {
      expect(bar(name).hasAttribute('data-empty')).toBe(true);
      expect(bar(name).hasAttribute('aria-valuenow')).toBe(false);
      expect(bar(name).style.getPropertyValue('--sa-p')).toBe('0%');
      expect(bar(name).getAttribute('title')).toBe('Claude usage unavailable');
    }
  });

  it('six stars, filled from the right by wanted', () => {
    renderWithGame(<SaHud />, fakeGame({ wanted: 2 }));
    expect(filled()).toEqual([false, false, false, false, true, true]);
    expect(screen.getByRole('img', { name: 'Wanted level 2 of 6' })).toBeTruthy();
    expect(hud().querySelector('.gta-sa-stars')?.hasAttribute('data-blink')).toBe(false);
  });

  it('at six stars they blink; there are never more than six', () => {
    renderWithGame(<SaHud />, fakeGame({ wanted: 9 }));
    expect(filled()).toEqual([true, true, true, true, true, true]);
    expect(hud().querySelector('.gta-sa-stars')?.hasAttribute('data-blink')).toBe(true);
  });

  it('counts money up on change and lands exactly on the new amount', () => {
    vi.useFakeTimers();
    const game = fakeGame({ moneyShown: 100_000 });
    const view = render(wrap(game, <SaHud />));
    view.rerender(wrap({ ...game, moneyShown: 140_000 }, <SaHud />));
    act(() => vi.advanceTimersByTime(COUNT_MS / 2));
    const middle = Number(cash().textContent!.replace(/\D/g, ''));
    expect(middle).toBeGreaterThan(100_000);
    expect(middle).toBeLessThan(140_000);
    expect(cash().hasAttribute('data-up')).toBe(true);
    act(() => vi.advanceTimersByTime(COUNT_MS));
    expect(cash().textContent).toBe('$00140000');
    expect(cash().hasAttribute('data-up')).toBe(false);
  });

  it('with reduced motion the money jumps at once', () => {
    mockMotion(true);
    const game = fakeGame({ moneyShown: 100_000 });
    const view = render(wrap(game, <SaHud />));
    view.rerender(wrap({ ...game, moneyShown: 140_000 }, <SaHud />));
    expect(cash().textContent).toBe('$00140000');
  });
});
