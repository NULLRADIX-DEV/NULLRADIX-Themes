import { useId } from 'react';
import { NavLink } from '@nullradix/theme-sdk';
import { useGame } from '../data/GameContext.js';
import type { Blip } from '../data/derive.js';
import { openTickets } from '../shared/format.js';

/** Side of the square that blip positions (0..1) map onto; fits inside the circle (r 71) */
export const RADAR_INNER = 100;
const C = 80;
const BLIP = 9;

// Map from the preview: water at the top, three districts, a street grid and one diagonal
function Streets() {
  return (
    <g className="gta-sa-radar-map">
      <rect width="160" height="160" fill="#6f725e" />
      <path d="M0 0H160V30C124 42 98 26 62 36S22 28 0 42Z" fill="#4f7396" />
      <rect x="40" y="60" width="42" height="38" fill="#3f9a3a" opacity=".6" />
      <rect x="88" y="104" width="34" height="26" fill="#a060c8" opacity=".6" />
      <rect x="88" y="60" width="34" height="38" fill="#d8c040" opacity=".5" />
      <path d="M0 56H160M0 101H160M0 134H160M36 38V160M85 32V160M125 36V160" stroke="#26292c" strokeWidth="5" />
      <path d="M-10 152L170 66" stroke="#26292c" strokeWidth="7" />
    </g>
  );
}

function Blips({ blips }: { blips: Blip[] }) {
  return (
    <g stroke="#000" strokeWidth="1.6">
      {blips.map((blip) => (
        <rect
          key={blip.id}
          className="gta-sa-blip"
          data-blip={blip.id}
          data-blink={blip.blocked ? '' : undefined}
          x={C + (blip.x - 0.5) * RADAR_INNER - BLIP / 2}
          y={C + (blip.y - 0.5) * RADAR_INNER - BLIP / 2}
          width={BLIP}
          height={BLIP}
          fill={`var(--gta-c-${blip.column})`}
        />
      ))}
    </g>
  );
}

// Round radar with one blip per open ticket (blocked ones blink); the whole thing links to the board
export function SaRadar() {
  const { blips, open, loaded } = useGame();
  const clip = `${useId()}-clip`;
  return (
    <div className="gta-sa-radar" data-gta-part="radar">
      <NavLink id="board" className="gta-sa-radar-link">
        {() => (
          <>
            <svg viewBox="0 0 160 160" aria-hidden="true" focusable="false">
              <defs>
                <clipPath id={clip}>
                  <circle cx={C} cy={C} r="71" />
                </clipPath>
              </defs>
              <circle cx={C} cy={C} r="71" fill="rgba(0,0,0,.5)" />
              <g clipPath={`url(#${clip})`}>
                <Streets />
                <Blips blips={blips} />
                <path d="M80 68l7.5 18-7.5-4.5-7.5 4.5z" fill="#fff" stroke="#000" strokeWidth="1.6" strokeLinejoin="round" />
              </g>
              <circle className="gta-sa-radar-ring" cx={C} cy={C} r="73" fill="none" stroke="#000" strokeWidth="7" />
              <g transform="translate(80 8)">
                <circle r="8.5" fill="#000" />
                <text y="3.7" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#e1e1e1" fontFamily="Arimo, Arial, sans-serif">
                  N
                </text>
              </g>
            </svg>
            <span className="gta-sr">{loaded ? `Radar: ${openTickets(open)}, to the board` : 'Radar, to the board'}</span>
          </>
        )}
      </NavLink>
    </div>
  );
}
