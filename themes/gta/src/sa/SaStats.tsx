import type { CSSProperties, ReactNode, RefObject } from 'react';
import { useGame, type Game } from '../data/GameContext.js';
import { formatMoneySa, formatPercent, MONEY_UNKNOWN_SA, percentOf, UNKNOWN } from '../shared/format.js';
import { useStatsDialog } from '../shared/useStatsDialog.js';

// Turf rects (x, y, w, h); a board has at most eight columns, so each column gets its own
const TURFS: [number, number, number, number][] = [
  [22, 34, 44, 32],
  [76, 24, 50, 42],
  [256, 76, 44, 40],
  [136, 76, 50, 40],
  [196, 26, 50, 40],
  [20, 126, 46, 36],
  [76, 76, 50, 40],
  [196, 126, 50, 36],
];

const share = (value: number) => `${percentOf(value)}%`;

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="gta-sa-panel">
      <h2 className="gta-sa-panel-title">{title}</h2>
      {children}
    </section>
  );
}

function Stat({ name, hint, value, fill, color }: { name: string; hint: string; value: string; fill: number; color?: string }) {
  return (
    <div className="gta-sa-stat">
      <div className="gta-sa-stat-head">
        <span>
          <span className="gta-sa-stat-name">{name}</span> <small>{hint}</small>
        </span>
        <span className="gta-sa-stat-value">{value}</span>
      </div>
      <i className="gta-sa-sbar" style={{ '--sa-p': share(fill), '--sa-c': color } as CSSProperties} aria-hidden="true" />
    </div>
  );
}

function Statistics({ game }: { game: Game }) {
  const free = (value: number | null) => (value === null ? '–' : `${formatPercent(value)} free`);
  return (
    <Panel title="Statistics">
      <Stat name="Respect" hint="Board progress" value={game.boardProgress === null ? '–' : formatPercent(game.boardProgress)} fill={game.boardProgress ?? 0} />
      <Stat name="Health" hint="5-hour quota" value={free(game.quota5h)} fill={game.quota5h ?? 0} color="var(--gta-danger)" />
      <Stat name="Armor" hint="7-day quota" value={free(game.quota7d)} fill={game.quota7d ?? 0} />
      <Stat
        name="Steps"
        hint="of open tickets"
        value={game.loaded ? `${game.stepsDone}/${game.stepsTotal}` : UNKNOWN}
        fill={game.stepsTotal ? game.stepsDone / game.stepsTotal : 0}
        color="var(--gta-c-in_progress)"
      />
    </Panel>
  );
}

// Turf map: one area per column in its color; empty ones dimmed
function Turfs({ game }: { game: Game }) {
  return (
    <Panel title="Turfs">
      <svg className="gta-sa-turf" viewBox="0 0 320 226" role="img" aria-label="Map: one turf per board column in its color">
        <rect width="320" height="226" fill="#44719a" />
        <path d="M12 30Q64 6 152 16T304 32V192Q250 222 160 212T14 198Z" fill="#7b7e67" />
        <path d="M12 70H306M12 120H306M14 166H304M70 14V206M130 14V212M190 16V212M250 22V204" stroke="#292c2f" strokeWidth="5" />
        <path d="M0 214L320 84" stroke="#292c2f" strokeWidth="7" />
        {game.columns.map((column, i) => {
          const [x, y, w, h] = TURFS[i % TURFS.length]!;
          return (
            <rect
              key={column.id}
              className="gta-sa-turf-area"
              data-turf={column.id}
              data-empty={column.count === 0 ? '' : undefined}
              x={x}
              y={y}
              width={w}
              height={h}
              fill={`var(--gta-c-${column.id})`}
            >
              <title>
                {column.title}: {column.count}
              </title>
            </rect>
          );
        })}
      </svg>
      <ul className="gta-sa-legend">
        {game.columns.map((column) => (
          <li key={column.id} data-empty={column.count === 0 ? '' : undefined}>
            <i className="gta-sa-swatch" style={{ '--sa-c': `var(--gta-c-${column.id})` } as CSSProperties} aria-hidden="true" />
            {column.title} {column.count}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

// Dashes instead of 0 until the board has loaded, otherwise it would look like an empty board
function Numbers({ game }: { game: Game }) {
  const board = (value: ReactNode) => (game.loaded ? value : UNKNOWN);
  const rows: [string, ReactNode][] = [
    ['Total tickets', board(game.total)],
    ['Done', board(game.done)],
    ['Open', board(game.open)],
    ['Blocked', board(game.blocked)],
    ['Open questions', game.questions],
    ['Wanted level', game.wanted],
    ['Total earned', game.loaded ? formatMoneySa(game.moneyShown) : MONEY_UNKNOWN_SA],
  ];
  return (
    <Panel title="Numbers">
      {rows.map(([label, value]) => (
        <div key={label} className="gta-sa-st">
          <span>{label}</span>
          <b>{value}</b>
        </div>
      ))}
    </Panel>
  );
}

// Focuses Close on open; Esc, Close or a backdrop click close it, then focus returns to `returnFocus`
export function SaStats({ returnFocus }: { returnFocus?: RefObject<HTMLElement | null> }) {
  const game = useGame();
  const { ref, onKeyDown, close } = useStatsDialog('.gta-sa-stats-close', returnFocus);
  return (
    <>
      <div className="gta-sa-stats-backdrop" aria-hidden="true" onClick={close} />
      <div ref={ref} className="gta-sa-stats" role="dialog" aria-modal="true" aria-label="Stats" data-gta-part="stats" onKeyDown={onKeyDown}>
        <div className="gta-sa-stats-head">
          <span className="gta-sa-stats-board">{game.boardName ?? ''}</span>
          <button type="button" className="gta-sa-stats-close" aria-label="Close stats" onClick={close}>
            Close <kbd>Esc</kbd>
          </button>
        </div>
        <div className="gta-sa-stats-grid">
          <Statistics game={game} />
          <Turfs game={game} />
          <Numbers game={game} />
        </div>
      </div>
    </>
  );
}
