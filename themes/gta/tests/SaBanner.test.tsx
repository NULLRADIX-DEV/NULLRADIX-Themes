// @vitest-environment jsdom
// San Andreas banners: Mission Passed with amount and respect, Busted, Wasted; click or Esc dismisses
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { GameEvent } from '../src/data/events.js';
import { SaBanner } from '../src/sa/SaBanner.js';
import { fakeGame, renderWithGame } from './helpers/fakes.js';

afterEach(cleanup);

const banner = () => document.querySelector('[data-gta-part="banner"]') as HTMLElement | null;
const wordmarks = () => [...banner()!.querySelectorAll('[data-wordmark]')].map((wm) => wm.getAttribute('data-wordmark'));

const PASSED: GameEvent = { kind: 'passed', ticketId: 'NOVA-0003', title: 'Checkout', reward: 40_000 };
const BUSTED: GameEvent = { kind: 'busted', ticketId: 'NOVA-0004', title: 'Payment provider', reason: 'No sandbox access' };

describe('SaBanner', () => {
  it('without a banner only the empty status wrapper is there', () => {
    renderWithGame(<SaBanner />);
    expect(banner()).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('Mission Passed: gold wordmark, amount without leading zeros, respect, then ticket and title', () => {
    renderWithGame(<SaBanner />, fakeGame({ banner: PASSED }));
    expect(screen.getByRole('status').contains(banner())).toBe(true);
    expect(banner()!.getAttribute('data-kind')).toBe('passed');
    expect(wordmarks()).toEqual(['missionPassedSa', 'respect']);
    expect(screen.getByRole('img', { name: 'Mission passed!' })).toBeTruthy();
    expect(banner()!.querySelector('.gta-sa-amount')?.textContent).toBe('$40000');
    expect(banner()!.querySelector('.gta-sa-banner-note')?.textContent).toBe('NOVA-0003 · Checkout');
  });

  it('Busted: wordmark, title and blocked reason', () => {
    renderWithGame(<SaBanner />, fakeGame({ banner: BUSTED }));
    expect(wordmarks()).toEqual(['busted']);
    expect(screen.getByRole('img', { name: 'Busted' })).toBeTruthy();
    expect(banner()!.querySelector('.gta-sa-banner-text')?.textContent).toBe('NOVA-0004 · Payment provider: No sandbox access');
  });

  it('Busted without a reason shows only ticket and title', () => {
    renderWithGame(<SaBanner />, fakeGame({ banner: { ...BUSTED, reason: null } }));
    expect(banner()!.querySelector('.gta-sa-banner-text')?.textContent).toBe('NOVA-0004 · Payment provider');
  });

  it('Wasted: wordmark and a note about the quota', () => {
    renderWithGame(<SaBanner />, fakeGame({ banner: { kind: 'wasted' } }));
    expect(wordmarks()).toEqual(['wasted']);
    expect(banner()!.querySelector('.gta-sa-banner-text')?.textContent).toBe('5-hour quota used up');
  });

  it('clicking the banner dismisses it', () => {
    const game = fakeGame({ banner: PASSED });
    renderWithGame(<SaBanner />, game);
    fireEvent.click(banner()!.querySelector('.gta-sa-banner-in')!);
    expect(game.dismissBanner).toHaveBeenCalledTimes(1);
  });

  it('Esc dismisses the banner without swallowing the key; an already handled Esc does not', () => {
    const game = fakeGame({ banner: BUSTED });
    renderWithGame(<SaBanner />, game);
    const handled = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    handled.preventDefault();
    window.dispatchEvent(handled);
    expect(game.dismissBanner).not.toHaveBeenCalled();
    const esc = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    window.dispatchEvent(esc);
    expect(game.dismissBanner).toHaveBeenCalledTimes(1);
    expect(esc.defaultPrevented).toBe(false);
  });
});
