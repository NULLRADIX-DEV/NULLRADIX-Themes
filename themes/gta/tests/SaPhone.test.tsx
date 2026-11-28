// @vitest-environment jsdom
// Phone call for new questions: the ringing phone with display, Answer (Y) and Decline (N)
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { SaPhone } from '../src/sa/SaPhone.js';
import { fakeGame, renderWithGame } from './helpers/fakes.js';

afterEach(cleanup);

const phone = () => document.querySelector('[data-gta-part="phone"]') as HTMLElement | null;

describe('SaPhone', () => {
  it('without a call only the empty status wrapper is there', () => {
    renderWithGame(<SaPhone />);
    expect(phone()).toBeNull();
    expect(screen.getByRole('status').childElementCount).toBe(0);
  });

  it('the phone appears inside the status wrapper so screen readers announce the call', () => {
    renderWithGame(<SaPhone />, fakeGame({ phone: { count: 1 } }));
    expect(screen.getByRole('status').contains(phone())).toBe(true);
  });

  it('the display uses singular for one new question and plural for several', () => {
    renderWithGame(<SaPhone />, fakeGame({ phone: { count: 1 } }));
    expect(phone()!.querySelector('.gta-sa-phone-display')?.textContent).toBe('New question');
    expect(phone()!.getAttribute('aria-label')).toBe('Call: New question');
    cleanup();
    renderWithGame(<SaPhone />, fakeGame({ phone: { count: 3 } }));
    expect(phone()!.querySelector('.gta-sa-phone-display')?.textContent).toBe('3 new questions');
  });

  it('the phone is hand-drawn and purely decorative', () => {
    renderWithGame(<SaPhone />, fakeGame({ phone: { count: 1 } }));
    const cell = phone()!.querySelector('svg.gta-sa-cell') as SVGElement;
    expect(cell.getAttribute('aria-hidden')).toBe('true');
  });

  it('Answer calls answerPhone, Decline calls dismissPhone; the Y and N keys are shown next to them', () => {
    const game = fakeGame({ phone: { count: 2 } });
    renderWithGame(<SaPhone />, game);
    const answer = screen.getByRole('button', { name: /Answer/ });
    const decline = screen.getByRole('button', { name: /Decline/ });
    expect(answer.querySelector('kbd')?.textContent).toBe('Y');
    expect(decline.querySelector('kbd')?.textContent).toBe('N');
    fireEvent.click(answer);
    expect(game.answerPhone).toHaveBeenCalledTimes(1);
    fireEvent.click(decline);
    expect(game.dismissPhone).toHaveBeenCalledTimes(1);
  });
});
