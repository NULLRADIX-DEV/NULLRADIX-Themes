import { useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { useGame, type Game } from '../data/GameContext.js';
import type { Blip } from '../data/derive.js';
import { formatMoneyV, formatPercent, MONEY_UNKNOWN_V, UNKNOWN } from '../shared/format.js';
import { useStatsDialog } from '../shared/useStatsDialog.js';

type Category = 'general' | 'columns' | 'usage';

const CATEGORIES: [Category, string][] = [
  ['general', 'General'],
  ['columns', 'Columns'],
  ['usage', 'Claude usage'],
];

const NEXT_ORDER: Blip['column'][] = ['blocked', 'in_progress', 'planned'];
const MAX_SEGMENTS = 12;

/** Segmented bar like the preview; `segments` parts, filled up to `value` from 0 to 1 */
function StatBar({ value, segments = 5, color }: { value: number; segments?: number; color?: string }) {
  const style = { '--v-p': `${Math.round(Math.min(1, Math.max(0, value)) * 1000) / 10}%`, '--v-n': segments, '--v-c': color } as CSSProperties;
  return <span className="gta-v-statbar" style={style} aria-hidden="true" />;
}

function Row({ label, value, bar }: { label: string; value: ReactNode; bar?: ReactNode }) {
  return (
    <div className="gta-v-row">
      <span className="gta-v-row-label">{label}</span>
      {bar}
      <span className="gta-v-row-value">{value}</span>
    </div>
  );
}

// Stars as characters; screen readers hear the level instead of "black star"
function Wanted({ game }: { game: Game }) {
  const level = Math.max(0, Math.min(game.wanted, 5));
  return (
    <>
      <span aria-hidden="true">{'★'.repeat(level) || '–'}</span>
      <span className="gta-sr">Level {level} of 5</span>
      {game.loaded ? ` (${game.blocked} blocked)` : null}
    </>
  );
}

// Dashes instead of 0 until the board loads, otherwise it would look like an empty board
function General({ game }: { game: Game }) {
  const board = (value: ReactNode) => (game.loaded ? value : UNKNOWN);
  return (
    <>
      <Row label="Total tickets" value={board(game.total)} />
      <Row label="Done" value={board(game.done)} />
      <Row label="Open" value={board(game.open)} />
      <Row label="Blocked" value={board(game.blocked)} />
      <Row label="Board progress" value={board(formatPercent(game.boardProgress ?? 0))} bar={<StatBar value={game.boardProgress ?? 0} />} />
      <Row label="Steps done" value={board(`${game.stepsDone} / ${game.stepsTotal}`)} />
      <Row label="Open questions" value={game.questions} />
      <Row label="Wanted level" value={<Wanted game={game} />} />
      <Row label="Total earned" value={game.loaded ? formatMoneyV(game.moneyShown) : MONEY_UNKNOWN_V} />
    </>
  );
}

function Columns({ game }: { game: Game }) {
  return (
    <>
      {game.columns.map((column) => (
        <Row
          key={column.id}
          label={column.title}
          value={column.count}
          bar={<StatBar value={game.total ? column.count / game.total : 0} color={`var(--gta-c-${column.id})`} />}
        />
      ))}
    </>
  );
}

function Usage({ game }: { game: Game }) {
  if (game.quota5h === null && game.quota7d === null) {
    return <p className="gta-v-stats-hint">Claude usage is not available right now.</p>;
  }
  const rest = (label: string, value: number | null) => (
    <Row label={label} value={value === null ? '–' : formatPercent(value)} bar={<StatBar value={value ?? 0} />} />
  );
  return (
    <>
      {rest('5 hours left', game.quota5h)}
      {rest('7 days left', game.quota7d)}
    </>
  );
}

// Up to three open tickets: blocked first, then in progress, then planned
function nextTickets(blips: Blip[]): Blip[] {
  return NEXT_ORDER.flatMap((column) => blips.filter((blip) => blip.column === column)).slice(0, 3);
}

function Checklist({ game }: { game: Game }) {
  const next = nextTickets(game.blips);
  return (
    <div className="gta-v-pane gta-v-checklist">
      <div className="gta-v-pct">
        {game.loaded ? formatPercent(game.boardProgress ?? 0) : UNKNOWN}
        <small>{game.loaded ? `${game.done} of ${game.total} tickets` : 'board not loaded'}</small>
      </div>
      <StatBar value={game.boardProgress ?? 0} segments={Math.max(1, Math.min(game.total, MAX_SEGMENTS))} />
      <h3>Up next</h3>
      {next.length ? (
        <ul>
          {next.map((blip) => (
            <li key={blip.id}>
              <b>{blip.id}</b> {blip.title}
            </li>
          ))}
        </ul>
      ) : (
        <p>Nothing urgent – all on track.</p>
      )}
    </div>
  );
}

// Stats dialog like the pause-menu statistics page; Esc, Close or an outside click closes it
export function VStats({ returnFocus }: { returnFocus?: RefObject<HTMLElement | null> }) {
  const game = useGame();
  const [category, setCategory] = useState<Category>('general');
  const { ref: dialog, onKeyDown, close } = useStatsDialog('[aria-pressed="true"]', returnFocus);
  const title = CATEGORIES.find(([id]) => id === category)![1];

  return (
    <>
      <div className="gta-v-stats-backdrop" aria-hidden="true" onClick={close} />
      <div ref={dialog} className="gta-v-stats" role="dialog" aria-modal="true" aria-label="Stats" data-gta-part="stats" onKeyDown={onKeyDown}>
        <div className="gta-v-stats-col">
          <h2 className="gta-v-h">Stats</h2>
          {CATEGORIES.map(([id, label]) => (
            <button key={id} type="button" className="gta-v-row gta-v-cat" aria-pressed={id === category} onClick={() => setCategory(id)}>
              {label}
            </button>
          ))}
          <button type="button" className="gta-v-stats-close" aria-label="Close stats" onClick={close}>
            Close <kbd>Esc</kbd>
          </button>
        </div>
        <div className="gta-v-stats-col">
          <div className="gta-v-h">
            {title}
            <span className="gta-v-h-note">{game.boardName ?? ''}</span>
          </div>
          <div className="gta-v-stats-rows">
            {category === 'general' ? <General game={game} /> : category === 'columns' ? <Columns game={game} /> : <Usage game={game} />}
          </div>
        </div>
        <div className="gta-v-stats-col">
          <div className="gta-v-h">100% checklist</div>
          <Checklist game={game} />
        </div>
      </div>
    </>
  );
}
