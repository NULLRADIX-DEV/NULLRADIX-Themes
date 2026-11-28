// @vitest-environment jsdom
// Phone message for new questions: View opens the questions, Close hides it
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { VPhone } from '../src/v/VPhone.js';
import { fakeGame, renderWithGame } from './helpers/fakes.js';

afterEach(cleanup);

const phone = () => document.querySelector('[data-gta-part="phone"]') as HTMLElement | null;

describe('VPhone', () => {
  it('without a call only the empty status wrapper is rendered', () => {
    renderWithGame(<VPhone />);
    expect(phone()).toBeNull();
    expect(screen.getByRole('status').childElementCount).toBe(0);
  });

  it('the message appears inside the status wrapper so screen readers announce it', () => {
    renderWithGame(<VPhone />, fakeGame({ phone: { count: 1 } }));
    expect(screen.getByRole('status').contains(phone())).toBe(true);
  });

  it('reports one new question in the singular, several in the plural', () => {
    renderWithGame(<VPhone />, fakeGame({ phone: { count: 1 } }));
    expect(phone()?.textContent).toContain('New question');
    cleanup();
    renderWithGame(<VPhone />, fakeGame({ phone: { count: 3 } }));
    expect(phone()?.textContent).toContain('3 new questions');
  });

  it('shows the yellow question mark as decoration', () => {
    renderWithGame(<VPhone />, fakeGame({ phone: { count: 1 } }));
    const icon = phone()!.querySelector('.gta-v-phone-icon') as HTMLElement;
    expect(icon.getAttribute('aria-hidden')).toBe('true');
    expect(icon.querySelector('svg')).not.toBeNull();
  });

  it('"View" calls answerPhone, "Close" calls dismissPhone', () => {
    const game = fakeGame({ phone: { count: 2 } });
    renderWithGame(<VPhone />, game);
    fireEvent.click(screen.getByRole('button', { name: 'View' }));
    expect(game.answerPhone).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Close message' }));
    expect(game.dismissPhone).toHaveBeenCalledTimes(1);
  });
});
