// @vitest-environment jsdom
// GameProvider: values from feed and host, banners, phone call, cheats, keys per style, overlays
import { act, cleanup, render, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeHostProvider, type ThemeHost } from '@nullradix/theme-sdk';
import { CHEAT_MONEY, DECLINED_MS, GameProvider, MAX_WANTED, useGame, type Game } from '../src/data/GameContext.js';
import { STEP_REWARD, TICKET_REWARD } from '../src/data/derive.js';
import { BANNER_MS } from '../src/shared/banners.js';
import { HOLD_MS, SETTLE_MS } from '../src/shared/transient.js';
import { DEBOUNCE_MS } from '../src/data/feed.js';
import { fakeHost, fakeNav, fakeTicketList, fakeUsage, NOVA_BOARD, OTHER_BOARD } from './helpers/fakes.js';

class FakeEventSource {
  static all: FakeEventSource[] = [];
  readyState = 1;
  private listeners = new Map<string, (event: { data: string }) => void>();
  constructor(readonly url: string) {
    FakeEventSource.all.push(this);
  }
  addEventListener(type: string, listener: (event: { data: string }) => void) {
    this.listeners.set(type, listener);
  }
  emit(type: string, data: unknown) {
    this.listeners.get(type)?.({ data: JSON.stringify(data) });
  }
  close() {
    this.readyState = 2;
  }
}

let serverTickets: ReturnType<typeof fakeTicketList>;
let game: Game;

function Probe() {
  game = useGame();
  return null;
}

const flush = () =>
  act(async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
  });

// Host with "Nova Shop" as the current board; values = settings of the theme
function host(over: Partial<ThemeHost> = {}, values: Record<string, string | boolean> = {}): ThemeHost {
  const base = fakeHost();
  return fakeHost({
    boards: { ...base.boards, current: { project: 'NOVA', board: NOVA_BOARD } },
    themeSettings: { ...base.themeSettings, values },
    ...over,
  });
}

const tree = (value: ThemeHost) => (
  <ThemeHostProvider value={value}>
    <GameProvider pid="NOVA">
      <Probe />
    </GameProvider>
  </ThemeHostProvider>
);

// Mounts with the given number of open questions on the board
async function mount(value: ThemeHost = host(), questions?: number) {
  if (questions !== undefined) serverTickets = fakeTicketList({}, questions);
  const view = render(tree(value));
  await flush();
  return { ...view, update: async (next: ThemeHost) => {
    view.rerender(tree(next));
    await flush();
  } };
}

// The board changes on the server and reports through the event stream
async function serverChanges(changes: Parameters<typeof fakeTicketList>[0], questions?: number) {
  serverTickets = fakeTicketList(changes, questions);
  act(() => FakeEventSource.all[FakeEventSource.all.length - 1]!.emit('change', { seq: 9, entity: 'ticket', entityId: 'x', op: 'update', at: 0 }));
  act(() => void vi.advanceTimersByTime(DEBOUNCE_MS));
  await flush();
}

function press(keys: string) {
  for (const key of keys) act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
}

const tick = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  serverTickets = fakeTicketList();
  FakeEventSource.all = [];
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(serverTickets), { status: 200 })));
  vi.stubGlobal('EventSource', FakeEventSource);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('GameProvider: values', () => {
  it('reads board state, usage, navigation and settings', async () => {
    await mount(host({ usage: fakeUsage(25, 50) }, { style: 'sa', cheats: false }));
    expect(fetch).toHaveBeenCalledWith(`/api/v1/tickets?boardId=${NOVA_BOARD}`, expect.anything());
    expect(game).toMatchObject({
      pid: 'NOVA',
      loaded: true,
      total: 7,
      done: 2,
      blocked: 1,
      money: 2 * TICKET_REWARD + 3 * STEP_REWARD,
      moneyShown: 2 * TICKET_REWARD + 3 * STEP_REWARD,
      wanted: 1,
      quota5h: 0.75,
      quota7d: 0.5,
      tasks: 0,
      questions: 1,
      style: 'sa',
      boardName: 'Nova Shop',
      banner: null,
      phone: null,
      declined: false,
      zone: null,
      station: null,
      cheat: null,
      statsOpen: false,
    });
    expect(game.settings).toMatchObject({ style: 'sa', cheats: false, banners: true, loading: false });
    expect(game.active?.id).toBe('board');
    expect(game.nav.map((n) => n.id)).toContain('questions');
    expect(game.now).toBeInstanceOf(Date);
  });

  it('without a board: nothing loaded, no board name', async () => {
    await mount(fakeHost());
    expect(fetch).not.toHaveBeenCalled();
    expect(game).toMatchObject({ loaded: false, boardName: null, money: 0 });
  });

  it('the value stays stable while nothing changes', async () => {
    const value = host();
    const { update } = await mount(value);
    const before = game;
    await update(value);
    expect(game).toBe(before);
  });

  it('opens and closes the statistics', async () => {
    await mount();
    act(() => game.setStatsOpen(true));
    expect(game.statsOpen).toBe(true);
  });
});

