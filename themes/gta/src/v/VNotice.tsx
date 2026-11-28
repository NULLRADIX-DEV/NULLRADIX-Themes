import type { CheatId } from '../shared/keys.js';
import { CHEAT_MONEY, useGame } from '../data/GameContext.js';
import { formatMoneyV } from '../shared/format.js';

const CHEAT_TEXT: Record<CheatId, string> = {
  money: `+${formatMoneyV(CHEAT_MONEY)}`,
  clear: 'Wanted level cleared',
  wanted: 'Five stars',
};

// Help box next to the wordmark (cheat or new board); wrapper stays so screen readers announce it
export function VNotice() {
  const { cheat, station } = useGame();
  return (
    <div className="gta-v-notice" role="status">
      {cheat ? (
        <p className="gta-v-help" data-gta-part="cheat">
          <b>Cheat activated</b> – {CHEAT_TEXT[cheat]}
        </p>
      ) : station ? (
        <p className="gta-v-help" data-gta-part="station">
          Board: <b>{station}</b>
        </p>
      ) : null}
    </div>
  );
}
