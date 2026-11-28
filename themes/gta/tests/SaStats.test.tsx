// @vitest-environment jsdom
// San Andreas stats menu: dialog with statistics, turf map and numbers from real data
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ThemeHostProvider } from '@nullradix/theme-sdk';
import { GameContext, type Game } from '../src/data/GameContext.js';
import { SaShell } from '../src/sa/SaShell.js';
import { SaStats } from '../src/sa/SaStats.js';
import { fakeGame, fakeHost, renderWithGame } from './helpers/fakes.js';

afterEach(cleanup);

const dialog = () => screen.getByRole('dialog', { name: 'Stats' });
const open = (over: Partial<Game> = {}) => renderWithGame(<SaStats />, fakeGame({ statsOpen: true, ...over }));
const panel = (title: string) => within(dialog()).getByRole('heading', { name: title }).closest('section') as HTMLElement;
const stats = () =>
  [...panel('Statistics').querySelectorAll('.gta-sa-stat')].map((stat) => [
    stat.querySelector('.gta-sa-stat-name')?.textContent,
    stat.querySelector('.gta-sa-stat-value')?.textContent,
    (stat.querySelector('.gta-sa-sbar') as HTMLElement).style.getPropertyValue('--sa-p'),
  ]);
const numbers = () =>
  Object.fromEntries([...panel('Numbers').querySelectorAll('.gta-sa-st')].map((row) => [row.querySelector('span')?.textContent, row.querySelector('b')?.textContent]));

describe('SaStats', () => {
  it('is a modal "Stats" dialog with a marker and pulls focus inside', () => {
    open();
    expect(dialog().getAttribute('aria-modal')).toBe('true');
    expect(dialog().getAttribute('data-gta-part')).toBe('stats');
    expect(dialog().contains(document.activeElement)).toBe(true);
  });

  it('"Statistics": respect, health, armor and steps as bars with a number', () => {
    open({ quota5h: 0.62, quota7d: 0.81 });
    expect(stats()).toEqual([
      ['Respect', '29 %', '29%'],
      ['Health', '62 % free', '62%'],
      ['Armor', '81 % free', '81%'],
      ['Steps', '3/12', '25%'],
    ]);
  });

  it('without board data dashes instead of 0 in Statistics and Numbers, known values stay', () => {
    open({ loaded: false, total: 0, done: 0, open: 0, blocked: 0, boardProgress: null, stepsDone: 0, stepsTotal: 0, wanted: 0, moneyShown: 0, quota5h: 0.5 });
    expect(stats()).toEqual([
      ['Respect', '–', '0%'],
      ['Health', '50 % free', '50%'],
      ['Armor', '82 % free', '82%'],
      ['Steps', '–', '0%'],
    ]);
    expect(numbers()).toEqual({
      'Total tickets': '–',
      Done: '–',
      Open: '–',
      Blocked: '–',
      'Open questions': '1',
      'Wanted level': '0',
      'Total earned': '$--------',
    });
  });

  it('"Statistics" without values: dashes and empty bars', () => {
    open({ boardProgress: null, quota5h: null, quota7d: null, stepsDone: 0, stepsTotal: 0 });
    expect(stats()).toEqual([
      ['Respect', '–', '0%'],
      ['Health', '–', '0%'],
      ['Armor', '–', '0%'],
      ['Steps', '0/0', '0%'],
    ]);
  });

  it('"Turfs": one area per column in its color, empty ones dimmed, legend with title and count', () => {
    const game = fakeGame({ statsOpen: true });
    renderWithGame(<SaStats />, game);
    const turfs = [...panel('Turfs').querySelectorAll<SVGElement>('[data-turf]')];
    expect(turfs.map((turf) => turf.getAttribute('data-turf'))).toEqual(game.columns.map((column) => column.id));
    for (const turf of turfs) expect(turf.getAttribute('fill')).toBe(`var(--gta-c-${turf.getAttribute('data-turf')})`);
    expect(turfs.filter((turf) => turf.hasAttribute('data-empty')).map((turf) => turf.getAttribute('data-turf'))).toEqual(['in_planning']);
    expect([...panel('Turfs').querySelectorAll('.gta-sa-legend li')].map((li) => li.textContent)).toEqual([
      'Backlog 1',
      'Waiting 1',
      'In planning 0',
      'Planned 1',
      'In progress 1',
      'Blocked 1',
      'Done 2',
    ]);
  });

  it('"Numbers": board figures, wanted level and earnings', () => {
    open({ wanted: 1 });
    expect(numbers()).toEqual({
      'Total tickets': '7',
      Done: '2',
      Open: '5',
      Blocked: '1',
      'Open questions': '1',
      'Wanted level': '1',
      'Total earned': '$00087500',
    });
  });

  it('Esc and the Close button close the menu', () => {
    const game = fakeGame({ statsOpen: true });
    renderWithGame(<SaStats />, game);
    fireEvent.keyDown(dialog(), { key: 'Escape' });
    expect(game.setStatsOpen).toHaveBeenLastCalledWith(false);
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Close stats' }));
    expect(game.setStatsOpen).toHaveBeenCalledTimes(2);
  });

  it('navigating to another page closes the menu', () => {
    const game = fakeGame({ statsOpen: true });
    const host = fakeHost();
    const wrap = (g: Game): ReactElement => (
      <ThemeHostProvider value={host}>
        <GameContext.Provider value={g}>
          <SaStats />
        </GameContext.Provider>
      </ThemeHostProvider>
    );
    const view = render(wrap(game));
    view.rerender(wrap({ ...game, now: new Date(2026, 10, 11, 9, 42) }));
    expect(game.setStatsOpen).not.toHaveBeenCalled();
    view.rerender(wrap({ ...game, active: game.nav.find((item) => item.id === 'docs') }));
    expect(game.setStatsOpen).toHaveBeenCalledWith(false);
  });

  it('in the frame: opens from the Stats entry and returns focus there afterwards', () => {
    const host = fakeHost();
    const wrap = (game: Game): ReactElement => (
      <ThemeHostProvider value={host}>
        <GameContext.Provider value={game}>
          <SaShell content={null} />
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
