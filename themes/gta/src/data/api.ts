// Read access to the daemon API, same origin only; streams take the tab key as `?k=`.
import { parseTicketList, type BoardView } from './types.js';

const KEY_HEADER = 'X-Nullradix-Key';
const KEY_STORAGE = 'nullradix-tab-key';
const KEY_PATTERN = /^[0-9a-f]{64}$/;
/** Largest answer taken in bytes (16 MiB); a bigger one counts as a failure */
export const MAX_BODY_BYTES = 16 * 1024 * 1024;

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

// Reads the body with a running byte count; null as soon as it passes the cap
async function readCapped(res: Response): Promise<string | null> {
  const declared = Number(res.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    void res.body?.cancel().catch(() => undefined);
    return null;
  }
  if (!res.body) {
    const text = await res.text();
    return new TextEncoder().encode(text).length > MAX_BODY_BYTES ? null : text;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_BODY_BYTES) {
      void reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.length;
  }
  return new TextDecoder().decode(bytes);
}

/** Loads the tickets of a board; never throws, gives null on any failure */
export async function fetchBoardView(boardId: string, signal: AbortSignal): Promise<BoardView | null> {
  try {
    const res = await fetch(ticketsUrl(boardId), { headers: apiHeaders(), credentials: 'same-origin', signal });
    if (!res.ok) return null;
    const text = await readCapped(res);
    return text === null ? null : parseTicketList(JSON.parse(text), boardId);
  } catch {
    return null;
  }
}
