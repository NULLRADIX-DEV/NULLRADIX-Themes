// @vitest-environment jsdom
// GTA V loading screen: two panels, wordmark, tip, spinner; ends after a timeout, click or key
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { BOOT_KEY } from '../src/settings.js';
import { BOOT_MS, TIPS, VBoot } from '../src/v/VBoot.js';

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

const boot = () => document.querySelector('[data-gta-part="boot"]') as HTMLElement | null;

describe('VBoot', () => {
  it('shows two scene panels, the wordmark, a tip and "Loading Board"', () => {
    render(<VBoot onDone={vi.fn()} />);
    const screen = boot()!;
    expect(screen.classList.contains('gta-boot')).toBe(true);
    expect(screen.querySelectorAll('.gta-v-boot-panel svg')).toHaveLength(2);
    expect(screen.querySelector('[data-wordmark="nullradix"]')).not.toBeNull();
    expect(screen.querySelector('.gta-v-boot-spin')?.textContent).toBe('Loading Board');
    expect(TIPS).toContain(screen.querySelector('.gta-v-boot-tip p')?.textContent);
  });

  it('has at least six distinct board tips', () => {
    expect(TIPS.length).toBeGreaterThanOrEqual(6);
    expect(new Set(TIPS).size).toBe(TIPS.length);
    expect(TIPS).toContain('Every blocked ticket earns you a wanted star.');
  });

  it('picks the tip at random', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    render(<VBoot onDone={vi.fn()} />);
    expect(boot()!.querySelector('.gta-v-boot-tip p')?.textContent).toBe(TIPS.at(-1));
  });

  it('ends exactly once after BOOT_MS', () => {
    const onDone = vi.fn();
    render(<VBoot onDone={onDone} />);
    act(() => vi.advanceTimersByTime(BOOT_MS - 1));
    expect(onDone).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onDone).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(BOOT_MS));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('ends at once on a click or key press', () => {
    const onDone = vi.fn();
    render(<VBoot onDone={onDone} />);
    fireEvent.pointerDown(window);
    expect(onDone).toHaveBeenCalledTimes(1);
    cleanup();
    const onKey = vi.fn();
    render(<VBoot onDone={onKey} />);
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(onKey).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(BOOT_MS));
    expect(onKey).toHaveBeenCalledTimes(1);
  });

  it('with the loading screen switch off it ends at once and shows nothing', () => {
    window.localStorage.setItem(BOOT_KEY, 'off');
    const onDone = vi.fn();
    const { container } = render(<VBoot onDone={onDone} />);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(container.innerHTML).toBe('');
  });

  it('with reduced motion it ends at once and shows nothing', () => {
    mockMotion(true);
    const onDone = vi.fn();
    const { container } = render(<VBoot onDone={onDone} />);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(container.innerHTML).toBe('');
  });

  it('clears timers and listeners on unmount', () => {
    const onDone = vi.fn();
    const { unmount } = render(<VBoot onDone={onDone} />);
    unmount();
    fireEvent.keyDown(window, { key: 'Enter' });
    act(() => vi.advanceTimersByTime(BOOT_MS));
    expect(onDone).not.toHaveBeenCalled();
  });
});
