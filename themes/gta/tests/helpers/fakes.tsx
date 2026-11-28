// Test helpers of the GTA theme: full host, board "Nova Shop", full game and rendering with both.
// fakeHost() has no current board, so a GameProvider loads nothing without a fake fetch; with a board:
// fakeHost({ boards: { ...fakeHost().boards, current: { project: 'NOVA', board: NOVA_BOARD } } }) and stub fetch.
import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { vi } from 'vitest';
import { ThemeHostProvider, type NavItem, type ThemeHost, type UsageState } from '@nullradix/theme-sdk';
import { GameContext, type Game } from '../../src/data/GameContext.js';
import { deriveGame } from '../../src/data/derive.js';
import type { BoardView, Card, Column, ColumnId } from '../../src/data/types.js';
import { resolveSettings } from '../../src/settings.js';

export const NOVA_BOARD = '5f0c1d7e-0000-4000-8000-0000000000a1';
/** Open questions of Nova Shop; the real host sets no nav badge, the theme counts them from the tickets */
export const NOVA_QUESTIONS = 1;
export const OTHER_BOARD = '5f0c1d7e-0000-4000-8000-0000000000a2';

const COLUMN_TITLES: Record<ColumnId, string> = {
  backlog: 'Backlog',
  waiting: 'Waiting',
  in_planning: 'In planning',
  planned: 'Planned',
  in_progress: 'In progress',
  blocked: 'Blocked',
  done: 'Done',
  not_needed: 'Not needed',
};

const card = (id: string, title: string, column: ColumnId, over: Partial<Card> = {}): Card => ({
  id,
  title,
  column,
  blockedReason: null,
  stepsDone: 0,
  stepsTotal: 0,
  priority: 'normal',
  assignee: null,
  ...over,
});

const NOVA_CARDS: Card[] = [
  card('NOVA-0001', 'Produktliste', 'done', { stepsDone: 4, stepsTotal: 4 }),
  card('NOVA-0002', 'Warenkorb', 'done', { stepsDone: 3, stepsTotal: 3 }),
  card('NOVA-0003', 'Kasse', 'in_progress', { stepsDone: 2, stepsTotal: 5, assignee: 'junior-NOVA-0003', priority: 'high' }),
  card('NOVA-0004', 'Zahlungsanbieter', 'blocked', { stepsDone: 1, stepsTotal: 4, blockedReason: 'Zugang zur Sandbox fehlt' }),
  card('NOVA-0005', 'Gutscheine', 'planned', { stepsTotal: 3 }),
  card('NOVA-0006', 'Wunschliste', 'backlog'),
  card('NOVA-0007', 'Versandkosten', 'waiting'),
  card('NOVA-0008', 'Alter Checkout', 'not_needed'),
];

/** Answer of GET /api/v1/tickets for "Nova Shop"; `changes` as for fakeView */
export function fakeTicketList(changes: Record<string, Partial<Card>> = {}, questions = NOVA_QUESTIONS): { items: Record<string, unknown>[] } {
  const items = NOVA_CARDS.map((c) => ({ ...c, ...changes[c.id] })).map((c, i) => ({
    key: c.id,
    title: c.title,
    column: c.column.replaceAll('_', '-'),
    status: c.column === 'waiting' ? 'backlog' : c.column.replaceAll('_', '-'),
    blockedReason: c.blockedReason,
    stepsDone: c.stepsDone,
    stepsTotal: c.stepsTotal,
    priority: c.priority,
    assignee: c.assignee,
    description: 'not needed by the theme',
    // the open questions sit on the first tickets
    openQuestions: i < questions ? [{ key: `NOVA-Q${String(i + 1).padStart(4, '0')}`, title: 'Question' }] : [],
  }));
  return { items };
}

