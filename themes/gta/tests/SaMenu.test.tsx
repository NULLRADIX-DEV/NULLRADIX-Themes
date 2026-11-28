// @vitest-environment jsdom
// San Andreas menu column: wordmark, board switcher, menu list from useNav, Stats and Search
import { createRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { SaMenu } from '../src/sa/SaMenu.js';
import { fakeGame, fakeHost, fakeHostWithSearch, fakeNav, renderWithGame } from './helpers/fakes.js';

afterEach(cleanup);

const nav = () => screen.getByRole('navigation', { name: 'Main navigation' });
const links = () => within(nav()).getAllByRole('link');

describe('SaMenu', () => {
  it('the wordmark and the core board switcher on top', () => {
    renderWithGame(<SaMenu />);
    expect(screen.getByRole('img', { name: 'NULLRADIX' }).getAttribute('data-wordmark')).toBe('nullradix');
    expect(screen.getByText('part-board')).toBeTruthy();
  });

  it('one entry per nav item with icon, label and count', () => {
    renderWithGame(<SaMenu />, fakeGame(), fakeHost({ nav: fakeNav('board', { inbox: 2, questions: 1 }) }));
    expect(links().map((link) => link.querySelector('.gta-sa-menu-label')?.textContent)).toEqual([
      'Board',
      'Inbox',
      'Dashboard',
      'Questions',
      'Sessions',
      'Settings',
    ]);
    expect(links().map((link) => link.querySelector('.gta-sa-menu-count')?.textContent ?? null)).toEqual([null, '2', null, '1', null, null]);
    for (const link of links()) expect(link.querySelector('svg.gta-sa-icon')?.getAttribute('aria-hidden')).toBe('true');
    expect(links()[0]!.getAttribute('href')).toBe('/board');
  });

  it('the active entry is marked as the current page', () => {
    renderWithGame(<SaMenu />, fakeGame(), fakeHost({ nav: fakeNav('sessions') }));
    expect(links().filter((link) => link.getAttribute('aria-current') === 'page').map((link) => link.textContent)).toEqual(['Sessions']);
  });

  it('a click navigates through the host', () => {
    const host = fakeHost();
    renderWithGame(<SaMenu />, fakeGame(), host);
    fireEvent.click(within(nav()).getByRole('link', { name: /Sessions/ }));
    expect(host.navigate).toHaveBeenCalledWith('/sessions');
  });

  it('the Stats entry opens the stats menu and takes the given ref', () => {
    const game = fakeGame();
    const ref = createRef<HTMLButtonElement>();
    renderWithGame(<SaMenu statsButton={ref} />, game);
    const stats = document.querySelector('[data-gta-part="stats-button"]') as HTMLButtonElement;
    expect(stats.getAttribute('aria-haspopup')).toBe('dialog');
    expect(ref.current).toBe(stats);
    fireEvent.click(stats);
    expect(game.setStatsOpen).toHaveBeenCalledWith(true);
  });

  it('without a host search there is no search entry and no Ctrl K hint', () => {
    renderWithGame(<SaMenu />);
    expect(screen.queryByRole('button', { name: /Search/ })).toBeNull();
    expect(document.querySelector('.gta-sa-keys')).toBeNull();
  });

  it('search opens on click, with the Ctrl K hint', () => {
    const host = fakeHostWithSearch();
    renderWithGame(<SaMenu />, fakeGame(), host);
    const search = screen.getByRole('button', { name: /Search/ });
    expect([...search.querySelectorAll('kbd')].map((kbd) => kbd.textContent)).toEqual(['Ctrl', 'K']);
    fireEvent.click(search);
    expect(host.openSearch).toHaveBeenCalledTimes(1);
  });
});
