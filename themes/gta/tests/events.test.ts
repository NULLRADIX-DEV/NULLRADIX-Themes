// Events from two board states and from the 5-hour quota
import { describe, expect, it } from 'vitest';
import { TICKET_REWARD } from '../src/data/derive.js';
import { boardEvents, quotaEvent } from '../src/data/events.js';
import type { BoardView, Card, ColumnId } from '../src/data/types.js';

const card = (id: string, column: ColumnId, blockedReason: string | null = null): Card => ({
  id,
  title: `Title ${id}`,
  column,
  blockedReason,
  stepsDone: 0,
  stepsTotal: 0,
  priority: 'normal',
  assignee: null,
});

// Board from cards; the columns follow from the cards
function board(boardId: string, cards: Card[]): BoardView {
  const ids = [...new Set(cards.map((c) => c.column))];
  return { boardId, openQuestions: 0, columns: ids.map((id) => ({ id, title: id, tickets: cards.filter((c) => c.column === id) })) };
}

const BEFORE = board('b1', [card('N-1', 'in_progress'), card('N-2', 'in_progress'), card('N-3', 'planned'), card('N-4', 'blocked', 'old')]);

describe('boardEvents', () => {
  it('without a previous state or on another board: nothing', () => {
    const next = board('b1', [card('N-1', 'done')]);
    expect(boardEvents(null, next)).toEqual([]);
    expect(boardEvents(board('b2', [card('N-1', 'in_progress')]), next)).toEqual([]);
  });

  it('done → passed, blocked → busted with reason', () => {
    const next = board('b1', [card('N-1', 'done'), card('N-2', 'blocked', 'Access missing'), card('N-3', 'blocked'), card('N-4', 'blocked', 'old')]);
    expect(boardEvents(BEFORE, next)).toEqual([
      { kind: 'passed', ticketId: 'N-1', title: 'Title N-1', reward: TICKET_REWARD },
      { kind: 'busted', ticketId: 'N-2', title: 'Title N-2', reason: 'Access missing' },
      { kind: 'busted', ticketId: 'N-3', title: 'Title N-3', reason: null },
    ]);
  });

  it('new tickets, unchanged ones and other moves trigger nothing', () => {
    const next = board('b1', [card('N-1', 'in_progress'), card('N-2', 'planned'), card('N-3', 'planned'), card('N-4', 'in_progress'), card('N-9', 'done'), card('N-8', 'blocked')]);
    expect(boardEvents(BEFORE, next)).toEqual([]);
  });

  it('done stays done: no second passed', () => {
    const done = board('b1', [card('N-1', 'done')]);
    expect(boardEvents(done, done)).toEqual([]);
  });
});

describe('quotaEvent', () => {
  it('wasted when the quota reaches 100 %', () => {
    expect(quotaEvent(99, 100)).toEqual({ kind: 'wasted' });
    expect(quotaEvent(0, 120)).toEqual({ kind: 'wasted' });
  });

  it('null otherwise', () => {
    expect(quotaEvent(null, 100)).toBeNull();
    expect(quotaEvent(100, 100)).toBeNull();
    expect(quotaEvent(101, 100)).toBeNull();
    expect(quotaEvent(50, 99)).toBeNull();
    expect(quotaEvent(50, null)).toBeNull();
  });
});
