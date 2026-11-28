// Read access to the daemon API, same origin only: the cookie plus the key of the tab in a header
// (an event stream cannot send headers, so the stream takes the key as `?k=`).
import { parseTicketList, type BoardView } from './types.js';

const KEY_HEADER = 'X-Nullradix-Key';
const KEY_STORAGE = 'nullradix-tab-key';
const KEY_PATTERN = /^[0-9a-f]{64}$/;
/** Largest answer taken; a bigger one counts as a failure */
export const MAX_BODY_CHARS = 4_000_000;

/** Key of this tab, or null without storage or with a key of the wrong shape */
export function tabKey(): string | null {
  try {
    const key = window.sessionStorage.getItem(KEY_STORAGE);
    return key !== null && KEY_PATTERN.test(key) ? key : null;
  } catch {
    return null;
  }
}

/** Headers of a request: the key of the tab when there is one */
export function apiHeaders(): Record<string, string> {
  const key = tabKey();
  return key ? { [KEY_HEADER]: key } : {};
}

export function ticketsUrl(boardId: string): string {
  return `/api/v1/tickets?boardId=${encodeURIComponent(boardId)}`;
}

export function eventsUrl(): string {
  const key = tabKey();
  return key ? `/api/v1/events?k=${encodeURIComponent(key)}` : '/api/v1/events';
}

/** Loads the tickets of a board; never throws, gives null on any failure */
export async function fetchBoardView(boardId: string, signal: AbortSignal): Promise<BoardView | null> {
  try {
    const res = await fetch(ticketsUrl(boardId), { headers: apiHeaders(), credentials: 'same-origin', signal });
    if (!res.ok) return null;
    const text = await res.text();
    if (text.length > MAX_BODY_CHARS) return null;
    return parseTicketList(JSON.parse(text), boardId);
  } catch {
    return null;
  }
}
