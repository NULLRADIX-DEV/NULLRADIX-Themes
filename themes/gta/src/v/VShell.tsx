import { useRef, type ReactNode } from 'react';
import { useBoards, useOpenSearch, useShellParts } from '@nullradix/theme-sdk';
import { useGame } from '../data/GameContext.js';
import { Wordmark } from '../shared/Wordmark.js';
import { VBanner } from './VBanner.js';
import { VHud } from './VHud.js';
import { VMinimap } from './VMinimap.js';
import { VNotice } from './VNotice.js';
import { VPhone } from './VPhone.js';
import { VScene } from './VScene.js';
import { VStats } from './VStats.js';
import { VTabs } from './VTabs.js';

// Project, board and page bottom right; briefly highlighted after a page change
function Zone() {
  const { boardName, active, zone } = useGame();
  const boards = useBoards();
  const project = boards.projects.find((p) => p.id === boards.current?.project)?.name;
  return (
    <div className="gta-v-zone" data-gta-part="zone" data-flash={zone ? '' : undefined}>
      <small className="gta-v-zone-board">{[project, boardName].filter(Boolean).join(' · ')}</small>
      <span key={zone ?? ''} className="gta-v-zone-page">
        {active?.label ?? ''}
      </span>
    </div>
  );
}

// Key hints; the search hint shows only when the host has a search
function Keys() {
  const openSearch = useOpenSearch();
  const hasSearch = useShellParts().search !== null;
  return (
    <div className="gta-v-keys">
      <span>
        <kbd>Q</kbd>
        <kbd>E</kbd> Tabs
      </span>
      {hasSearch ? (
        <button type="button" onClick={openSearch}>
          <kbd>Ctrl</kbd>
          <kbd>K</kbd> Search
        </button>
      ) : null}
    </div>
  );
}

// GTA V frame: pause menu over the evening scene; Busted and Wasted turn the frame grey (data-dead)
export function VShell({ content }: { content: ReactNode }) {
  const game = useGame();
  const statsButton = useRef<HTMLButtonElement>(null);
  const dead = game.banner?.kind === 'busted' || game.banner?.kind === 'wasted';
  return (
    <div className="gta-frame gta-v" data-gta-part="shell" data-dead={dead ? '' : undefined} data-stats={game.statsOpen ? '' : undefined}>
      <VScene />
      <div className="gta-v-frame">
        <header className="gta-v-top">
          <div className="gta-v-logo">
            <Wordmark name="nullradix" label="NULLRADIX" />
          </div>
          <VNotice />
          <VHud />
        </header>
        <VTabs />
        <div className="gta-v-main">{content}</div>
        <footer className="gta-v-bottom">
          {game.settings.radar && <VMinimap />}
          <VPhone />
          <span className="gta-v-spacer" />
          <div className="gta-v-corner">
            <Zone />
            <div className="gta-v-actions">
              <Keys />
              <button
                ref={statsButton}
                type="button"
                className="gta-v-stats-button"
                data-gta-part="stats-button"
                aria-haspopup="dialog"
                onClick={() => game.setStatsOpen(true)}
              >
                Stats
              </button>
            </div>
          </div>
        </footer>
        {game.statsOpen && <VStats returnFocus={statsButton} />}
      </div>
      <VBanner />
    </div>
  );
}
