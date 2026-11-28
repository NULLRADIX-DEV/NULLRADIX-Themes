// @vitest-environment jsdom
// Progress, StartAnimation and Mermaid slots of the terminal theme
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BOOT_HOLD_MS, BOOT_KEY, BOOT_STEP_MS, BootScreen, LAST_LOGIN_KEY, rememberBoot } from '../src/BootScreen.js';
import { terminalMermaid } from '../src/mermaid.js';
import { TerminalProgress } from '../src/TerminalProgress.js';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.useRealTimers();
});

describe('Slot Progress', () => {
  it('shows a character bar with a counter and is a progressbar', () => {
    render(<TerminalProgress done={5} total={10} label="Step progress" caption="steps done" />);
    const bar = screen.getByRole('progressbar', { name: 'Step progress' });
    expect(bar.getAttribute('aria-valuenow')).toBe('5');
    expect(bar.getAttribute('aria-valuemax')).toBe('10');
    expect(bar.textContent).toBe('[#####·····]5/10steps done');
  });

  it('stays empty at 0 of 0 and never overflows', () => {
    const { rerender } = render(<TerminalProgress done={0} total={0} label="p" caption="" />);
    expect(screen.getByRole('progressbar').textContent).toContain('[··········]');
    rerender(<TerminalProgress done={12} total={10} label="p" caption="" />);
    expect(screen.getByRole('progressbar').textContent).toContain('[##########]');
  });
});

describe('Slot StartAnimation', () => {
  beforeEach(() => vi.useFakeTimers());

  it('shows boot messages and ends by itself after the last step', () => {
    const onDone = vi.fn();
    render(<BootScreen onDone={onDone} />);
    expect(screen.getByTestId('term-boot').textContent).toContain('_ __');
    act(() => vi.advanceTimersByTime(BOOT_STEP_MS * 2));
    expect(screen.getAllByText(/Started/)).toHaveLength(2);
    act(() => vi.advanceTimersByTime(BOOT_STEP_MS * 4));
    expect(screen.getByText(/Welcome to NULLRADIX/)).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(BOOT_HOLD_MS));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('ends at once on a key press, only once', () => {
    const onDone = vi.fn();
    render(<BootScreen onDone={onDone} />);
    fireEvent.keyDown(window, { key: 'x' });
    fireEvent.pointerDown(window);
    act(() => vi.advanceTimersByTime(5000));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('shows the last login on the next start', () => {
    window.localStorage.setItem(LAST_LOGIN_KEY, '2026-11-09T08:15:00.000Z');
    render(<BootScreen onDone={() => undefined} />);
    act(() => vi.advanceTimersByTime(BOOT_STEP_MS * 6));
    expect(screen.getByText(/Last login: .* on tty1/)).toBeTruthy();
    expect(window.localStorage.getItem(LAST_LOGIN_KEY)).not.toBe('2026-11-09T08:15:00.000Z');
  });

  it('does not run when the setting turns it off', () => {
    rememberBoot(false);
    expect(window.localStorage.getItem(BOOT_KEY)).toBe('off');
    const onDone = vi.fn();
    render(<BootScreen onDone={onDone} />);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('term-boot')).toBeNull();
  });
});

describe('Mermaid', () => {
  it('uses the "base" theme with the colors and font of the theme', () => {
    document.documentElement.style.setProperty('--accent', '#bd93f9');
    document.documentElement.style.setProperty('--font-mono', "'JetBrains Mono', monospace");
    const look = terminalMermaid();
    expect(look.theme).toBe('base');
    expect(look.fontFamily).toBe("'JetBrains Mono', monospace");
    expect(look.themeVariables?.primaryBorderColor).toBe('#bd93f9');
    expect(look.themeCSS).toContain('rx: 0');
    document.documentElement.removeAttribute('style');
  });
});
