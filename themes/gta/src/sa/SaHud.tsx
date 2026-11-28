import type { CSSProperties } from 'react';
import { MAX_WANTED, useGame } from '../data/GameContext.js';
import { formatClockSa, formatMoneySa, MONEY_UNKNOWN_SA, percentOf } from '../shared/format.js';
import { useCountUp } from '../shared/useCountUp.js';

const STAR = 'M12 1.8l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.6l-6.3 3.6 1.5-7.1L1.8 9.2 9 8.4z';
const EMPTY = 'Claude usage unavailable';

// Hand-drawn fist from the preview: wrist, palm, four fingers, thumb
function Fist() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <g fill="#e9e4d8" stroke="#000" strokeWidth="3.2" strokeLinejoin="round">
        <rect x="19" y="46" width="27" height="14" rx="2" />
        <rect x="11" y="27" width="43" height="24" rx="7" />
        <rect x="11" y="12" width="11.5" height="27" rx="5" />
        <rect x="21.5" y="9" width="11.5" height="29" rx="5" />
        <rect x="32" y="10" width="11.5" height="28" rx="5" />
        <rect x="42.5" y="14" width="11.5" height="25" rx="5" />
        <path d="M6 37q0-6 6-6h20q6 0 6 6t-6 6H12q-6 0-6-6z" />
      </g>
    </svg>
  );
}

// Weapon slot: the fist, with open tasks and questions shown like the ammo counter
function Weapon({ tasks, questions }: { tasks: number; questions: number }) {
  return (
    <div className="gta-sa-weapon" title={`${tasks} open tasks, ${questions} open questions`}>
      <Fist />
      <span className="gta-sa-ammo">
        {tasks}-{questions}
      </span>
    </div>
  );
}

function Meter({ kind, name, quota, value }: { kind: 'armor' | 'health'; name: string; quota: string; value: number | null }) {
  const p = value === null ? null : percentOf(value);
  return (
    <i
      className={`gta-sa-bar gta-sa-${kind}`}
      role="progressbar"
      aria-label={`${name}: remaining ${quota}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={p ?? undefined}
      title={p === null ? EMPTY : `${name} (${quota}): ${p} % free`}
      data-empty={p === null ? '' : undefined}
      style={{ '--sa-p': `${p ?? 0}%` } as CSSProperties}
    />
  );
}

// Eight-digit balance; counts up on change, eight dashes until the board has loaded
function Cash({ money, loaded }: { money: number; loaded: boolean }) {
  const { value, counting } = useCountUp(money, loaded);
  return (
    <div className="gta-sa-cash" title="Game money: earned with finished steps and tickets" data-up={counting ? '' : undefined}>
      {loaded ? formatMoneySa(value) : MONEY_UNKNOWN_SA}
    </div>
  );
}

// Six stars filled from the right; all six blink
function Stars({ wanted }: { wanted: number }) {
  const on = Math.max(0, Math.min(wanted, MAX_WANTED));
  return (
    <div
      className="gta-sa-stars"
      role="img"
      aria-label={`Wanted level ${on} of ${MAX_WANTED}`}
      title="Wanted level = blocked tickets"
      data-blink={on >= MAX_WANTED ? '' : undefined}
    >
      {Array.from({ length: MAX_WANTED }, (_, i) => (
        <svg key={i} className="gta-sa-star" data-on={i >= MAX_WANTED - on ? '' : undefined} viewBox="0 0 24 24" aria-hidden="true">
          <path d={STAR} />
        </svg>
      ))}
    </div>
  );
}

// Armor tracks the 7-day quota, health the 5-hour quota
export function SaHud() {
  const game = useGame();
  return (
    <div className="gta-sa-hud" data-gta-part="hud">
      <Weapon tasks={game.tasks} questions={game.questions} />
      <div className="gta-sa-status">
        <span className="gta-sa-clock">{formatClockSa(game.now)}</span>
        <Meter kind="armor" name="Armor" quota="7-day quota" value={game.quota7d} />
        <Meter kind="health" name="Health" quota="5-hour quota" value={game.quota5h} />
      </div>
      <Cash money={game.moneyShown} loaded={game.loaded} />
      <Stars wanted={game.wanted} />
    </div>
  );
}
