// Renders the Shell slot of a theme inside a small stateful host: flat routes, boards, settings and a search dialog
import { useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { render } from '@testing-library/react';
import { vi } from 'vitest';
import {
  NavLink,
  ThemeHostProvider,
  type NavIconName,
  type ShellProps,
  type ThemeDefinition,
  type ThemeHost,
  type ThemeSettingValues,
} from '@nullradix/theme-sdk';

export const SECTIONS: [NavIconName, string, string][] = [
  ['board', 'Board', '/board'],
  ['inbox', 'Inbox', '/inbox'],
  ['dashboard', 'Dashboard', '/dashboard'],
  ['questions', 'Questions', '/questions'],
  ['sessions', 'Sessions', '/sessions'],
  ['settings', 'Settings', '/settings'],
];

export const BOARDS = [
  { id: 'b1', project: 'ARC', name: 'Sprint' },
  { id: 'b2', project: 'ARC', name: 'Nächster Schritt' },
];

export interface ShellOptions {
  /** Route the page starts on, such as `/sessions` */
  path?: string;
  /** Stored values of the theme settings; the rest takes the defaults of the schema */
  themeSettings?: Record<string, boolean | string>;
  /** Gives the host a search part; the 2.0 host has none */
  search?: boolean;
}

// Values of the schema with the stored ones on top, as the host resolves them
function resolved(theme: ThemeDefinition, stored: Record<string, boolean | string>) {
  const defaults = Object.fromEntries(Object.entries(theme.settingsSchema ?? {}).map(([key, spec]) => [key, spec.default]));
  return { ...defaults, ...stored } as ThemeSettingValues<NonNullable<ThemeDefinition['settingsSchema']>>;
}

/** Renders `theme.slots.Shell`; the spies show what the theme asked of the host */
export function renderShell(theme: ThemeDefinition, options: ShellOptions = {}) {
  const slot = theme.slots.Shell;
  if (!slot) throw new Error(`${theme.id} has no Shell slot`);
  const Shell: ComponentType<ShellProps> = slot;
  const NavIcon = theme.slots.NavIcon;
  const path = options.path ?? '/sessions';
  window.history.replaceState(null, '', path);
  const spies = {
    navigate: vi.fn<(to: string) => void>(),
    update: vi.fn(async (_patch: { theme?: string }) => undefined),
    choose: vi.fn(),
    openSearch: vi.fn(),
  };

  function Harness() {
    const [route, setRoute] = useState(path);
    const [boardId, setBoardId] = useState('b1');
    const [searching, setSearching] = useState(false);
    const [active, setActive] = useState(theme.id);
    const section = route.split('?')[0]!.split('/')[1] ?? '';

    const host = useMemo<ThemeHost>(
      () => ({
        nav: SECTIONS.map(([id, label, href]) => ({ id, label, href, active: id === section })),
        boards: {
          current: { project: 'ARC', board: boardId },
          projects: [{ id: 'ARC', name: 'Arches' }],
          boards: BOARDS,
          loading: false,
          choose: (ref) => {
            spies.choose(ref);
            if (ref.board) setBoardId(ref.board);
          },
        },
        usage: { enabled: true, available: true, reason: null, fiveHour: { percent: 42, resetsAt: null }, sevenDay: null },
        settings: {
          values: { theme: active },
          loading: false,
          update: async (patch) => {
            await spies.update(patch);
            if (patch.theme) setActive(patch.theme);
          },
        },
        themeSettings: { values: resolved(theme, options.themeSettings ?? {}), loading: false, set: vi.fn(async () => undefined) },
        colorScheme: { scheme: 'dark', themeId: theme.id, mode: active },
        navigate: (to) => {
          spies.navigate(to);
          window.history.pushState(null, '', to);
          setRoute(to);
        },
        openSearch: () => {
          spies.openSearch();
          setSearching(true);
        },
        parts: {
          search: options.search ? <button type="button">search-part</button> : null,
          boardSwitcher: <span>board-part</span>,
          usage: <span>usage-part</span>,
          navItems: {},
          outlet: <span>outlet-part</span>,
          connection: null,
          status: <span>status-part</span>,
        },
      }),
      [route, boardId, active, section],
    );

    const nav: ReactNode = SECTIONS.map(([id]) => (
      <NavLink key={id} id={id}>
        {(item) => (
          <>
            {NavIcon ? <NavIcon name={id} /> : null}
            <span className="nav-label">{item.label}</span>
          </>
        )}
      </NavLink>
    ));

    // Another theme took over: its shell is gone, like in the real host
    if (active !== theme.id) return <span>other theme: {active}</span>;
    return (
      <ThemeHostProvider value={host}>
        <Shell pid="ARC" nav={nav} content={<main data-page={section}>page-{section}</main>} parts={host.parts} />
        {searching ? <div role="dialog" aria-label="Search" /> : null}
      </ThemeHostProvider>
    );
  }

  return { ...render(<Harness />), ...spies };
}
