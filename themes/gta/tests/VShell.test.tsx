// @vitest-environment jsdom
// GTA V frame: scene, header with wordmark, notice and HUD, tab row, content and footer
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { VShell } from '../src/v/VShell.js';
import { fakeGame, fakeHost, fakeHostWithSearch, NOVA_BOARD, renderWithGame } from './helpers/fakes.js';

afterEach(cleanup);

const part = (name: string) => document.querySelector(`[data-gta-part="${name}"]`) as HTMLElement | null;
const content = <main className="shell-main">page-content</main>;

describe('VShell', () => {
  it('carries the shell test mark and shows wordmark, HUD, tabs and content', () => {
    renderWithGame(<VShell content={content} />);
    const shell = part('shell')!;
    expect(shell.classList.contains('gta-v')).toBe(true);
    const header = shell.querySelector('header') as HTMLElement;
    expect(within(header).getByRole('img', { name: 'NULLRADIX' }).getAttribute('data-wordmark')).toBe('nullradix');
    expect(header.contains(part('hud'))).toBe(true);
    expect(screen.getAllByRole('navigation')).toHaveLength(1);
    // The core renders <main> itself; the frame only wraps it in a scroll area
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(shell.querySelector('.gta-v-main')?.textContent).toBe('page-content');
  });

  it('puts the scene behind everything as decoration', () => {
    renderWithGame(<VShell content={content} />);
    const scene = part('shell')!.querySelector('.gta-v-scene') as HTMLElement;
    expect(scene.getAttribute('aria-hidden')).toBe('true');
    expect(scene.querySelector('svg')).not.toBeNull();
  });

  it('shows board and page in script bottom right, highlighted only after a change', () => {
    const view = renderWithGame(<VShell content={content} />);
    const zone = part('zone')!;
    expect(zone.querySelector('.gta-v-zone-board')?.textContent).toBe('Nova Shop');
    expect(zone.querySelector('.gta-v-zone-page')?.textContent).toBe('Board');
    expect(zone.hasAttribute('data-flash')).toBe(false);
    view.unmount();
    renderWithGame(<VShell content={content} />, fakeGame({ zone: 'Board' }));
    expect(part('zone')!.hasAttribute('data-flash')).toBe(true);
  });

  it('with a current board it also names the project in front', () => {
    const host = fakeHost({ boards: { ...fakeHost().boards, current: { project: 'NOVA', board: NOVA_BOARD } } });
    renderWithGame(<VShell content={content} />, fakeGame(), host);
    expect(part('zone')!.querySelector('.gta-v-zone-board')?.textContent).toBe('Nova · Nova Shop');
  });

  it('without a host search the key hints show only Q and E', () => {
    renderWithGame(<VShell content={content} />);
    const keys = part('shell')!.querySelector('.gta-v-keys') as HTMLElement;
    expect([...keys.querySelectorAll('kbd')].map((kbd) => kbd.textContent)).toEqual(['Q', 'E']);
    expect(within(keys).queryByRole('button', { name: /Search/ })).toBeNull();
  });

  it('key hints: Q and E for the tabs, a click on Ctrl K opens the search', () => {
    const host = fakeHostWithSearch();
    renderWithGame(<VShell content={content} />, fakeGame(), host);
    const keys = part('shell')!.querySelector('.gta-v-keys') as HTMLElement;
    expect([...keys.querySelectorAll('kbd')].map((kbd) => kbd.textContent)).toEqual(['Q', 'E', 'Ctrl', 'K']);
    fireEvent.click(within(keys).getByRole('button', { name: /Search/ }));
    expect(host.openSearch).toHaveBeenCalledTimes(1);
  });

  it('the Stats button opens the stats menu', () => {
    const game = fakeGame();
    renderWithGame(<VShell content={content} />, game);
    fireEvent.click(part('stats-button')!);
    expect(game.setStatsOpen).toHaveBeenCalledWith(true);
  });

  it('the minimap follows the Radar switch', () => {
    const view = renderWithGame(<VShell content={content} />);
    expect(part('radar')).not.toBeNull();
    view.unmount();
    const game = fakeGame();
    renderWithGame(<VShell content={content} />, { ...game, settings: { ...game.settings, radar: false } });
    expect(part('radar')).toBeNull();
  });

  it('phone, banner and stats menu appear only when the game reports them', () => {
    const view = renderWithGame(<VShell content={content} />);
    for (const name of ['phone', 'banner', 'stats']) expect(part(name), name).toBeNull();
    view.unmount();
    renderWithGame(
      <VShell content={content} />,
      fakeGame({ phone: { count: 1 }, banner: { kind: 'passed', ticketId: 'NOVA-0003', title: 'Checkout', reward: 40_000 }, statsOpen: true }),
    );
    for (const name of ['phone', 'banner', 'stats']) expect(part(name), name).not.toBeNull();
  });

  it('Busted and Wasted grey out the frame, Mission Passed does not', () => {
    const events = [
      [{ kind: 'busted', ticketId: 'NOVA-0004', title: 'Payment provider', reason: null }, true],
      [{ kind: 'wasted' }, true],
      [{ kind: 'passed', ticketId: 'NOVA-0003', title: 'Checkout', reward: 40_000 }, false],
    ] as const;
    for (const [banner, dead] of events) {
      const view = renderWithGame(<VShell content={content} />, fakeGame({ banner }));
      expect(part('shell')!.hasAttribute('data-dead'), banner.kind).toBe(dead);
      view.unmount();
    }
    expect(document.documentElement.getAttribute('style')).toBeNull();
  });

  it('the notice appears only when needed: cheat message or board change', () => {
    const view = renderWithGame(<VShell content={content} />);
    expect(part('cheat')).toBeNull();
    expect(part('station')).toBeNull();
    view.unmount();

    const cheats = [
      ['money', 'Cheat activated – +$250,000'],
      ['clear', 'Cheat activated – Wanted level cleared'],
      ['wanted', 'Cheat activated – Five stars'],
    ] as const;
    for (const [cheat, text] of cheats) {
      const shown = renderWithGame(<VShell content={content} />, fakeGame({ cheat }));
      expect(part('cheat')?.textContent).toBe(text);
      shown.unmount();
    }

    renderWithGame(<VShell content={content} />, fakeGame({ station: 'Nova App' }));
    expect(part('station')?.textContent).toContain('Nova App');
  });
});
