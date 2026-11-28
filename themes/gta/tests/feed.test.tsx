// @vitest-environment jsdom
// Board state stays fresh: event stream, no pile-up, safety net, cleanup, late answers
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEBOUNCE_MS, MAX_WAIT_MS, RECONNECT_MAX_MS, RECONNECT_MS, REQUEST_MS, SAFETY_MS, useBoardFeed } from '../src/data/feed.js';

const KEY = 'cd'.repeat(32);
const A = 'board-a';
const B = 'board-b';

// Fake EventSource: remembers every stream, events come by emit()
class FakeEventSource {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 2;
  static all: FakeEventSource[] = [];
  readyState = FakeEventSource.OPEN;
  onerror: (() => void) | null = null;
  onopen: (() => void) | null = null;
  private listeners = new Map<string, (event: { data: string }) => void>();
  constructor(readonly url: string) {
    FakeEventSource.all.push(this);
  }
  addEventListener(type: string, listener: (event: { data: string }) => void, options?: { once?: boolean }) {
    this.listeners.set(type, options?.once ? (event) => { this.listeners.delete(type); listener(event); } : listener);
  }
  close() {
    this.readyState = FakeEventSource.CLOSED;
  }
  emit(type: string, data: unknown = {}) {
    act(() => this.listeners.get(type)?.({ data: typeof data === 'string' ? data : JSON.stringify(data) }));
  }
  change(entity: string, entityId = 'e1') {
    this.emit('change', { seq: 1, entity, entityId, op: 'update', at: 0 });
  }
}

// Fake fetch: every request waits until the test answers it
interface Call {
  url: string;
  headers: Record<string, string>;
  signal: AbortSignal;
  answer(json: unknown): void;
  fail(): void;
}
let calls: Call[];

// Like the real fetch: an abort fails the request
function fakeFetch(url: string, init: { signal: AbortSignal; headers: Record<string, string> }) {
  return new Promise((resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    calls.push({
      url,
      headers: init.headers,
      signal: init.signal,
      answer: (json) => resolve(new Response(JSON.stringify(json), { status: 200 })),
      fail: () => reject(new TypeError('offline')),
    });
  });
}

const flush = () =>
  act(async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
  });

// Answer of the daemon with one ticket of the given title
const list = (title = 'Cart') => ({ items: [{ key: 'NOVA-0001', title, status: 'in-progress', column: 'in-progress', stepsDone: 0, stepsTotal: 2 }] });
const titleOf = (view: { columns: { tickets: { title: string }[] }[] } | null | undefined) => view?.columns.flatMap((c) => c.tickets)[0]?.title;

async function answer(call: Call, json: unknown) {
  call.answer(json);
  await flush();
}

const tick = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const last = <T,>(items: T[]) => items[items.length - 1]!;

// Set the visibility of the tab and report it like the browser
let shown: DocumentVisibilityState = 'visible';
function visibility(state: DocumentVisibilityState) {
  shown = state;
  act(() => void document.dispatchEvent(new Event('visibilitychange')));
}
Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => shown });

beforeEach(() => {
  shown = 'visible';
  calls = [];
  FakeEventSource.all = [];
  window.sessionStorage.setItem('nullradix-tab-key', KEY);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  vi.stubGlobal('fetch', vi.fn(fakeFetch));
  vi.stubGlobal('EventSource', FakeEventSource);
  vi.spyOn(console, 'error');
  vi.spyOn(console, 'warn');
  vi.spyOn(console, 'log');
});

