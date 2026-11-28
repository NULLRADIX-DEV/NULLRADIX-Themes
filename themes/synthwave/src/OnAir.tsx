import { ConnectionStatus } from '@nullradix/theme-sdk';

// ON AIR sign around the host's status dot (kept for screen readers); OFF AIR on .live.off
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
