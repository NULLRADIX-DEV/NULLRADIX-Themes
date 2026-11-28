import type { RefObject } from 'react';
import { BoardSwitcher, NavLink, useNav, useOpenSearch, useShellParts } from '@nullradix/theme-sdk';
import { useGame } from '../data/GameContext.js';
import { Wordmark } from '../shared/Wordmark.js';
import { SaNavIcon } from './SaNavIcon.js';

// Menu column: wordmark with the core board switcher, the useNav() list, then Stats and Search
export function SaMenu({ statsButton }: { statsButton?: RefObject<HTMLButtonElement | null> }) {
  const items = useNav();
  const { setStatsOpen } = useGame();
  const openSearch = useOpenSearch();
  const hasSearch = useShellParts().search !== null;
  return (
    <div className="gta-sa-menu">
      <div className="gta-sa-logo">
        <Wordmark name="nullradix" label="NULLRADIX" />
        <div className="gta-sa-board">
          <BoardSwitcher />
        </div>
      </div>
      <nav className="gta-sa-nav" aria-label="Main navigation">
        {items.map((entry) => (
          <NavLink key={entry.id} id={entry.id} className="gta-sa-menu-item">
            {(item) => (
              <>
                <SaNavIcon name={item.id} />
                <span className="gta-sa-menu-label">{item.label}</span>
                {item.badge ? <b className="gta-sa-menu-count">{item.badge}</b> : null}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="gta-sa-menu-extra">
        <button
          ref={statsButton}
          type="button"
          className="gta-sa-menu-item"
          data-gta-part="stats-button"
          aria-haspopup="dialog"
          onClick={() => setStatsOpen(true)}
        >
          <SaNavIcon name="dashboard" />
          <span className="gta-sa-menu-label">Stats</span>
        </button>
        {hasSearch ? (
          <button type="button" className="gta-sa-menu-item" onClick={openSearch}>
            <SaNavIcon name="search" />
            <span className="gta-sa-menu-label">Search</span>
            <span className="gta-sa-keys">
              <kbd>Ctrl</kbd>
              <kbd>K</kbd>
            </span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