describe('GameProvider: banners', () => {
  it('ticket blocked or done → banners one after another in board order', async () => {
    await mount();
    await serverChanges({ 'NOVA-0003': { column: 'done' }, 'NOVA-0005': { column: 'blocked', blockedReason: 'Waiting for approval' } });
    expect(game.banner).toEqual({ kind: 'busted', ticketId: 'NOVA-0005', title: 'Coupons', reason: 'Waiting for approval' });
    act(() => game.dismissBanner());
    expect(game.banner).toEqual({ kind: 'passed', ticketId: 'NOVA-0003', title: 'Checkout', reward: TICKET_REWARD });
    tick(BANNER_MS);
    expect(game.banner).toBeNull();
  });

  it('5-hour quota reaches 100 % → wasted', async () => {
    const { update } = await mount(host({ usage: fakeUsage(90) }));
    await update(host({ usage: fakeUsage(100) }));
    expect(game.banner).toEqual({ kind: 'wasted' });
  });

  it('banners switch off: no banners, no call', async () => {
    await mount(host({}, { banners: false }));
    await serverChanges({ 'NOVA-0003': { column: 'done' } });
    await serverChanges({}, 3);
    expect(game.banner).toBeNull();
    expect(game.phone).toBeNull();
  });
});

describe('GameProvider: phone call', () => {
  it('new questions ring for 15 s', async () => {
    await mount();
    tick(SETTLE_MS);
    await serverChanges({}, 3);
    expect(game.phone).toEqual({ count: 2 });
    tick(15_000);
    expect(game.phone).toBeNull();
  });

  it('like the real host: first 0, then the existing questions, no call; then only a new one rings', async () => {
    await mount(host(), 0);
    await serverChanges({}, 3);
    expect(game.phone).toBeNull();
    tick(SETTLE_MS);
    expect(game.phone).toBeNull();
    await serverChanges({}, 4);
    expect(game.phone).toEqual({ count: 1 });
  });

  it('reloading the questions (counter briefly gone) does not ring', async () => {
    await mount(host(), 3);
    tick(SETTLE_MS);
    await serverChanges({}, 0);
    await serverChanges({}, 3);
    expect(game.phone).toBeNull();
    await serverChanges({}, 0);
    await serverChanges({}, 4);
    expect(game.phone).toEqual({ count: 1 });
  });

  it('after the hold time the first question rings again', async () => {
    await mount(host(), 3);
    tick(SETTLE_MS);
    await serverChanges({}, 0);
    tick(HOLD_MS);
    await serverChanges({}, 1);
    expect(game.phone).toEqual({ count: 1 });
  });

  it('answering goes to the questions, declining only closes', async () => {
    const value = host();
    await mount(value);
    tick(SETTLE_MS);
    await serverChanges({}, 2);
    act(() => game.answerPhone());
    expect(value.navigate).toHaveBeenCalledWith('/questions');
    expect(game.phone).toBeNull();
    await serverChanges({}, 3);
    act(() => game.dismissPhone());
    expect(game.phone).toBeNull();
    expect(value.navigate).toHaveBeenCalledTimes(1);
  });

  it('declined briefly reports a declined call, but not after answering', async () => {
    const value = host();
    await mount(value);
    tick(SETTLE_MS);
    expect(game.declined).toBe(false);
    await serverChanges({}, 2);
    act(() => game.answerPhone());
    expect(game.declined).toBe(false);
    await serverChanges({}, 3);
    act(() => game.dismissPhone());
    expect(game.declined).toBe(true);
    tick(DECLINED_MS);
    expect(game.declined).toBe(false);
  });
});

