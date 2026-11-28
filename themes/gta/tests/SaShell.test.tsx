// @vitest-environment jsdom
// San Andreas frame: scene, menu column with radar, header with title and HUD, content, subtitle, zone
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { SaShell } from '../src/sa/SaShell.js';
import { fakeGame, renderWithGame } from './helpers/fakes.js';

afterEach(cleanup);

const part = (name: string) => document.querySelector(`[data-gta-part="${name}"]`) as HTMLElement | null;
const content = <main className="shell-main">page-content</main>;

describe('SaShell', () => {
  it('carries the shell marker and shows wordmark, HUD, menu and content', () => {
    renderWithGame(<SaShell content={content} />);
    const shell = part('shell')!;
    expect(shell.classList.contains('gta-sa')).toBe(true);
    expect(within(shell).getByRole('img', { name: 'NULLRADIX' }).getAttribute('data-wordmark')).toBe('nullradix');
    expect(shell.querySelector('header')?.contains(part('hud'))).toBe(true);
    expect(screen.getAllByRole('navigation').map((nav) => nav.getAttribute('aria-label'))).toEqual(['Main navigation']);
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(shell.querySelector('.gta-sa-main')?.textContent).toBe('page-content');
  });

  it('puts the decorative scene behind everything', () => {
    renderWithGame(<SaShell content={content} />);
    const scene = part('shell')!.querySelector('.gta-sa-scene') as HTMLElement;
    expect(scene.getAttribute('aria-hidden')).toBe('true');
    expect(scene.querySelector('svg')).not.toBeNull();
  });

  it('the radar sits at the foot of the menu column and follows the radar setting', () => {
    const view = renderWithGame(<SaShell content={content} />);
    const side = part('shell')!.querySelector('.gta-sa-side') as HTMLElement;
    expect(side.contains(part('radar'))).toBe(true);
    expect(side.contains(screen.getByRole('navigation'))).toBe(true);
    view.unmount();
    const game = fakeGame();
    renderWithGame(<SaShell content={content} />, { ...game, settings: { ...game.settings, radar: false } });
    expect(part('radar')).toBeNull();
  });

  it('shows the page name as a zone, flashed only after navigation', () => {
    const view = renderWithGame(<SaShell content={content} />);
    expect(part('zone')!.textContent).toBe('Board');
    expect(part('zone')!.hasAttribute('data-flash')).toBe(false);
    view.unmount();
    renderWithGame(<SaShell content={content} />, fakeGame({ zone: 'Board' }));
    expect(part('zone')!.hasAttribute('data-flash')).toBe(true);
  });

  it('the Stats entry opens the stats menu', () => {
    const game = fakeGame();
    renderWithGame(<SaShell content={content} />, game);
    fireEvent.click(part('stats-button')!);
    expect(game.setStatsOpen).toHaveBeenCalledWith(true);
  });

  it('phone, banner and stats menu appear only when the game reports them', () => {
    const view = renderWithGame(<SaShell content={content} />);
    for (const name of ['phone', 'banner', 'stats', 'cheat']) expect(part(name), name).toBeNull();
    view.unmount();
    renderWithGame(
      <SaShell content={content} />,
      fakeGame({ phone: { count: 1 }, banner: { kind: 'passed', ticketId: 'NOVA-0003', title: 'Checkout', reward: 40_000 }, statsOpen: true, cheat: 'money' }),
    );
    for (const name of ['phone', 'banner', 'stats', 'cheat']) expect(part(name), name).not.toBeNull();
  });

  it('the phone sits in the frame footer, not over the content', () => {
    renderWithGame(<SaShell content={content} />, fakeGame({ phone: { count: 1 } }));
    const bottom = part('shell')!.querySelector('.gta-sa-bottom') as HTMLElement;
    expect(bottom.contains(part('phone'))).toBe(true);
    expect(part('shell')!.querySelector('.gta-sa-main')?.contains(part('phone'))).toBe(false);
  });

  it('Busted and Wasted darken the frame, Mission Passed does not; <html> stays untouched', () => {
    const events = [
      [{ kind: 'busted', ticketId: 'NOVA-0004', title: 'Payment provider', reason: null }, true],
      [{ kind: 'wasted' }, true],
      [{ kind: 'passed', ticketId: 'NOVA-0003', title: 'Checkout', reward: 40_000 }, false],
    ] as const;
    for (const [banner, dead] of events) {
      const view = renderWithGame(<SaShell content={content} />, fakeGame({ banner }));
      expect(part('shell')!.hasAttribute('data-dead'), banner.kind).toBe(dead);
      view.unmount();
    }
    expect(document.documentElement.getAttribute('style')).toBeNull();
  });

  it('with the stats menu open the frame carries data-stats', () => {
    renderWithGame(<SaShell content={content} />, fakeGame({ statsOpen: true }));
    expect(part('shell')!.hasAttribute('data-stats')).toBe(true);
  });
});
