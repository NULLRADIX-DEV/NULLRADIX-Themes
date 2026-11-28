// Keeps the board state fresh: load at once, then reload on changes from the event stream of the daemon. A safety net
// reloads every 30 s while the stream is not open. Both run in the visible tab only; a tab that becomes visible again
// reloads once. Errors stay silent; the last good state stays.
import { useEffect, useState } from 'react';
import { eventsUrl, fetchBoardView } from './api.js';
import type { BoardView } from './types.js';

export interface BoardFeed {
  view: BoardView | null;
  failed: boolean;
}

export const SAFETY_MS = 30_000;
/** A request waits no longer than this; then it counts as failed and blocks no further reload */
export const REQUEST_MS = 20_000;
/** Longest `change` event taken */
const MAX_EVENT_CHARS = 1000;
const OPEN = 1; // EventSource.OPEN

const EMPTY: BoardFeed = { view: null, failed: false };

// A change concerns the board when a ticket changed (the event names the ticket, not its board) or the board itself did
function concerns(data: unknown, boardId: string): boolean {
  if (typeof data !== 'string' || data.length > MAX_EVENT_CHARS) return false;
  let change: { entity?: unknown; entityId?: unknown };
  try {
    change = JSON.parse(data);
  } catch {
    return false;
  }
  if (typeof change !== 'object' || change === null) return false;
  return change.entity === 'ticket' || (change.entity === 'board' && change.entityId === boardId);
}

// Stream of the daemon or null without EventSource. After a gap a change may have been missed, so it reloads on reconnect.
function openStream(boardId: string, onChange: () => void): EventSource | null {
  if (typeof EventSource === 'undefined') return null;
  const source = new EventSource(eventsUrl());
  let wasDown = false;
  source.onerror = () => {
    wasDown = true;
  };
  source.onopen = () => {
    if (!wasDown) return;
    wasDown = false;
    onChange();
  };
  source.addEventListener('reset', onChange);
  source.addEventListener('change', (event) => {
    if (concerns((event as MessageEvent).data, boardId)) onChange();
  });
  return source;
}

export function useBoardFeed(boardId: string | null): BoardFeed {
  // State with the board it belongs to: after a switch it stops counting at once
  const [state, setState] = useState<{ key: string | null; feed: BoardFeed }>({ key: null, feed: EMPTY });

  useEffect(() => {
    if (boardId === null) return;
    // Drop the old state: a switch A, B, A would otherwise show the old state of A for a moment
    setState({ key: boardId, feed: EMPTY });
    let alive = true;
    let running: AbortController | null = null;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let again = false;

    const load = () => {
      if (running) {
        again = true;
        return;
      }
      const controller = new AbortController();
      running = controller;
      timeout = setTimeout(() => controller.abort(), REQUEST_MS);
      void fetchBoardView(boardId, controller.signal).then((view) => {
        clearTimeout(timeout);
        if (!alive) return;
        running = null;
        setState((prev) => {
          const last = prev.key === boardId ? prev.feed.view : null;
          return { key: boardId, feed: view ? { view, failed: false } : { view: last, failed: true } };
        });
        if (again) {
          again = false;
          load();
        }
      });
    };

    // Stream and safety net in the visible tab only: over http:// the browser allows 6 connections per origin, and the
    // host holds a stream per tab already - with our second one further requests would hang from three tabs on.
    let source: EventSource | null = null;
    let safety: ReturnType<typeof setInterval> | undefined;
    const connect = () => {
      source = openStream(boardId, load);
      safety = setInterval(() => {
        if (!source || source.readyState !== OPEN) load();
      }, SAFETY_MS);
    };
    const disconnect = () => {
      source?.close();
      source = null;
      clearInterval(safety);
      safety = undefined;
    };
    const onVisibility = () => {
      const visible = document.visibilityState !== 'hidden';
      if (!visible) disconnect();
      else if (safety === undefined) {
        connect();
        load();
      }
    };

    load();
    if (document.visibilityState !== 'hidden') connect();
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVisibility);
      disconnect();
      clearTimeout(timeout);
      running?.abort();
    };
  }, [boardId]);

  return boardId !== null && state.key === boardId ? state.feed : EMPTY;
}
