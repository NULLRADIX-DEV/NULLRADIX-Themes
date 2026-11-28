// @vitest-environment jsdom
// San Andreas progress: one solid bar with a black border like the HUD bars, "2/4 steps" below
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { SaProgress } from '../src/sa/SaProgress.js';

afterEach(cleanup);

const bar = () => screen.getByRole('progressbar');
const fill = () => bar().querySelector('.gta-sa-progress-bar') as HTMLElement;

describe('SaProgress', () => {
  it('is a progress bar with label and values', () => {
    render(<SaProgress done={2} total={4} label="Step progress" caption="steps" />);
    expect(bar().getAttribute('aria-label')).toBe('Step progress');
    expect(bar().getAttribute('aria-valuemin')).toBe('0');
    expect(bar().getAttribute('aria-valuemax')).toBe('4');
    expect(bar().getAttribute('aria-valuenow')).toBe('2');
    expect(bar().querySelector('.gta-sa-progress-text')?.textContent).toBe('2/4 steps');
  });

  it('one solid bar, filled by the share of finished steps', () => {
    render(<SaProgress done={1} total={3} label="Steps" caption="steps" />);
    expect(fill().getAttribute('aria-hidden')).toBe('true');
    expect(fill().style.getPropertyValue('--sa-p')).toBe('33.3%');
    expect(bar().querySelectorAll('.gta-sa-progress-bar i')).toHaveLength(0);
  });

  it('tolerates nonsense values: clamped, whole numbers, empty without steps', () => {
    render(<SaProgress done={9} total={3.7} label="Steps" caption="steps" />);
    expect(bar().getAttribute('aria-valuenow')).toBe('3');
    expect(bar().getAttribute('aria-valuemax')).toBe('3');
    expect(bar().hasAttribute('data-complete')).toBe(true);
    expect(fill().style.getPropertyValue('--sa-p')).toBe('100%');
    cleanup();
    render(<SaProgress done={Number.NaN} total={0} label="Steps" caption="steps" />);
    expect(bar().getAttribute('aria-valuenow')).toBe('0');
    expect(fill().style.getPropertyValue('--sa-p')).toBe('0%');
    expect(bar().hasAttribute('data-complete')).toBe(false);
  });
});
