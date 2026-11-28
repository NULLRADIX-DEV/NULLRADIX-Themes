// @vitest-environment jsdom
// Stats menu: dialog laid out like the preview dashboard with categories, rows and a 100% checklist
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ThemeHostProvider } from '@nullradix/theme-sdk';
import { GameContext, type Game } from '../src/data/GameContext.js';
import { VShell } from '../src/v/VShell.js';
import { VStats } from '../src/v/VStats.js';
import { fakeGame, fakeHost, renderWithGame } from './helpers/fakes.js';

afterEach(cleanup);

const dialog = () => screen.getByRole('dialog', { name: 'Stats' });
const rows = () =>
  Object.fromEntries(
    [...dialog().querySelectorAll('.gta-v-stats-rows .gta-v-row')].map((row) => [
      row.querySelector('.gta-v-row-label')?.textContent,
      row.querySelector('.gta-v-row-value')?.textContent ?? '',
    ]),
  );
const open = (over: Partial<Game> = {}) => renderWithGame(<VStats />, fakeGame({ statsOpen: true, ...over }));

describe('VStats', () => {
  it('is a modal "Stats" dialog with a test mark and pulls focus inside', () => {
    open();
    const stats = dialog();
    expect(stats.getAttribute('aria-modal')).toBe('true');
    expect(stats.getAttribute('data-gta-part')).toBe('stats');
    expect(stats.contains(document.activeElement)).toBe(true);
  });

  it('"General" shows the board figures', () => {
    open({ wanted: 1 });
    expect(rows()).toEqual({
      'Total tickets': '7',
      Done: '2',
      Open: '5',
      Blocked: '1',
      'Board progress': '29 %',
      'Steps done': '3 / 12',
      'Open questions': '1',
      'Wanted level': '★Level 1 of 5 (1 blocked)',
      'Total earned': '$87,500',
    });
  });

  it('"Columns" shows count and a bar in the column colour per column', () => {
    open();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Columns' }));
    expect(within(dialog()).getByRole('button', { name: 'Columns' }).getAttribute('aria-pressed')).toBe('true');
    expect(rows()).toEqual({ Backlog: '1', Waiting: '1', 'In planning': '0', Planned: '1', 'In progress': '1', Blocked: '1', Done: '2' });
    const bar = dialog().querySelector('.gta-v-stats-rows .gta-v-row .gta-v-statbar') as HTMLElement;
    expect(bar.style.getPropertyValue('--v-c')).toBe('var(--gta-c-backlog)');
  });

  it('"Claude usage" shows what is left of both windows; a hint without values', () => {
    open({ quota5h: 0.58, quota7d: 0.82 });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Claude usage' }));
    expect(rows()).toEqual({ '5 hours left': '58 %', '7 days left': '82 %' });
    cleanup();
    open({ quota5h: null, quota7d: null });
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Claude usage' }));
    expect(rows()).toEqual({});
    expect(dialog().textContent).toContain('Claude usage is not available right now');
  });

  it('until loaded dashes instead of 0, known values stay', () => {
    open({ loaded: false, total: 0, done: 0, open: 0, blocked: 0, boardProgress: null, stepsDone: 0, stepsTotal: 0, wanted: 0, moneyShown: 0, blips: [] });
    expect(rows()).toEqual({
      'Total tickets': '–',
      Done: '–',
      Open: '–',
      Blocked: '–',
      'Board progress': '–',
      'Steps done': '–',
      'Open questions': '1',
      'Wanted level': '–Level 0 of 5',
      'Total earned': '$–',
    });
    expect(dialog().querySelector('.gta-v-pct')?.textContent).toBe('–board not loaded');
  });

  it('on the right the 100% checklist with percentage, count and the next three tickets', () => {
    open();
    const list = dialog().querySelector('.gta-v-checklist') as HTMLElement;
    expect(list.querySelector('.gta-v-pct')?.textContent).toBe('29 %2 of 7 tickets');
    const next = [...list.querySelectorAll('li')].map((li) => li.textContent);
    expect(next).toEqual(['NOVA-0004 Payment provider', 'NOVA-0003 Checkout', 'NOVA-0005 Coupons']);
  });

  it('Esc, the Close button and a click outside close the menu', () => {
    const game = fakeGame({ statsOpen: true });
    renderWithGame(<VStats />, game);
    fireEvent.keyDown(dialog(), { key: 'Escape' });
    expect(game.setStatsOpen).toHaveBeenLastCalledWith(false);
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Close stats' }));
    expect(game.setStatsOpen).toHaveBeenCalledTimes(2);
    fireEvent.click(document.querySelector('.gta-v-stats-backdrop')!);
    expect(game.setStatsOpen).toHaveBeenCalledTimes(3);
  });

  it('for screen readers the stars are the level', () => {
    open({ wanted: 2 });
    const value = [...dialog().querySelectorAll('.gta-v-row')].find((row) => row.textContent?.startsWith('Wanted level'))!;
    expect(value.querySelector('[aria-hidden="true"]')?.textContent).toBe('★★');
    expect(value.querySelector('.gta-sr')?.textContent).toBe('Level 2 of 5');
  });

  it('a page change (for example with Q or E) closes the menu', () => {
    const game = fakeGame({ statsOpen: true });
    const host = fakeHost();
    const wrap = (g: Game): ReactElement => (
      <ThemeHostProvider value={host}>
        <GameContext.Provider value={g}>
          <VStats />
        </GameContext.Provider>
      </ThemeHostProvider>
    );
    const view = render(wrap(game));
    view.rerender(wrap({ ...game, now: new Date(2026, 10, 11, 9, 42) }));
    expect(game.setStatsOpen).not.toHaveBeenCalled();
    const docs = game.nav.find((item) => item.id === 'docs');
    view.rerender(wrap({ ...game, active: docs }));
    expect(game.setStatsOpen).toHaveBeenCalledWith(false);
  });

  it('Tab stays inside the dialog: from the last to the first element and back', () => {
    open();
    const focusable = [...dialog().querySelectorAll<HTMLElement>('button')];
    focusable.at(-1)!.focus();
    fireEvent.keyDown(dialog(), { key: 'Tab' });
    expect(document.activeElement).toBe(focusable[0]);
    fireEvent.keyDown(dialog(), { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(focusable.at(-1));
  });

  it('in the frame: opens from the Stats button and returns focus there afterwards', () => {
    const host = fakeHost();
    const wrap = (game: Game): ReactElement => (
      <ThemeHostProvider value={host}>
        <GameContext.Provider value={game}>
          <VShell content={null} />
        </GameContext.Provider>
      </ThemeHostProvider>
    );
    const game = fakeGame();
    const view = render(wrap(game));
    const button = document.querySelector('[data-gta-part="stats-button"]') as HTMLButtonElement;
    button.focus();
    view.rerender(wrap({ ...game, statsOpen: true }));
    expect(dialog().contains(document.activeElement)).toBe(true);
    view.rerender(wrap({ ...game, statsOpen: false }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button);
  });
});