/** Board "Nova Shop"; `changes` edits tickets by id (such as `{ 'NOVA-0003': { column: 'done' } }`), the columns follow */
export function fakeView(changes: Record<string, Partial<Card>> = {}, questions = NOVA_QUESTIONS): BoardView {
  const cards = NOVA_CARDS.map((c) => ({ ...c, ...changes[c.id] }));
  const columns: Column[] = (Object.keys(COLUMN_TITLES) as ColumnId[]).map((id) => ({
    id,
    title: COLUMN_TITLES[id],
    tickets: cards.filter((c) => c.column === id),
  }));
  return { boardId: NOVA_BOARD, columns, openQuestions: questions };
}

export function fakeNav(active: NavItem['id'] = 'board', badges: Partial<Record<NavItem['id'], number>> = {}): NavItem[] {
  const items: [NavItem['id'], string][] = [
    ['board', 'Board'],
    ['inbox', 'Inbox'],
    ['dashboard', 'Dashboard'],
    ['questions', 'Questions'],
    ['sessions', 'Sessions'],
    ['settings', 'Settings'],
  ];
  return items.map(([id, label]) => ({ id, label, href: `/${id}`, active: id === active, badge: badges[id] }));
}

export const fakeUsage = (fiveHour = 42, sevenDay = 18): UsageState => ({
  enabled: true,
  available: true,
  reason: null,
  fiveHour: { percent: fiveHour, resetsAt: null },
  sevenDay: { percent: sevenDay, resetsAt: null },
});

/** Host of the 2.0 kind plus a search part; the real host has none */
export function fakeHostWithSearch(overrides: Partial<ThemeHost> = {}): ThemeHost {
  const host = fakeHost(overrides);
  return { ...host, parts: { ...host.parts, search: <button type="button">search-part</button> } };
}

/** Vollständiger Host wie im Kern, Bausteine als erkennbare Platzhalter */
export function fakeHost(overrides: Partial<ThemeHost> = {}): ThemeHost {
  return {
    nav: fakeNav(),
    boards: {
      current: null,
      projects: [{ id: 'NOVA', name: 'Nova' }],
      boards: [
        { id: NOVA_BOARD, project: 'NOVA', name: 'Nova Shop' },
        { id: OTHER_BOARD, project: 'NOVA', name: 'Nova App' },
      ],
      loading: false,
      choose: vi.fn(),
    },
    usage: fakeUsage(),
    settings: { values: null, loading: true, update: vi.fn(async () => {}) },
    themeSettings: { values: {}, loading: false, set: vi.fn(async () => {}) },
    colorScheme: { scheme: 'dark', themeId: 'gta', mode: 'gta' },
    navigate: vi.fn(),
    openSearch: vi.fn(),
    parts: {
      search: null,
      boardSwitcher: <span>teil-board</span>,
      usage: <span>teil-verbrauch</span>,
      navItems: {},
      outlet: <span>teil-seite</span>,
      connection: <span>teil-banner</span>,
      status: <span>teil-status</span>,
    },
    ...overrides,
  };
}

/** Vollständiges Spiel mit den Werten von „Nova Shop“; Aktionen sind vi.fn() */
export function fakeGame(overrides: Partial<Game> = {}): Game {
  const nav = fakeNav();
  const state = deriveGame(fakeView(), fakeUsage(), nav);
  return {
    ...state,
    pid: 'NOVA',
    settings: { ...resolveSettings({}), loading: false },
    style: 'v',
    boardName: 'Nova Shop',
    nav,
    active: nav.find((item) => item.active),
    now: new Date(2026, 10, 11, 9, 41),
    wanted: state.blocked,
    moneyShown: state.money,
    banner: null,
    dismissBanner: vi.fn(),
    phone: null,
    declined: false,
    dismissPhone: vi.fn(),
    answerPhone: vi.fn(),
    zone: null,
    station: null,
    cheat: null,
    statsOpen: false,
    setStatsOpen: vi.fn(),
    ...overrides,
  };
}

/** Rendert in Host und Spiel */
export function renderWithGame(ui: ReactElement, game: Game = fakeGame(), host: ThemeHost = fakeHost()) {
  return render(
    <ThemeHostProvider value={host}>
      <GameContext.Provider value={game}>{ui}</GameContext.Provider>
    </ThemeHostProvider>,
  );
}
