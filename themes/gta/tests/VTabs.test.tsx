// @vitest-environment jsdom
// Pause-menu tab row: one link per nav entry, badges as red boxes, the active tab marked
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { VTabs } from '../src/v/VTabs.js';
import { fakeGame, fakeHost, fakeNav, renderWithGame } from './helpers/fakes.js';

afterEach(cleanup);

describe('VTabs', () => {
  it('is a navigation with one link per entry in host order', () => {
    renderWithGame(<VTabs />);
    const nav = screen.getByRole('navigation', { name: 'Main navigation' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual(fakeNav().map((item) => item.href));
    expect(links.map((link) => link.querySelector('.gta-v-tab-label')?.textContent)).toEqual(fakeNav().map((item) => item.label));
    expect(links.every((link) => link.classList.contains('gta-v-tab'))).toBe(true);
  });

  it('shows badges only where the host has one', () => {
    renderWithGame(<VTabs />, fakeGame(), fakeHost({ nav: fakeNav('board', { inbox: 2, questions: 1 }) }));
    const badges = [...document.querySelectorAll('.gta-v-tab')].map((tab) => tab.querySelector('.gta-v-badge')?.textContent ?? null);
    expect(badges).toEqual([null, '2', null, '1', null, null]);
  });

  it('marks the active tab as the current page', () => {
    const host = fakeHost({ nav: fakeNav('sessions') });
    renderWithGame(<VTabs />, fakeGame(), host);
    const current = screen.getAllByRole('link').filter((link) => link.getAttribute('aria-current') === 'page');
    expect(current).toHaveLength(1);
    expect(current[0]!.getAttribute('href')).toBe('/sessions');
  });

  it('scrolls the active tab into view', () => {
    const scrolled: string[] = [];
    const original = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = function (this: HTMLElement) {
      scrolled.push(this.getAttribute('href') ?? '');
    };
    try {
      const view = renderWithGame(<VTabs />, fakeGame(), fakeHost({ nav: fakeNav('board') }));
      expect(scrolled).toEqual(['/board']);
      view.unmount();
      renderWithGame(<VTabs />, fakeGame(), fakeHost({ nav: fakeNav('settings') }));
      expect(scrolled).toEqual(['/board', '/settings']);
    } finally {
      HTMLElement.prototype.scrollIntoView = original;
    }
  });

  it('a click changes the page through the host', () => {
    const host = fakeHost();
    renderWithGame(<VTabs />, fakeGame(), host);
    fireEvent.click(screen.getByRole('link', { name: /Sessions/ }));
    expect(host.navigate).toHaveBeenCalledWith('/sessions');
  });
});
