// @vitest-environment jsdom
// Round San Andreas radar: ring, north mark, streets, one blip per open ticket, links to the board
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { RADAR_INNER, SaRadar } from '../src/sa/SaRadar.js';
import { fakeGame, fakeHost, renderWithGame } from './helpers/fakes.js';

afterEach(cleanup);

const radar = () => document.querySelector('[data-gta-part="radar"]') as HTMLElement;
const blips = () => [...radar().querySelectorAll<SVGElement>('[data-blip]')];

describe('SaRadar', () => {
  it('is a link to the board that names the number of open tickets', () => {
    const host = fakeHost();
    renderWithGame(<SaRadar />, fakeGame(), host);
    const link = screen.getByRole('link', { name: 'Radar: 5 open tickets, to the board' });
    expect(link.getAttribute('href')).toBe('/board');
    expect(radar().contains(link)).toBe(true);
    fireEvent.click(link);
    expect(host.navigate).toHaveBeenCalledWith('/board');
  });

  it('without board data the link names no number', () => {
    renderWithGame(<SaRadar />, fakeGame({ loaded: false, open: 0, blips: [] }));
    expect(screen.getByRole('link', { name: 'Radar, to the board' })).toBeTruthy();
  });

  it('is round: ring and circular clip, "N" at the edge, map purely decorative', () => {
    renderWithGame(<SaRadar />);
    const svg = radar().querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.querySelector('clipPath circle')).not.toBeNull();
    expect(svg.querySelector('.gta-sa-radar-ring')).not.toBeNull();
    expect(svg.querySelector('text')?.textContent).toBe('N');
  });

  it('shows one blip per open ticket in its column color at its position in the circle', () => {
    const game = fakeGame();
    renderWithGame(<SaRadar />, game);
    expect(blips().map((blip) => blip.getAttribute('data-blip'))).toEqual(game.blips.map((b) => b.id));
    for (const blip of game.blips) {
      const el = radar().querySelector(`[data-blip="${blip.id}"]`) as SVGElement;
      expect(el.getAttribute('fill')).toBe(`var(--gta-c-${blip.column})`);
      const cx = Number(el.getAttribute('x')) + Number(el.getAttribute('width')) / 2;
      const cy = Number(el.getAttribute('y')) + Number(el.getAttribute('height')) / 2;
      expect(cx).toBeCloseTo(80 + (blip.x - 0.5) * RADAR_INNER, 1);
      expect(cy).toBeCloseTo(80 + (blip.y - 0.5) * RADAR_INNER, 1);
    }
  });

  it('only blocked blips blink', () => {
    renderWithGame(<SaRadar />);
    expect(blips().filter((blip) => blip.hasAttribute('data-blink')).map((blip) => blip.getAttribute('data-blip'))).toEqual(['NOVA-0004']);
  });

  it('uses the singular correctly and has no blips without tickets', () => {
    renderWithGame(<SaRadar />, fakeGame({ open: 1, blips: fakeGame().blips.slice(0, 1) }));
    expect(screen.getByRole('link', { name: 'Radar: 1 open ticket, to the board' })).toBeTruthy();
    cleanup();
    renderWithGame(<SaRadar />, fakeGame({ open: 0, blips: [] }));
    expect(blips()).toHaveLength(0);
  });
});
