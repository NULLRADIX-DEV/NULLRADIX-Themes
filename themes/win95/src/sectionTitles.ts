import type { NavIconName } from '@nullradix/theme-sdk';

const SECTION_TITLES: Partial<Record<NavIconName, string>> = {
  board: 'Board',
  inbox: 'My Tasks',
  dashboard: 'Dashboard',
  sessions: 'Sessions',
  questions: 'Questions',
  settings: 'Settings',
};

// Window and task title from the active nav entry; "NULLRADIX" when none is active
export function windowTitle(id?: NavIconName): string {
  return (id && SECTION_TITLES[id]) ?? 'NULLRADIX';
}
