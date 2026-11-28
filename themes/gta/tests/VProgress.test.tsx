// @vitest-environment jsdom
// Progress as a segmented bar like the preview cards ("2/4 STEPS")
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MAX_SEGMENTS, VProgress } from '../src/v/VProgress.js';

afterEach(cleanup);

const bar = () => screen.getByRole('progressbar');
const segments = () => [...bar().querySelectorAll('.gta-v-progress-bar i')];

describe('VProgress', () => {
  it('is a progress bar with a label and values', () => {
    render(<VProgress done={2} total={4} label="Step progress" caption="Steps" />);
    expect(bar().getAttribute('aria-label')).toBe('Step progress');
    expect(bar().getAttribute('aria-valuemin')).toBe('0');
    expect(bar().getAttribute('aria-valuemax')).toBe('4');
    expect(bar().getAttribute('aria-valuenow')).toBe('2');
    expect(bar().querySelector('.gta-v-progress-text')?.textContent).toBe('2/4 Steps');
  });

  it('one segment per step, the finished ones filled', () => {
    render(<VProgress done={2} total={4} label="Steps" caption="Steps" />);
    expect(segments().map((s) => s.hasAttribute('data-on'))).toEqual([true, true, false, false]);
    expect(bar().querySelector('.gta-v-progress-bar')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('above MAX_SEGMENTS steps one continuous percentage bar', () => {
    render(<VProgress done={5} total={MAX_SEGMENTS + 8} label="Steps" caption="Steps" />);
    expect(segments()).toHaveLength(1);
    expect((segments()[0] as HTMLElement).style.width).toBe('25%');
  });

  it('tolerates nonsense values: clamped, whole numbers, an empty bar without steps', () => {
    render(<VProgress done={9} total={3.7} label="Steps" caption="Steps" />);
    expect(bar().getAttribute('aria-valuenow')).toBe('3');
    expect(bar().getAttribute('aria-valuemax')).toBe('3');
    expect(bar().hasAttribute('data-complete')).toBe(true);
    cleanup();
    render(<VProgress done={Number.NaN} total={0} label="Steps" caption="Steps" />);
    expect(bar().getAttribute('aria-valuenow')).toBe('0');
    expect(segments()).toHaveLength(1);
    expect(segments()[0]!.hasAttribute('data-on')).toBe(false);
    expect(bar().hasAttribute('data-complete')).toBe(false);
  });
});
