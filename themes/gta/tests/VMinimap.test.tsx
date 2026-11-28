// @vitest-environment jsdom
// Minimap bottom left: open tickets as blips, the whole map links to the board, three bars below
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { VMinimap } from '../src/v/VMinimap.js';
import { fakeGame, fakeHost, renderWithGame } from './helpers/fakes.js';

afterEach(cleanup);

const radar = () => document.querySelector('[data-gta-part="radar"]') as HTMLElement;
const blips = () => [...radar().querySelectorAll<SVGElement>('[data-blip]')];
const bars = () => screen.getAllByRole('progressbar');

describe('VMinimap', () => {
  it('is a link to the board that names the number of open tickets', () => {
    const host = fakeHost();
    renderWithGame(<VMinimap />, fakeGame(), host);
    const link = screen.getByRole('link', { name: 'Minimap: 5 open tickets, to the board' });
    expect(link.getAttribute('href')).toBe('/board');
    expect(radar().contains(link)).toBe(true);
    fireEvent.click(link);
    expect(host.navigate).toHaveBeenCalledWith('/board');
  });

  it('shows one blip per open ticket in its column colour at its position', () => {
    const game = fakeGame();
    renderWithGame(<VMinimap />, game);
    expect(blips().map((blip) => blip.getAttribute('data-blip'))).toEqual(game.blips.map((b) => b.id));
    for (const blip of game.blips) {
      const el = radar().querySelector(`[data-blip="${blip.id}"]`) as SVGElement;
      expect(el.getAttribute('fill')).toBe(`var(--gta-c-${blip.column})`);
      expect(Number(el.getAttribute('cx'))).toBeCloseTo(blip.x * 188, 1);
      expect(Number(el.getAttribute('cy'))).toBeCloseTo(blip.y * 106, 1);
    }
  });

  it('only blocked blips blink', () => {
    renderWithGame(<VMinimap />);
    const blinking = blips().filter((blip) => blip.hasAttribute('data-blink')).map((blip) => blip.getAttribute('data-blip'));
    expect(blinking).toEqual(['NOVA-0004']);
  });

  it('uses the singular correctly and has no blips without tickets', () => {
    renderWithGame(<VMinimap />, fakeGame({ open: 1, blips: fakeGame().blips.slice(0, 1) }));
    expect(screen.getByRole('link', { name: 'Minimap: 1 open ticket, to the board' })).toBeTruthy();
    cleanup();
    renderWithGame(<VMinimap />, fakeGame({ open: 0, blips: [] }));
    expect(blips()).toHaveLength(0);
  });

  it('three bars: board, 5 hours, 7 days with values from the game', () => {
    renderWithGame(<VMinimap />, fakeGame({ boardProgress: 0.25, quota5h: 0.5, quota7d: 0.8 }));
    expect(bars().map((bar) => bar.getAttribute('aria-label'))).toEqual([
      'Board progress',
      'Claude: 5-hour quota left',
      'Claude: 7-day quota left',
    ]);
    expect(bars().map((bar) => bar.getAttribute('aria-valuenow'))).toEqual(['25', '50', '80']);
    expect(bars().map((bar) => bar.style.getPropertyValue('--v-p'))).toEqual(['25%', '50%', '80%']);
    expect([...radar().querySelectorAll('.gta-v-bar-label')].map((label) => label.textContent)).toEqual(['BOARD', '5 HRS', '7 D']);
  });

  it('bars without a value are empty, dimmed and explain themselves in the title', () => {
    renderWithGame(<VMinimap />, fakeGame({ boardProgress: null, quota5h: null, quota7d: null }));
    for (const bar of bars()) {
      expect(bar.hasAttribute('data-empty')).toBe(true);
      expect(bar.hasAttribute('aria-valuenow')).toBe(false);
      expect(bar.style.getPropertyValue('--v-p')).toBe('0%');
      expect(bar.getAttribute('title')).toMatch(/not available|no tickets yet/);
    }
  });

  it('until loaded the link names no number and the board bar is empty and says why', () => {
    renderWithGame(<VMinimap />, fakeGame({ loaded: false, open: 0, boardProgress: null, blips: [] }));
    expect(screen.getByRole('link', { name: 'Minimap, to the board' })).toBeTruthy();
    const board = bars()[0]!;
    expect(board.hasAttribute('data-empty')).toBe(true);
    expect(board.getAttribute('title')).toBe('Board progress: board not loaded');
  });
});