describe('GameProvider: Cheats', () => {
  it('HESOYAM gives money, AEZAKMI clears and FUGITIVE sets the stars until blocked changes', async () => {
    await mount();
    const money = game.money;
    press('HESOYAM');
    expect(game.moneyShown).toBe(money + CHEAT_MONEY);
    expect(game.cheat).toBe('money');
    press('TURTLE');
    expect(game.moneyShown).toBe(money + 2 * CHEAT_MONEY);
    press('AEZAKMI');
    expect(game.wanted).toBe(0);
    expect(game.cheat).toBe('clear');
    press('FUGITIVE');
    expect(game.wanted).toBe(MAX_WANTED);
    tick(3000);
    expect(game.cheat).toBeNull();
    await serverChanges({ 'NOVA-0005': { column: 'blocked' } });
    expect(game.wanted).toBe(2);
    expect(game.moneyShown).toBe(game.money + 2 * CHEAT_MONEY);
  });

  it('cheats switch off: nothing happens', async () => {
    await mount(host({}, { cheats: false }));
    press('HESOYAM');
    press('BRINGITON');
    expect(game.moneyShown).toBe(game.money);
    expect(game.wanted).toBe(1);
    expect(game.cheat).toBeNull();
  });
});

describe('GameProvider: keys', () => {
  it('style v: Q and E switch the page, wrapping at the edges', async () => {
    const value = host({ nav: fakeNav('board') });
    const { update } = await mount(value);
    tick(SETTLE_MS);
    press('q');
    expect(value.navigate).toHaveBeenLastCalledWith('/settings');
    press('e');
    expect(value.navigate).toHaveBeenLastCalledWith('/inbox');
    await update(host({ navigate: value.navigate, nav: fakeNav('settings') }));
    press('e');
    expect(value.navigate).toHaveBeenLastCalledWith('/board');
    // Y/N do not apply in style v, even while the phone rings
    await serverChanges({}, 4);
    expect(game.phone).not.toBeNull();
    press('y');
    expect(value.navigate).toHaveBeenCalledTimes(3);
  });

  it('style sa: no Q/E; Y/N only while the phone rings', async () => {
    const value = host({}, { style: 'sa' });
    const { update } = await mount(value);
    tick(SETTLE_MS);
    press('qeyn');
    expect(value.navigate).not.toHaveBeenCalled();
    await serverChanges({}, 2);
    press('n');
    expect(game.phone).toBeNull();
    expect(value.navigate).not.toHaveBeenCalled();
    await serverChanges({}, 3);
    press('y');
    expect(value.navigate).toHaveBeenCalledWith('/questions');
    expect(game.phone).toBeNull();
  });
});

describe('GameProvider: overlays', () => {
  it('zone after a page change (2.5 s), station after a board switch (3 s)', async () => {
    const value = host();
    const { update } = await mount(value);
    expect(game.zone).toBeNull();
    await update(host({ nav: fakeNav('questions') }));
    expect(game.zone).toBe('Questions');
    tick(2500);
    expect(game.zone).toBeNull();
    await update(host({ nav: fakeNav('questions'), boards: { ...value.boards, current: { project: 'NOVA', board: OTHER_BOARD } } }));
    expect(game.station).toBe('Nova App');
    tick(2999);
    expect(game.station).toBe('Nova App');
    tick(1);
    expect(game.station).toBeNull();
  });
});

describe('useGame', () => {
  it('gives a clear error outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useGame())).toThrow(/useGame needs the GTA theme GameProvider/);
    vi.restoreAllMocks();
  });
});
