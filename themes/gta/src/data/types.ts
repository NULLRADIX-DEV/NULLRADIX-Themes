// Board state as the theme needs it: only the fields that game values and events come from.
// parseTicketList takes the answer of GET /api/v1/tickets?boardId= tolerantly and drops the rest.

export type ColumnId = 'backlog' | 'waiting' | 'in_planning' | 'planned' | 'in_progress' | 'blocked' | 'done' | 'not_needed';

export interface Card {
  id: string;
  title: string;
  column: ColumnId;
  blockedReason: string | null;
  stepsDone: number;
  stepsTotal: number;
  priority: string;
  assignee: string | null;
}

export interface Column {
  id: ColumnId;
  title: string;
  tickets: Card[];
}

export interface BoardView {
  boardId: string;
  columns: Column[];
}

/** Most tickets one board view takes; more are dropped */
export const MAX_TICKETS = 2000;
const MAX_TITLE = 200;
const MAX_REASON = 500;
const MAX_NAME = 100;
const MAX_STEPS = 1000;

/** Board columns in display order with the column names of the web UI */
export const COLUMNS: readonly { id: ColumnId; api: string; title: string }[] = [
  { id: 'backlog', api: 'backlog', title: 'Backlog' },
  { id: 'waiting', api: 'waiting', title: 'Waiting' },
  { id: 'in_planning', api: 'in-planning', title: 'In planning' },
  { id: 'planned', api: 'planned', title: 'Planned' },
  { id: 'in_progress', api: 'in-progress', title: 'In progress' },
  { id: 'blocked', api: 'blocked', title: 'Blocked' },
  { id: 'done', api: 'done', title: 'Done' },
  { id: 'not_needed', api: 'not-needed', title: 'Not needed' },
];

const PRIORITIES: readonly string[] = ['low', 'normal', 'high', 'urgent'];

const columnOf = (value: unknown): ColumnId | null => COLUMNS.find((column) => column.api === value)?.id ?? null;
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const count = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.min(Math.floor(value), MAX_STEPS) : 0);
const textOrNull = (value: unknown, max: number) => (typeof value === 'string' && value !== '' ? value.slice(0, max) : null);

// A ticket without key or title is broken; the column falls back to the status when the derived column is missing
function parseCard(json: unknown): Card | null {
  if (!isRecord(json) || typeof json.key !== 'string' || json.key === '' || typeof json.title !== 'string') return null;
  const column = columnOf(json.column) ?? columnOf(json.status);
  if (column === null) return null;
  return {
    id: json.key.slice(0, MAX_NAME),
    title: json.title.slice(0, MAX_TITLE),
    column,
    blockedReason: textOrNull(json.blockedReason, MAX_REASON),
    stepsDone: count(json.stepsDone),
    stepsTotal: count(json.stepsTotal),
    priority: typeof json.priority === 'string' && PRIORITIES.includes(json.priority) ? json.priority : 'normal',
    assignee: textOrNull(json.assignee, MAX_NAME),
  };
}

/** Takes the ticket list of one board tolerantly; broken tickets drop out, nonsense gives null */
export function parseTicketList(json: unknown, boardId: string): BoardView | null {
  if (!isRecord(json) || !Array.isArray(json.items)) return null;
  const cards = json.items.slice(0, MAX_TICKETS).map(parseCard).filter((card): card is Card => card !== null);
  return {
    boardId,
    columns: COLUMNS.map(({ id, title }) => ({ id, title, tickets: cards.filter((card) => card.column === id) })),
  };
}
