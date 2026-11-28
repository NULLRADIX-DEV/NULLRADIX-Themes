// @vitest-environment jsdom
// Start animation "Sunrise Drive": sunrise over the grid, skippable and can be turned off
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BOOT_KEY, PALETTE_KEY, SUNRISE_MS, SunriseDrive, rememberBoot, rememberPalette } from '../src/SunriseDrive.js';
import theme from '../src/main.js';

function mockMotion(reduce: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: reduce && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  vi.useFakeTimers();
  mockMotion(false);
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('Start animation "Sunrise Drive"', () => {
  it('is registered as the StartAnimation slot', () => {
    expect(theme.slots.StartAnimation).toBe(SunriseDrive);
  });

  it('shows the scene and ends exactly once after SUNRISE_MS', () => {
    const onDone = vi.fn();
    render(<SunriseDrive onDone={onDone} />);
    const scene = screen.getByTestId('synth-sunrise');
    expect(scene.querySelector('.synth-sunrise-word')?.textContent).toBe('NULLRADIX');
    expect(scene.querySelector('.synth-sunrise-skip')?.textContent).toBe('PRESS START');
    act(() => vi.advanceTimersByTime(SUNRISE_MS - 1));
    expect(onDone).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onDone).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(SUNRISE_MS));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('ends at once on a key press, the timer does not fire again afterwards', () => {
    const onDone = vi.fn();
    render(<SunriseDrive onDone={onDone} />);
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onDone).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(SUNRISE_MS));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('ends at once on a click', () => {
    const onDone = vi.fn();
    render(<SunriseDrive onDone={onDone} />);
    fireEvent.pointerDown(window);
    expect(onDone).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(SUNRISE_MS));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('ends at once without markup when the setting is off', () => {
    rememberBoot(false);
    expect(window.localStorage.getItem(BOOT_KEY)).toBe('off');
    const onDone = vi.fn();
    render(<SunriseDrive onDone={onDone} />);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('synth-sunrise')).toBeNull();
  });

  it('ends at once without markup with reduced motion', () => {
    mockMotion(true);
    const onDone = vi.fn();
    render(<SunriseDrive onDone={onDone} />);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('synth-sunrise')).toBeNull();
  });

  it('applies the remembered palette to its own root element', () => {
    rememberPalette('miami');
    expect(window.localStorage.getItem(PALETTE_KEY)).toBe('miami');
    render(<SunriseDrive onDone={() => undefined} />);
    expect(screen.getByTestId('synth-sunrise').getAttribute('data-synth-palette')).toBe('miami');
  });

  it('runs without errors even with blocked localStorage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => rememberBoot(true)).not.toThrow();
    const onDone = vi.fn();
    render(<SunriseDrive onDone={onDone} />);
    expect(screen.getByTestId('synth-sunrise')).toBeTruthy();
    act(() => vi.advanceTimersByTime(SUNRISE_MS));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('removes timer and listeners on unmount', () => {
    const onDone = vi.fn();
    const remove = vi.spyOn(window, 'removeEventListener');
    const { unmount } = render(<SunriseDrive onDone={onDone} />);
    unmount();
    expect(remove.mock.calls.map(([type]) => type)).toEqual(expect.arrayContaining(['keydown', 'pointerdown']));
    fireEvent.keyDown(window, { key: 'Enter' });
    act(() => vi.advanceTimersByTime(SUNRISE_MS));
    expect(onDone).not.toHaveBeenCalled();
  });
});
