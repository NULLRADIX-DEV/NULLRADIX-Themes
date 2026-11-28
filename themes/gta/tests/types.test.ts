// Ticket list of the daemon: take it tolerantly, drop nonsense, keep it bounded
import { describe, expect, it } from 'vitest';
import { MAX_TICKETS, parseTicketList } from '../src/data/types.js';

const ticket = (over: Record<string, unknown> = {}) => ({
  key: 'NOVA-0001',
  title: 'Cart',
  status: 'in-progress',
  column: 'in-progress',
  blockedReason: null,
  stepsDone: 1,
  stepsTotal: 3,
  priority: 'high',
  assignee: 'junior-NOVA-0001',
  description: 'not needed by the theme',
  ...over,
});

const BOARD = 'b1';

describe('parseTicketList', () => {
  it('takes the fields the theme needs and groups the tickets in all eight columns', () => {
    const view = parseTicketList({ items: [ticket()] }, BOARD);
    expect(view?.boardId).toBe(BOARD);
    expect(view?.columns.map((c) => c.id)).toEqual(['backlog', 'waiting', 'in_planning', 'planned', 'in_progress', 'blocked', 'done', 'not_needed']);
    expect(view?.columns.map((c) => c.title)).toEqual(['Backlog', 'Waiting', 'In planning', 'Planned', 'In progress', 'Blocked', 'Done', 'Not needed']);
    expect(view?.columns.find((c) => c.id === 'in_progress')?.tickets).toEqual([
      {
        id: 'NOVA-0001',
        title: 'Cart',
        column: 'in_progress',
        blockedReason: null,
        stepsDone: 1,
        stepsTotal: 3,
        priority: 'high',
        assignee: 'junior-NOVA-0001',
      },
    ]);
    expect(view?.columns.filter((c) => c.tickets.length > 0)).toHaveLength(1);
  });

  it('maps every column and status name of the daemon', () => {
    const names = ['backlog', 'waiting', 'in-planning', 'planned', 'in-progress', 'blocked', 'done', 'not-needed'];
    const view = parseTicketList({ items: names.map((column, i) => ticket({ key: `N-${i}`, column })) }, BOARD);
    expect(view?.columns.map((c) => c.tickets.map((t) => t.id))).toEqual(names.map((_, i) => [`N-${i}`]));
  });

  it('falls back to the status when the column is missing or unknown, and reads the blocked reason', () => {
    const view = parseTicketList(
      { items: [ticket({ key: 'N-1', column: undefined, status: 'blocked', blockedReason: 'Sandbox access missing' }), ticket({ key: 'N-2', column: 'archive', status: 'done' })] },
      BOARD,
    );
    expect(view?.columns.find((c) => c.id === 'blocked')?.tickets[0]).toMatchObject({ id: 'N-1', blockedReason: 'Sandbox access missing' });
    expect(view?.columns.find((c) => c.id === 'done')?.tickets.map((t) => t.id)).toEqual(['N-2']);
  });

  it('drops broken tickets and tickets without any known column', () => {
    const view = parseTicketList(
      { items: [ticket({ key: 42 }), null, 'x', ticket({ title: undefined }), ticket({ key: '' }), ticket({ column: 'archive', status: 'archive' }), ticket({ key: 'NOVA-0002' })] },
      BOARD,
    );
    expect(view?.columns.flatMap((c) => c.tickets.map((t) => t.id))).toEqual(['NOVA-0002']);
  });

  it('fills missing or wrong side fields with sane values', () => {
    const view = parseTicketList({ items: [ticket({ stepsDone: 'two', stepsTotal: -1, priority: 3, assignee: 5, blockedReason: 7 })] }, BOARD);
    expect(view?.columns.find((c) => c.id === 'in_progress')?.tickets[0]).toMatchObject({ stepsDone: 0, stepsTotal: 0, priority: 'normal', assignee: null, blockedReason: null });
    const odd = parseTicketList({ items: [ticket({ priority: 'asap', stepsDone: 2.9 })] }, BOARD);
    expect(odd?.columns.find((c) => c.id === 'in_progress')?.tickets[0]).toMatchObject({ priority: 'normal', stepsDone: 2 });
  });

  it('cuts long texts and caps the number of tickets', () => {
    const long = parseTicketList({ items: [ticket({ title: 'x'.repeat(5000), blockedReason: 'y'.repeat(5000), assignee: 'z'.repeat(5000), stepsTotal: 10 ** 9 })] }, BOARD);
    const card = long?.columns.find((c) => c.id === 'in_progress')?.tickets[0];
    expect([card?.title.length, card?.blockedReason?.length, card?.assignee?.length, card?.stepsTotal]).toEqual([200, 500, 100, 1000]);
    const items = Array.from({ length: MAX_TICKETS + 5 }, (_, i) => ticket({ key: `N-${i}` }));
    const many = parseTicketList({ items }, BOARD);
    expect(many?.columns.reduce((sum, c) => sum + c.tickets.length, 0)).toBe(MAX_TICKETS);
  });

  it('counts the distinct open questions of the tickets, bounded', () => {
    const q = (key: unknown) => ({ key, title: 'x' });
    const view = parseTicketList(
      { items: [ticket({ key: 'A-1', openQuestions: [q('A-Q1'), q('A-Q2'), null, q(5)] }), ticket({ key: 'A-2', openQuestions: [q('A-Q1')] }), ticket({ key: 'A-3', openQuestions: 'x' }), ticket({ key: 'A-4' })] },
      BOARD,
    );
    expect(view?.openQuestions).toBe(2);
    const many = parseTicketList({ items: [ticket({ openQuestions: Array.from({ length: 80 }, (_, i) => q(`Q-${i}`)) })] }, BOARD);
    expect(many?.openQuestions).toBe(50);
  });

  it('gives null for nonsense', () => {
    for (const json of [null, undefined, 'x', 3, [], {}, { items: {} }, { items: 'x' }, { columns: [] }]) {
      expect(parseTicketList(json, BOARD), JSON.stringify(json)).toBeNull();
    }
  });
});
