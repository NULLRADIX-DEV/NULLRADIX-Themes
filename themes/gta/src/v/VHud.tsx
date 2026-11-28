import { BoardSwitcher } from '@nullradix/theme-sdk';
import { useGame } from '../data/GameContext.js';
import { formatClockV, formatMoneyV, MONEY_UNKNOWN_V } from '../shared/format.js';
import { useCountUp } from '../shared/useCountUp.js';

const STARS = 5;
const STAR = 'M12 1.8l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.6l-6.3 3.6 1.5-7.1L1.8 9.2 9 8.4z';

// Five stars filled from the right; they blink at five
function Stars({ wanted }: { wanted: number }) {
  const on = Math.max(0, Math.min(wanted, STARS));
  return (
    <div
      className="gta-v-stars"
      role="img"
      aria-label={`Wanted level ${on} of ${STARS}`}
      title="Wanted level = blocked tickets"
      data-blink={on >= STARS ? '' : undefined}
    >
      {Array.from({ length: STARS }, (_, i) => (
        <svg key={i} className={i >= STARS - on ? 'gta-v-star on' : 'gta-v-star'} viewBox="0 0 24 24" aria-hidden="true">
          <path d={STAR} />
        </svg>
      ))}
    </div>
  );
}

// Green balance; counts up on change, placeholder until the board has loaded
function Cash({ money, loaded }: { money: number; loaded: boolean }) {
  const { value, counting } = useCountUp(money, loaded);
  return (
    <div className="gta-v-cash" title="Game money: earned with finished steps and tickets" data-up={counting ? '' : undefined}>
      {loaded ? formatMoneyV(value) : MONEY_UNKNOWN_V}
    </div>
  );
}

export function VHud() {
  const game = useGame();
  return (
    <div className="gta-v-hud" data-gta-part="hud">
      <div className="gta-v-who">
        <div className="gta-v-board">
          <BoardSwitcher />
        </div>
        <span className="gta-v-clock">{formatClockV(game.now)}</span>
      </div>
      <div className="gta-v-score">
        <Stars wanted={game.wanted} />
        <Cash money={game.moneyShown} loaded={game.loaded} />
      </div>
    </div>
  );
}
