import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { BoardSwitcher, NavLink, UsageMeter, useNav, useOpenSearch, useShellParts, type NavIconName, type ShellProps } from '@nullradix/theme-sdk';
import { WIN95_NAV_ICONS, Win95Icon } from './Win95Icons.js';
import { windowTitle } from './sectionTitles.js';
import { useClock } from './useClock.js';

/** localStorage key: window maximized, the default, or floating on the desktop */
export const WIN95_MAXIMIZED_KEY = 'harness-w95-maximized';

const START_LINKS: Array<[NavIconName, string]> = [
  ['board', 'Board'],
  ['dashboard', 'Dashboard'],
  ['sessions', 'Sessions'],
  ['settings', 'Settings'],
];

// Without localStorage the window stays maximized
function readMaximized(): boolean {
  try {
    return window.localStorage.getItem(WIN95_MAXIMIZED_KEY) !== 'false';
  } catch {
    return true;
  }
}

// Windows flag of four wavy panes, colours from theme.css
function WindowsFlag() {
  return (
    <svg className="w95-flag" viewBox="0 0 16 16" aria-hidden="true">
      <path className="w95-flag-red" d="M1 3l2-1 3 1v5L3 7 1 8z" />
      <path className="w95-flag-green" d="M7 3l3-1 3 1-1 5-3-1-2 1z" />
      <path className="w95-flag-blue" d="M1 9l2-1 3 1v5l-3-1-2 1z" />
      <path className="w95-flag-yellow" d="M7 9l2-1 3 1-1 5-2-1-2 1z" />
    </svg>
  );
}

// App icon in the title bar and on the task button
function AppIcon() {
  return (
    <svg className="w95-app-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path className="w95-app-frame" d="M1 2h14v12H1z" />
      <path className="w95-app-bar" d="M1 2h14v3H1z" />
      <path className="w95-app-col" d="M3 7h4v5H3zM9 7h4v3H9z" />
    </svg>
  );
}

// Start menu above the Start button: sections plus "Search…"; arrow keys move, Esc closes
function StartMenu({ active, onClose }: { active?: NavIconName; onClose: (focusStart: boolean) => void }) {
  const menu = useRef<HTMLDivElement>(null);
  const openSearch = useOpenSearch();
  const hasSearch = useShellParts().search !== null;

  useEffect(() => {
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    const index = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose(true);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      items[(index + step + items.length) % items.length]?.focus();
    }
  };

  return (
    <div ref={menu} className="w95-start-menu" role="menu" aria-label="Start" onKeyDown={onKeyDown}>
      <div className="w95-start-banner" aria-hidden="true">
        <b>NULLRADIX</b>95
      </div>
      <div className="w95-start-items">
        {START_LINKS.map(([id, label]) => (
          <NavLink key={id} id={id} role="menuitem" className={`w95-start-item${active === id ? ' active' : ''}`} onClick={() => onClose(false)}>
            {() => (
              <>
                <Win95Icon name={WIN95_NAV_ICONS[id]} />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
        {hasSearch ? (
          <>
            <hr className="w95-start-sep" />
            <button
              type="button"
              role="menuitem"
              className="w95-start-item"
              onClick={() => {
                onClose(false);
                openSearch();
              }}
            >
              <Win95Icon name={WIN95_NAV_ICONS.search} />
              <span>Search…</span>
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}

// Win95 shell: desktop icons as nav, page in a window, Close minimizes; taskbar with Start, clock
export function Win95Frame({ nav, content }: ShellProps) {
  const active = useNav().find((item) => item.active)?.id;
  const title = windowTitle(active);
  const [maximized, setMaximized] = useState(readMaximized);
  const [minimized, setMinimized] = useState(false);
  const [startOpen, setStartOpen] = useState(false);
  const start = useRef<HTMLButtonElement>(null);
  const startArea = useRef<HTMLDivElement>(null);
  const now = useClock();

  // Switching sections brings the window back
  useEffect(() => setMinimized(false), [active]);

  // A click outside closes the Start menu
  useEffect(() => {
    if (!startOpen) return;
    const onDown = (event: PointerEvent) => {
      if (!startArea.current?.contains(event.target as Node)) setStartOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [startOpen]);

  const toggleMaximized = () => {
    setMaximized((value) => {
      try {
        window.localStorage.setItem(WIN95_MAXIMIZED_KEY, String(!value));
      } catch {
        // without localStorage the choice only lasts until reload
      }
      return !value;
    });
  };

  const closeStart = (focusStart: boolean) => {
    setStartOpen(false);
    if (focusStart) start.current?.focus();
  };

  const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const date = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="w95-screen">
      <div className="w95-desktop">
        <nav className="nav w95-icons" aria-label="Main navigation">
          {nav}
        </nav>
        <section
          className={`w95-window${maximized ? ' maximized' : ''}`}
          aria-label={`NULLRADIX – ${title}`}
          hidden={minimized}
        >
          <div className="w95-titlebar" onDoubleClick={toggleMaximized}>
            <AppIcon />
            <span className="w95-title">NULLRADIX - {title}</span>
            <div className="w95-title-buttons">
              <button type="button" className="w95-title-btn w95-min" aria-label="Minimize" title="Minimize" onClick={() => setMinimized(true)} />
              <button
                type="button"
                className={`w95-title-btn ${maximized ? 'w95-restore' : 'w95-max'}`}
                aria-label={maximized ? 'Restore' : 'Maximize'}
                title={maximized ? 'Restore' : 'Maximize'}
                onClick={toggleMaximized}
              />
              <button type="button" className="w95-title-btn w95-close" aria-label="Close" title="Close" onClick={() => setMinimized(true)} />
            </div>
          </div>
          <div className="w95-addressbar">
            <span className="w95-address-label">Address</span>
            <BoardSwitcher />
          </div>
          {content}
          <footer className="w95-statusbar">
            <span className="w95-status-field">{title}</span>
            <span className="w95-status-field w95-status-usage">
              <UsageMeter />
            </span>
          </footer>
        </section>
      </div>
      <footer className="w95-taskbar">
        <div ref={startArea} className="w95-start-area">
          <button
            ref={start}
            type="button"
            className="w95-start"
            aria-haspopup="menu"
            aria-expanded={startOpen}
            onClick={() => setStartOpen((value) => !value)}
          >
            <WindowsFlag />
            Start
          </button>
          {startOpen && <StartMenu active={active} onClose={closeStart} />}
        </div>
        <button
          type="button"
          className={`w95-task${minimized ? '' : ' active'}`}
          aria-pressed={!minimized}
          onClick={() => setMinimized((value) => !value)}
        >
          <AppIcon />
          <span>NULLRADIX - {title}</span>
        </button>
        <div className="w95-tray">
          <time className="w95-clock" dateTime={now.toISOString()} title={date}>
            {time}
          </time>
        </div>
      </footer>
    </div>
  );
}
