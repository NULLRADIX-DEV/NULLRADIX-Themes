import { useEffect, useRef, useState } from 'react';
import { BoardSwitcher, UsageMeter, useNav, useShellParts, type ShellProps } from '@nullradix/theme-sdk';
import { rememberBoot } from './BootScreen.js';
import { TermGlyph } from './glyphs.js';
import { useRootAttributes, useTerminalSettings } from './settings.js';
import { TerminalPrompt, type TerminalPromptHandle } from './TerminalPrompt.js';
import { useTerminalActions, useTerminalPath } from './useTerminalActions.js';

// While typing in a field or with a dialog open, "/" belongs there
function slashBelongsElsewhere(target: EventTarget | null): boolean {
  const el = target instanceof HTMLElement ? target : null;
  if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return true;
  return document.querySelector('[role="dialog"], [role="alertdialog"]') !== null;
}

// Status line clock (hh:mm); updates at most 15 s after the full minute
function useClock(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

// Frame: powerline prompt and board switcher on top, "ls --icons ~/" nav, page, vim/tmux status line
export function TerminalFrame({ nav, content }: ShellProps) {
  const path = useTerminalPath();
  const active = useNav().find((item) => item.active)?.id;
  const actions = useTerminalActions();
  const hasSearch = useShellParts().search !== null;
  const prompt = useRef<TerminalPromptHandle>(null);
  const now = useClock();
  const settings = useTerminalSettings();
  useRootAttributes(settings);

  // The boot screen runs before the frame without settings: remember the switch for the next start
  useEffect(() => {
    if (!settings.loading) rememberBoot(settings.boot);
  }, [settings.loading, settings.boot]);

  // "/" jumps into the prompt line from anywhere
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || slashBelongsElsewhere(event.target)) return;
      event.preventDefault();
      prompt.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const section = active ?? (path.split('/')[0] || 'board');
  const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const date = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="term-screen">
      <header className="term-topbar">
        <TerminalPrompt ref={prompt} actions={actions} path={path} typeOutput={settings.typeOutput} />
        <div className="term-board">
          <BoardSwitcher />
        </div>
      </header>
      <div className="term-body">
        <nav className="nav term-nav" aria-label="Main navigation">
          <div className="term-nav-hint" aria-hidden="true">
            {settings.icons === 'off' ? '$ ls ~/' : '$ ls --icons ~/'}
          </div>
          {nav}
        </nav>
        {content}
      </div>
      <footer className="term-statusline" data-section={section}>
        <span className="term-mode">{section.toUpperCase()}</span>
        <span className="term-status-usage">
          <UsageMeter />
        </span>
        <span className="term-spacer" />
        <span className="term-keys" aria-hidden="true">
          <kbd>/</kbd> command · <kbd>Tab</kbd> complete · <kbd>↑↓</kbd> history{hasSearch ? (
            <>
              {' · '}
              <kbd>Ctrl K</kbd> search
            </>
          ) : null}
        </span>
        <time className="term-clock" dateTime={now.toISOString()} title={date}>
          <TermGlyph name="clock" />
          {time}
        </time>
      </footer>
    </div>
  );
}
