// @vitest-environment jsdom
// VHS effects: tape counter in the display and a brief glitch on section change
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, renderHook } from '@testing-library/react';
import { formatCounter, TapeCounter } from '../src/TapeCounter.js';
import { TRACKING_MS, useTracking } from '../src/useTracking.js';

beforeEach(() => {
  vi.useFakeTimers();
  window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  document.documentElement.removeAttribute('data-synth-tracking');
});

describe('formatCounter', () => {
  it('shows HH:MM:SS', () => {
    expect(formatCounter(0)).toBe('00:00:00');
    expect(formatCounter(872_000)).toBe('00:14:32');
    expect(formatCounter(3_600_000)).toBe('01:00:00');
  });

  it('stops at 99:59:59 beyond 99 hours', () => {
    expect(formatCounter(100 * 3_600_000)).toBe('99:59:59');
  });
});

describe('TapeCounter', () => {
  it('counts every second and shows PLAY ▶ as <time> with the clock time in the title', () => {
    const { container } = render(<TapeCounter vhs />);
    const time = container.querySelector('time.synth-osd');
    expect(time?.textContent).toContain('PLAY ▶');
    expect(time?.textContent).toContain('00:00:00');
    expect(time?.getAttribute('title')).toBeTruthy();
    expect(time?.getAttribute('dateTime')).toBeTruthy();
    act(() => vi.advanceTimersByTime(3000));
    expect(container.querySelector('time.synth-osd')?.textContent).toContain('00:00:03');
  });

  it('without VHS only the clock, no PLAY', () => {
    const { container } = render(<TapeCounter vhs={false} />);
    expect(container.textContent).not.toContain('PLAY');
    expect(container.querySelector('.synth-clock')?.textContent).toMatch(/^\d\d:\d\d$/);
  });
});

describe('useTracking', () => {
  const root = () => document.documentElement.hasAttribute('data-synth-tracking');

  it('sets nothing on first render, the attribute for 160 ms on a change', () => {
    const { rerender } = renderHook(({ active }) => useTracking(active, true), { initialProps: { active: 'board' } });
    expect(root()).toBe(false);
    rerender({ active: 'questions' });
    expect(root()).toBe(true);
    act(() => vi.advanceTimersByTime(TRACKING_MS));
    expect(root()).toBe(false);
    expect(TRACKING_MS).toBe(160);
  });

  it('sets nothing with VHS off', () => {
    const { rerender } = renderHook(({ active }) => useTracking(active, false), { initialProps: { active: 'board' } });
    rerender({ active: 'questions' });
    expect(root()).toBe(false);
  });

  it('sets nothing with reduced motion', () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia;
    const { rerender } = renderHook(({ active }) => useTracking(active, true), { initialProps: { active: 'board' } });
    rerender({ active: 'questions' });
    expect(root()).toBe(false);
  });

  it('unmount cleans up the attribute', () => {
    const { rerender, unmount } = renderHook(({ active }) => useTracking(active, true), { initialProps: { active: 'board' } });
    rerender({ active: 'questions' });
    unmount();
    expect(root()).toBe(false);
  });
});
