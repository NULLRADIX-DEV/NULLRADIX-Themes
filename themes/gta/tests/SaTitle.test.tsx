// @vitest-environment jsdom
// San Andreas content header: gothic page title, subline from real data and help box
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, screen } from '@testing-library/react';
import { SaTitle } from '../src/sa/SaTitle.js';
import { fakeGame, fakeNav, renderWithGame } from './helpers/fakes.js';

afterEach(cleanup);

const info = () => document.querySelector('.gta-sa-title-info')?.textContent;
const onPage = (id: 'board' | 'sessions') => {
  const nav = fakeNav(id);
  return { nav, active: nav.find((item) => item.active) };
};

describe('SaTitle', () => {
  it('shows the active page name large, without a second h1 next to the page one', () => {
    renderWithGame(<SaTitle />, fakeGame(onPage('sessions')));
    expect(document.querySelector('.gta-sa-title-page')?.textContent).toBe('Sessions');
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('on the board: open missions and blocked', () => {
    renderWithGame(<SaTitle />, fakeGame({ ...onPage('board'), total: 7, open: 5, blocked: 1 }));
    expect(info()).toBe('5 missions, 1 blocked');
    cleanup();
    renderWithGame(<SaTitle />, fakeGame({ ...onPage('board'), open: 1, blocked: 0 }));
    expect(info()).toBe('1 mission, 0 blocked');
  });

  it('on other pages: open tickets and questions', () => {
    renderWithGame(<SaTitle />, fakeGame({ ...onPage('sessions'), open: 5, questions: 2 }));
    expect(info()).toBe('5 open · 2 questions');
    cleanup();
    renderWithGame(<SaTitle />, fakeGame({ ...onPage('sessions'), open: 5, questions: 1 }));
    expect(info()).toBe('5 open · 1 question');
  });

  it('without board data the subline names only what is known', () => {
    renderWithGame(<SaTitle />, fakeGame({ ...onPage('sessions'), loaded: false, open: 0, questions: 2 }));
    expect(info()).toBe('2 questions');
    cleanup();
    renderWithGame(<SaTitle />, fakeGame({ ...onPage('board'), loaded: false, open: 0, blocked: 0, questions: 1 }));
    expect(info()).toBe('1 question');
  });

  it('the help box appears only after a board switch; the status wrapper stays', () => {
    const view = renderWithGame(<SaTitle />);
    expect(screen.getByRole('status').textContent).toBe('');
    expect(document.querySelector('[data-gta-part="station"]')).toBeNull();
    view.unmount();
    renderWithGame(<SaTitle />, fakeGame({ station: 'Nova App' }));
    const station = document.querySelector('[data-gta-part="station"]') as HTMLElement;
    expect(screen.getByRole('status').contains(station)).toBe(true);
    expect(station.textContent).toContain('Nova App');
  });
});
