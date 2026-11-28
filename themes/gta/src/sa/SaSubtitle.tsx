import { CHEAT_MONEY, useGame } from '../data/GameContext.js';
import { formatAmountSa } from '../shared/format.js';
import type { CheatId } from '../shared/keys.js';

const CHEAT_TEXT: Record<CheatId, string> = {
  money: `+${formatAmountSa(CHEAT_MONEY)}`,
  clear: 'Wanted level cleared',
  wanted: 'Six stars',
};

// Cheat notice or declined-call line; GameProvider times them out, the live wrapper stays mounted
export function SaSubtitle() {
  const { cheat, declined } = useGame();
  return (
    <div className="gta-sa-sub" aria-live="polite">
      {cheat ? (
        <p className="gta-sa-sub-line gta-sa-sub-cheat" data-gta-part="cheat">
          <b className="gta-sa-sub-who">Cheat activated</b> – {CHEAT_TEXT[cheat]}
        </p>
      ) : declined ? (
        <p className="gta-sa-sub-line">
          <b className="gta-sa-sub-who">You</b>: Later. The question is waiting under "Questions".
        </p>
      ) : null}
    </div>
  );
}