afterEach(() => {
  // Tear the hooks down, or they still listen to visibilitychange in the next test
  cleanup();
  window.sessionStorage.clear();
  // Nothing to the console
  expect(console.error).not.toHaveBeenCalled();
  expect(console.warn).not.toHaveBeenCalled();
  expect(console.log).not.toHaveBeenCalled();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('useBoardFeed', () => {
  it('without a board: no state, no request, no stream', () => {
    const { result } = renderHook(() => useBoardFeed(null));
    expect(result.current).toEqual({ view: null, failed: false });
    act(() => vi.advanceTimersByTime(60_000));
    expect(calls).toHaveLength(0);
    expect(FakeEventSource.all).toHaveLength(0);
  });

  it('loads at once with the key of the tab and opens the event stream with ?k=', async () => {
    const { result } = renderHook(() => useBoardFeed(A));
    expect(calls.map((c) => c.url)).toEqual([`/api/v1/tickets?boardId=${A}`]);
    expect(calls[0]!.headers).toEqual({ 'X-Nullradix-Key': KEY });
    expect(FakeEventSource.all.map((s) => s.url)).toEqual([`/api/v1/events?k=${KEY}`]);
    expect(result.current.view).toBeNull();
    await answer(calls[0]!, list());
    expect(result.current.failed).toBe(false);
    expect(result.current.view?.boardId).toBe(A);
    expect(titleOf(result.current.view)).toBe('Cart');
  });

  it('reloads on ticket changes, changes of this board and reset, nothing else', async () => {
    const { result } = renderHook(() => useBoardFeed(A));
    await answer(calls[0]!, list());
    const source = FakeEventSource.all[0]!;
    source.change('board', B);
    source.change('run');
    source.change('comment');
    source.emit('change', 'not json');
    source.emit('change', 'null');
    source.emit('change', 'x'.repeat(5000));
    tick(DEBOUNCE_MS);
    expect(calls).toHaveLength(1);
    source.change('ticket');
    expect(calls).toHaveLength(1);
    tick(DEBOUNCE_MS);
    expect(calls).toHaveLength(2);
    await answer(calls[1]!, list('Checkout'));
    expect(titleOf(result.current.view)).toBe('Checkout');
    source.change('board', A);
    tick(DEBOUNCE_MS);
    expect(calls).toHaveLength(3);
    await answer(calls[2]!, list());
    source.change('question');
    tick(DEBOUNCE_MS);
    expect(calls).toHaveLength(4);
    await answer(calls[3]!, list());
    source.emit('reset', { seq: 9 });
    tick(DEBOUNCE_MS);
    expect(calls).toHaveLength(5);
  });

  it('no pile-up: during a request it reloads exactly once afterwards', async () => {
    renderHook(() => useBoardFeed(A));
    const source = FakeEventSource.all[0]!;
    await answer(calls[0]!, list());
    source.change('ticket');
    tick(DEBOUNCE_MS);
    expect(calls).toHaveLength(2);
    // events during the request wait for it, then reload once
    for (let i = 0; i < 4; i++) source.change('ticket');
    tick(DEBOUNCE_MS);
    expect(calls).toHaveLength(2);
    await answer(calls[1]!, list());
    expect(calls).toHaveLength(3);
    await answer(calls[2]!, list());
    expect(calls).toHaveLength(3);
  });

  it('safety net: reloads every 30 s while the stream is not open', async () => {
    renderHook(() => useBoardFeed(A));
    await answer(calls[0]!, list());
    tick(SAFETY_MS);
    expect(calls).toHaveLength(1);
    FakeEventSource.all[0]!.readyState = FakeEventSource.CONNECTING;
    tick(SAFETY_MS - 1);
    expect(calls).toHaveLength(1);
    tick(1);
    expect(calls).toHaveLength(2);
  });

  it('safety net without EventSource: loads every 30 s', async () => {
    vi.stubGlobal('EventSource', undefined);
    renderHook(() => useBoardFeed(A));
    await answer(calls[0]!, list());
    tick(SAFETY_MS);
    expect(calls).toHaveLength(2);
    await answer(calls[1]!, list());
    tick(SAFETY_MS);
    expect(calls).toHaveLength(3);
  });

  it('on teardown: stream closed, request aborted, no timers left', () => {
    const { unmount } = renderHook(() => useBoardFeed(A));
    unmount();
    expect(FakeEventSource.all[0]!.readyState).toBe(FakeEventSource.CLOSED);
    expect(calls[0]!.signal.aborted).toBe(true);
    tick(120_000);
    expect(calls).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('hiding closes the stream and stops the safety net', async () => {
    renderHook(() => useBoardFeed(A));
    await answer(calls[0]!, list());
    visibility('hidden');
    expect(FakeEventSource.all[0]!.readyState).toBe(FakeEventSource.CLOSED);
    tick(120_000);
    expect(calls).toHaveLength(1);
    expect(FakeEventSource.all).toHaveLength(1);
  });

  it('showing opens the stream again and loads exactly once', async () => {
    const { result } = renderHook(() => useBoardFeed(A));
    await answer(calls[0]!, list());
    visibility('hidden');
    visibility('visible');
    expect(FakeEventSource.all).toHaveLength(2);
    expect(last(FakeEventSource.all).readyState).toBe(FakeEventSource.OPEN);
    expect(calls).toHaveLength(2);
    // Another event while the tab is visible already changes nothing
    visibility('visible');
    expect(FakeEventSource.all).toHaveLength(2);
    expect(calls).toHaveLength(2);
    await answer(calls[1]!, list('Checkout'));
    expect(titleOf(result.current.view)).toBe('Checkout');
    last(FakeEventSource.all).emit('reset');
    tick(DEBOUNCE_MS);
    expect(calls).toHaveLength(3);
  });

  it('mount in a hidden tab: loads once, opens no stream until the tab shows', async () => {
    visibility('hidden');
    renderHook(() => useBoardFeed(A));
    await answer(calls[0]!, list());
    expect(FakeEventSource.all).toHaveLength(0);
    tick(120_000);
    expect(calls).toHaveLength(1);
    visibility('visible');
    expect(FakeEventSource.all).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  it('on teardown: the visibilitychange listener is removed, no timers left', () => {
    const remove = vi.spyOn(document, 'removeEventListener');
    const { unmount } = renderHook(() => useBoardFeed(A));
    visibility('hidden');
    visibility('visible');
    unmount();
    expect(remove.mock.calls.filter((c) => c[0] === 'visibilitychange')).toHaveLength(1);
    visibility('hidden');
    visibility('visible');
    expect(FakeEventSource.all).toHaveLength(2);
    expect(FakeEventSource.all.every((s) => s.readyState === FakeEventSource.CLOSED)).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('on a board switch: state null at once, old things cleaned up, a late answer does not count', async () => {
    const { result, rerender } = renderHook(({ id }) => useBoardFeed(id), { initialProps: { id: A } });
    await answer(calls[0]!, list());
    FakeEventSource.all[0]!.change('ticket');
    tick(DEBOUNCE_MS);
    const old = calls[1]!;
    rerender({ id: B });
    expect(result.current).toEqual({ view: null, failed: false });
    expect(FakeEventSource.all[0]!.readyState).toBe(FakeEventSource.CLOSED);
    expect(old.signal.aborted).toBe(true);
    expect(last(calls).url).toBe(`/api/v1/tickets?boardId=${B}`);
    expect(FakeEventSource.all).toHaveLength(2);
    await answer(old, list('late'));
    expect(result.current.view).toBeNull();
    await answer(last(calls), list());
    expect(result.current.view?.boardId).toBe(B);
    rerender({ id: B });
    expect(calls).toHaveLength(3);
  });

  it('a board change concerns only the current board', async () => {
    renderHook(({ id }) => useBoardFeed(id), { initialProps: { id: B } });
    await answer(calls[0]!, list());
    FakeEventSource.all[0]!.change('board', A);
    tick(DEBOUNCE_MS);
    expect(calls).toHaveLength(1);
    FakeEventSource.all[0]!.change('board', B);
    tick(DEBOUNCE_MS);
    expect(calls).toHaveLength(2);
  });

  it('error: failed, the last good state stays; then good again', async () => {
    const { result } = renderHook(() => useBoardFeed(A));
    await answer(calls[0]!, list());
    const source = FakeEventSource.all[0]!;
    source.emit('reset');
    tick(DEBOUNCE_MS);
    calls[1]!.fail();
    await flush();
    expect(result.current.failed).toBe(true);
    expect(titleOf(result.current.view)).toBe('Cart');
    source.emit('reset');
    tick(DEBOUNCE_MS);
    await answer(calls[2]!, { broken: true });
    expect(result.current.failed).toBe(true);
    expect(titleOf(result.current.view)).toBe('Cart');
    source.emit('reset');
    tick(DEBOUNCE_MS);
    await answer(calls[3]!, list('Checkout'));
    expect(result.current.failed).toBe(false);
    expect(titleOf(result.current.view)).toBe('Checkout');
  });

  it('the first ready adds no second load, a reconnected stream reloads on its ready', async () => {
    renderHook(() => useBoardFeed(A));
    await answer(calls[0]!, list());
    FakeEventSource.all[0]!.emit('ready', { seq: 4 });
    tick(DEBOUNCE_MS);
    expect(calls).toHaveLength(1);
    act(() => FakeEventSource.all[0]!.onerror?.());
    tick(RECONNECT_MS);
    last(FakeEventSource.all).emit('ready', { seq: 9 });
    tick(DEBOUNCE_MS);
    expect(calls).toHaveLength(2);
    await answer(calls[1]!, list());
    last(FakeEventSource.all).emit('ready', { seq: 10 });
    tick(DEBOUNCE_MS);
    expect(calls).toHaveLength(2);
  });

  it('opens the stream before the first load', () => {
    const order: string[] = [];
    vi.stubGlobal('EventSource', class extends FakeEventSource {
      constructor(url: string) {
        super(url);
        order.push('stream');
      }
    });
    vi.stubGlobal('fetch', vi.fn((url: string, init: { signal: AbortSignal; headers: Record<string, string> }) => {
      order.push('load');
      return fakeFetch(url, init);
    }));
    renderHook(() => useBoardFeed(A));
    expect(order).toEqual(['stream', 'load']);
  });

  it('a burst of events makes one reload after the debounce', async () => {
    renderHook(() => useBoardFeed(A));
    await answer(calls[0]!, list());
    const source = FakeEventSource.all[0]!;
    for (let i = 0; i < 5; i++) {
      source.change('ticket');
      tick(100);
    }
    tick(DEBOUNCE_MS - 100 - 1);
    expect(calls).toHaveLength(1);
    tick(1);
    expect(calls).toHaveLength(2);
    tick(MAX_WAIT_MS * 2);
    expect(calls).toHaveLength(2);
  });

  it('a steady stream of events still reloads at least every max wait', async () => {
    renderHook(() => useBoardFeed(A));
    await answer(calls[0]!, list());
    const source = FakeEventSource.all[0]!;
    // an event every 500 ms for 10 s never leaves the debounce quiet
    for (let t = 0; t < 10_000; t += 500) {
      source.change('ticket');
      tick(500);
      await answer(last(calls), list());
    }
    expect(calls.length - 1).toBeGreaterThanOrEqual(Math.floor(10_000 / MAX_WAIT_MS));
    expect(calls.length - 1).toBeLessThanOrEqual(Math.ceil(10_000 / MAX_WAIT_MS));
  });

  it('a failing stream backs off from 3 s to 60 s and a ready resets the wait', async () => {
    renderHook(() => useBoardFeed(A));
    await answer(calls[0]!, list());
    const waits: number[] = [];
    let wait = RECONNECT_MS;
    for (let i = 0; i < 8; i++) {
      const before = FakeEventSource.all.length;
      act(() => last(FakeEventSource.all).onerror?.());
      tick(wait - 1);
      expect(FakeEventSource.all, `before ${wait}`).toHaveLength(before);
      tick(1);
      expect(FakeEventSource.all).toHaveLength(before + 1);
      waits.push(wait);
      wait = Math.min(wait * 2, RECONNECT_MAX_MS);
    }
    expect(waits).toEqual([3000, 6000, 12_000, 24_000, 48_000, 60_000, 60_000, 60_000]);
    last(FakeEventSource.all).emit('ready', { seq: 1 });
    const before = FakeEventSource.all.length;
    act(() => last(FakeEventSource.all).onerror?.());
    tick(RECONNECT_MS);
    expect(FakeEventSource.all).toHaveLength(before + 1);
  });

  it('after a drop it opens a new stream with the current tab key, not the old one', async () => {
    renderHook(() => useBoardFeed(A));
    await answer(calls[0]!, list());
    const first = FakeEventSource.all[0]!;
    expect(first.url).toBe(`/api/v1/events?k=${KEY}`);
    const adopted = 'ef'.repeat(32);
    window.sessionStorage.setItem('nullradix-tab-key', adopted);
    act(() => first.onerror?.());
    expect(first.readyState).toBe(FakeEventSource.CLOSED);
    expect(FakeEventSource.all).toHaveLength(1);
    tick(RECONNECT_MS);
    expect(FakeEventSource.all).toHaveLength(2);
    expect(last(FakeEventSource.all).url).toBe(`/api/v1/events?k=${adopted}`);
    // the safety net reloads while there is no stream
    expect(vi.getTimerCount()).toBeGreaterThan(0);
  });

  it('the safety net reloads while the stream is down', async () => {
    renderHook(() => useBoardFeed(A));
    await answer(calls[0]!, list());
    act(() => FakeEventSource.all[0]!.onerror?.());
    tick(RECONNECT_MS);
    // the new stream has not connected yet
    last(FakeEventSource.all).readyState = FakeEventSource.CONNECTING;
    tick(SAFETY_MS - RECONNECT_MS);
    expect(calls).toHaveLength(2);
  });

  it('a stale error of a closed stream opens nothing', async () => {
    renderHook(() => useBoardFeed(A));
    await answer(calls[0]!, list());
    const first = FakeEventSource.all[0]!;
    visibility('hidden');
    act(() => first.onerror?.());
    tick(RECONNECT_MS * 2);
    expect(FakeEventSource.all).toHaveLength(1);
  });

  it('a hanging request is aborted after REQUEST_MS and counts as an error', async () => {
    const { result } = renderHook(() => useBoardFeed(A));
    await answer(calls[0]!, list());
    FakeEventSource.all[0]!.emit('reset');
    tick(DEBOUNCE_MS);
    FakeEventSource.all[0]!.emit('reset');
    tick(DEBOUNCE_MS);
    tick(REQUEST_MS - 1 - DEBOUNCE_MS);
    expect(calls[1]!.signal.aborted).toBe(false);
    tick(1);
    await flush();
    expect(calls[1]!.signal.aborted).toBe(true);
    expect(result.current.failed).toBe(true);
    expect(titleOf(result.current.view)).toBe('Cart');
    // The waiting reload runs afterwards
    expect(calls).toHaveLength(3);
    await answer(calls[2]!, list());
    expect(result.current.failed).toBe(false);
  });

  it('a switch A, B, A does not show the old state of A', async () => {
    const { result, rerender } = renderHook(({ id }) => useBoardFeed(id), { initialProps: { id: A } });
    await answer(calls[0]!, list());
    rerender({ id: B });
    rerender({ id: A });
    expect(result.current.view).toBeNull();
    await answer(last(calls), list('new'));
    expect(titleOf(result.current.view)).toBe('new');
  });

  it('error on the first load: no state, failed', async () => {
    const { result } = renderHook(() => useBoardFeed(A));
    calls[0]!.fail();
    await flush();
    expect(result.current).toEqual({ view: null, failed: true });
  });
});
