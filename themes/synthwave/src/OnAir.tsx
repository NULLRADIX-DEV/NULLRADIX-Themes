import { ConnectionStatus } from '@nullradix/theme-sdk';

// theme.css reads the host dot and swaps the sign for OFF AIR on .live.down and .live.incompatible
export function OnAir() {
  return (
    <span className="synth-onair">
      <ConnectionStatus />
      <span className="synth-onair-text" aria-hidden="true">
        ON AIR
      </span>
      <span className="synth-offair-text" aria-hidden="true">
        OFF AIR
      </span>
    </span>
  );
}
