// @vitest-environment jsdom
// Addresses and headers of the daemon API: same origin only, the key of the tab from sessionStorage
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiHeaders, eventsUrl, fetchBoardView, MAX_BODY_CHARS, tabKey, ticketsUrl } from '../src/data/api.js';

const KEY = 'ab'.repeat(32);

beforeEach(() => window.sessionStorage.clear());
afterEach(() => {
  window.sessionStorage.clear();
  vi.unstubAllGlobals();
});

describe('key of the tab', () => {
  it('without a key: no header, the event stream gets no query', () => {
    expect(tabKey()).toBeNull();
    expect(apiHeaders()).toEqual({});
    expect(ticketsUrl('b 1')).toBe('/api/v1/tickets?boardId=b%201');
    expect(eventsUrl()).toBe('/api/v1/events');
  });

  it('with a key: header for fetches, query ?k= for the event stream', () => {
    window.sessionStorage.setItem('nullradix-tab-key', KEY);
    expect(tabKey()).toBe(KEY);
    expect(apiHeaders()).toEqual({ 'X-Nullradix-Key': KEY });
    expect(eventsUrl()).toBe(`/api/v1/events?k=${KEY}`);
  });

  it('ignores a key of the wrong shape', () => {
    window.sessionStorage.setItem('nullradix-tab-key', 'a b&c');
    expect(tabKey()).toBeNull();
    expect(eventsUrl()).toBe('/api/v1/events');
  });

  it('survives storage that throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(tabKey()).toBeNull();
  });
});

describe('fetchBoardView', () => {
  const list = { items: [{ key: 'N-1', title: 'Cart', status: 'done', column: 'done' }] };

  it('loads the tickets of the board with key and signal', async () => {
    window.sessionStorage.setItem('nullradix-tab-key', KEY);
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(list), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const signal = new AbortController().signal;
    const view = await fetchBoardView('b1', signal);
    expect(view?.boardId).toBe('b1');
    expect(view?.columns.find((c) => c.id === 'done')?.tickets.map((t) => t.id)).toEqual(['N-1']);
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/tickets?boardId=b1', { headers: { 'X-Nullradix-Key': KEY }, credentials: 'same-origin', signal });
  });

  it('gives null instead of throwing: network error, error status, no JSON, nonsense, too big', async () => {
    const answers = [
      () => Promise.reject(new TypeError('offline')),
      async () => new Response('{}', { status: 500 }),
      async () => new Response('not json', { status: 200 }),
      async () => new Response(JSON.stringify({ nonsense: true }), { status: 200 }),
      async () => new Response(' '.repeat(MAX_BODY_CHARS + 1), { status: 200 }),
    ];
    for (const answer of answers) {
      vi.stubGlobal('fetch', vi.fn(answer));
      expect(await fetchBoardView('b1', new AbortController().signal)).toBeNull();
    }
  });
});
