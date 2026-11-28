// Keeps the board state fresh: load at once, then reload on debounced stream events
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
/** Trailing debounce of event-driven reloads (ms) */
export const DEBOUNCE_MS = 750;
/** Longest wait of a reload while events keep coming (ms) */
export const MAX_WAIT_MS = 3000;
/** First wait before a dropped stream is opened again; it doubles up to RECONNECT_MAX_MS (ms) */
export const RECONNECT_MS = 3000;
export const RECONNECT_MAX_MS = 60_000;
const OPEN = 1; // EventSource.OPEN

const EMPTY: BoardFeed = { view: null, failed: false };

// Board changes: any ticket or question (events do not name the board) or the board itself
function concerns(data: unknown, boardId: string): boolean {
  if (typeof data !== 'string' || data.length > MAX_EVENT_CHARS) return false;
  let change: { entity?: unknown; entityId?: unknown };
  try {
    change = JSON.parse(data);
  } catch {
    return false;
  }
  if (typeof change !== 'object' || change === null) return false;
  return change.entity === 'ticket' || change.entity === 'question' || (change.entity === 'board' && change.entityId === boardId);
}

// Stream of the daemon (url with the current tab key) or null without EventSource
function openStream(
  boardId: string,
  onChange: () => void,
  onReady: () => void,
  onDown: (source: EventSource) => void,
): EventSource | null {
  if (typeof EventSource === 'undefined') return null;
  const source = new EventSource(eventsUrl());
  source.onerror = () => onDown(source);
  source.addEventListener('ready', onReady, { once: true });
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
    let loads = 0;

    const load = () => {
      if (running) {
        again = true;
        return;
      }
      loads++;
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

    // Stream and safety net run in the visible tab only (6 connections per origin)
    let source: EventSource | null = null;
    let safety: ReturnType<typeof setInterval> | undefined;
    let debounce: ReturnType<typeof setTimeout> | undefined;
    let maxWait: ReturnType<typeof setTimeout> | undefined;
    let reconnect: ReturnType<typeof setTimeout> | undefined;
    let delay = RECONNECT_MS;
    const fire = () => {
      clearTimeout(debounce);
      clearTimeout(maxWait);
      maxWait = undefined;
      load();
    };
    // Trailing debounce with a max wait, so a steady stream of events still reloads
    const schedule = () => {
      clearTimeout(debounce);
      debounce = setTimeout(fire, DEBOUNCE_MS);
      maxWait ??= setTimeout(fire, MAX_WAIT_MS);
    };
    const open = () => {
      const loadsAtOpen = loads;
      source = openStream(
        boardId,
        schedule,
        () => {
          delay = RECONNECT_MS;
          // A load started after the stream opened already covers the gap
          if (loads === loadsAtOpen) schedule();
        },
        (down) => {
          if (down !== source) return;
          source?.close();
          source = null;
          clearTimeout(reconnect);
          reconnect = setTimeout(open, delay);
          delay = Math.min(delay * 2, RECONNECT_MAX_MS);
        },
      );
    };
    const connect = () => {
      open();
      safety = setInterval(() => {
        if (!source || source.readyState !== OPEN) load();
      }, SAFETY_MS);
    };
    const disconnect = () => {
      source?.close();
      source = null;
      clearInterval(safety);
      safety = undefined;
      clearTimeout(debounce);
      clearTimeout(maxWait);
      maxWait = undefined;
      clearTimeout(reconnect);
    };
    const onVisibility = () => {
      const visible = document.visibilityState !== 'hidden';
      if (!visible) disconnect();
      else if (safety === undefined) {
        connect();
        load();
      }
    };

    // The stream opens first, so the first load starts after the subscription began
    if (document.visibilityState !== 'hidden') connect();
    load();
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
