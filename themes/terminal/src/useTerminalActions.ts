import { useMemo, useRef } from 'react';
import { useBoards, useColorScheme, useNav, useNavigate, useOpenSearch, useSettings, useUsage } from '@nullradix/theme-sdk';
import type { TerminalActions, TerminalBoard } from './terminalCommands.js';

/** Aktionen aus dem Host; den Befehlsverlauf ergänzt die Prompt-Zeile */
export type HostActions = Omit<TerminalActions, 'history'>;

// Reloads the page; an object so tests can replace it
export const page = { reload: (): void => window.location.reload() };

// Query parameter of the board page that opens a ticket
export const TICKET_PARAM = 'ticket';

// Longest ticket key taken from the address
const MAX_TICKET_KEY = 64;

// Terminal path of an address, without the leading slash: "board", "board/t/ARC-0001" for /board?ticket=ARC-0001, "sessions/<id>"
export function pathUnderRoot(pathname: string, search = ''): string {
  let path = pathname.replace(/^\/+|\/+$/g, '');
  try {
    path = decodeURIComponent(path);
  } catch {
    // keep the path as it is
  }
  if (path === 'board') {
    const ticket = new URLSearchParams(search).get(TICKET_PARAM);
    if (ticket && ticket.length <= MAX_TICKET_KEY) return `board/t/${ticket}`;
  }
  return path;
}

// Route of a terminal path (section or "board/t/<key>"); the inverse of pathUnderRoot
export function routeFor(path: string): string {
  const ticket = /^board\/t\/(.+)$/.exec(path)?.[1];
  return ticket ? `/board?${TICKET_PARAM}=${encodeURIComponent(ticket)}` : `/${path}`;
}

// Aktueller Pfad: Der Bereich kommt aus der Navigation des Hosts (useNav), tiefere Stufen
// (z. B. „board/t/ARC-0001“) aus der Adresse des Browsers, solange sie zum Bereich passt
export function useTerminalPath(): string {
  const section = useNav().find((item) => item.active)?.id ?? '';
  const address = typeof window === 'undefined' ? '' : pathUnderRoot(window.location.pathname, window.location.search);
  if (!section) return address;
  return address === section || address.startsWith(`${section}/`) ? address : section;
}

// Verbindet die Terminal-Befehle mit den Hooks des Theme-SDK: Navigation, Routenwechsel, Suche, Boards, Farbschema und Nutzung
export function useTerminalActions(): HostActions {
  const nav = useNav();
  const navigate = useNavigate();
  const openSearch = useOpenSearch();
  const boards = useBoards();
  const settings = useSettings();
  const scheme = useColorScheme();
  const usage = useUsage();
  const path = useTerminalPath();

  // Befehle laufen asynchron; sie lesen immer den neuesten Stand statt des Stands beim Abschicken
  const latest = useRef({ nav, boards, settings, scheme, usage, path });
  latest.current = { nav, boards, settings, scheme, usage, path };

  return useMemo<HostActions>(() => {
    return {
      path: () => latest.current.path,
      sections: () => latest.current.nav.filter((item) => item.id !== 'search').map(({ id, label, badge }) => ({ id, label, badge })),
      go: (to) => navigate(routeFor(to)),
      openTicket: (id) => navigate(routeFor(`board/t/${id}`)),
      search: () => openSearch(),
      boards: (): TerminalBoard[] => {
        const { boards: list, projects, current } = latest.current.boards;
        return list.map((b) => ({
          id: b.id,
          name: b.name,
          project: projects.find((p) => p.id === b.project)?.name || b.project,
          projectKey: b.project,
          active: current?.board === b.id,
        }));
      },
      switchBoard: (board) => latest.current.boards.choose({ project: board.projectKey, board: board.id }),
      theme: () => latest.current.settings.values?.theme ?? latest.current.scheme.mode ?? null,
      // Terminal bringt Code mit (main.js lädt nur beim Start): Jeder Wechsel weg davon braucht ein Neuladen, sonst bleibt
      // der Terminal-Rahmen bzw. fehlt der Rahmen eines anderen Code-Themes. Das Schema ist nach update() schon gemerkt.
      setTheme: async (mode) => {
        await latest.current.settings.update({ theme: mode });
        if (mode !== 'terminal') page.reload();
      },
      usage: () => {
        const { enabled, available, fiveHour, sevenDay } = latest.current.usage;
        return enabled && available ? { fiveHour: fiveHour?.percent ?? null, sevenDay: sevenDay?.percent ?? null } : null;
      },
    };
  }, [navigate, openSearch]);
}
