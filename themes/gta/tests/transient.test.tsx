// @vitest-environment jsdom
// Briefly shown values: after a change or when a counter rises
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HOLD_MS, SETTLE_MS, useChanged, useIncrease } from '../src/shared/transient.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('useChanged', () => {
  it('the first defined value triggers nothing, a change shows for ms', () => {
    const { result, rerender } = renderHook(({ value }) => useChanged(value, 2500), { initialProps: { value: undefined as string | undefined | null } });
    expect(result.current).toBeNull();
    rerender({ value: 'Board' });
    expect(result.current).toBeNull();
    rerender({ value: 'Board' });
    expect(result.current).toBeNull();
    rerender({ value: 'Questions' });
    expect(result.current).toBe('Questions');
    act(() => vi.advanceTimersByTime(2499));
    expect(result.current).toBe('Questions');
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBeNull();
  });

  it('another change restarts the timer', () => {
    const { result, rerender } = renderHook(({ value }) => useChanged(value, 2500), { initialProps: { value: 'A' } });
    rerender({ value: 'B' });
    act(() => vi.advanceTimersByTime(2000));
    rerender({ value: 'C' });
    act(() => vi.advanceTimersByTime(2000));
    expect(result.current).toBe('C');
    act(() => vi.advanceTimersByTime(500));
    expect(result.current).toBeNull();
  });

  it('null in between does not count as a change', () => {
    const { result, rerender } = renderHook(({ value }) => useChanged(value, 2500), { initialProps: { value: 'A' as string | null } });
    rerender({ value: null });
    expect(result.current).toBeNull();
    rerender({ value: 'A' });
    expect(result.current).toBeNull();
    rerender({ value: null });
    rerender({ value: 'B' });
    expect(result.current).toBe('B');
  });

  it('clears the timer on unmount', () => {
    const { rerender, unmount } = renderHook(({ value }) => useChanged(value, 2500), { initialProps: { value: 'A' } });
    rerender({ value: 'B' });
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('useIncrease', () => {
  // Like the real host: starts at 0, the real number follows shortly after
  function mounted(count = 0, enabled = true) {
    const view = renderHook(({ count, on }) => useIncrease(count, 15_000, on), { initialProps: { count, on: enabled } });
    return { ...view, set: (next: number, on = enabled) => view.rerender({ count: next, on }) };
  }
  const settle = () => act(() => vi.advanceTimersByTime(SETTLE_MS));

  it('while settling, every value only sets the baseline', () => {
    const { result, set } = mounted();
    set(3);
    expect(result.current.value).toBeNull();
    settle();
    expect(result.current.value).toBeNull();
    set(4);
    expect(result.current.value).toBe(1);
  });

  it('after a drop to 0 the old count stays the baseline during the hold time', () => {
    const { result, set } = mounted(3);
    settle();
    set(0);
    set(3);
    expect(result.current.value).toBeNull();
    set(0);
    set(4);
    expect(result.current.value).toBe(1);
  });

  it('the old count expires after the hold time', () => {
    const { result, set } = mounted(3);
    settle();
    set(0);
    act(() => vi.advanceTimersByTime(HOLD_MS));
    set(1);
    expect(result.current.value).toBe(1);
  });

  it('clears settle, hold and display timers on unmount', () => {
    const { set, unmount } = mounted(3);
    set(5);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    const again = mounted(3);
    settle();
    again.set(0);
    again.set(4);
    again.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('the first value triggers nothing; an increase reports the number of new ones', () => {
    const { result, rerender } = renderHook(({ count }) => useIncrease(count, 15_000, true), { initialProps: { count: 3 } });
    settle();
    expect(result.current.value).toBeNull();
    rerender({ count: 2 });
    expect(result.current.value).toBeNull();
    rerender({ count: 4 });
    expect(result.current.value).toBe(2);
  });

  it('further increases add up and restart the timer; gone after ms', () => {
    const { result, rerender } = renderHook(({ count }) => useIncrease(count, 15_000, true), { initialProps: { count: 0 } });
    settle();
    rerender({ count: 1 });
    act(() => vi.advanceTimersByTime(10_000));
    rerender({ count: 3 });
    expect(result.current.value).toBe(3);
    act(() => vi.advanceTimersByTime(14_999));
    expect(result.current.value).toBe(3);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current.value).toBeNull();
  });

  it('clear() hides at once', () => {
    const { result, rerender } = renderHook(({ count }) => useIncrease(count, 15_000, true), { initialProps: { count: 0 } });
    settle();
    rerender({ count: 1 });
    act(() => result.current.clear());
    expect(result.current.value).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
    rerender({ count: 2 });
    expect(result.current.value).toBe(1);
  });

  it('disabled it reports nothing and does not catch up on increases later', () => {
    const { result, rerender } = renderHook(({ count, on }) => useIncrease(count, 15_000, on), { initialProps: { count: 0, on: false } });
    settle();
    rerender({ count: 2, on: false });
    expect(result.current.value).toBeNull();
    rerender({ count: 2, on: true });
    expect(result.current.value).toBeNull();
    rerender({ count: 3, on: true });
    expect(result.current.value).toBe(1);
    rerender({ count: 3, on: false });
    expect(result.current.value).toBeNull();
  });
});
