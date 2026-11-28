import { useEffect } from 'react';
import { BoardSwitcher, SearchButton, useNav, useShellParts, type ShellProps } from '@nullradix/theme-sdk';
import { useRootAttributes, useSynthSettings } from './settings.js';
import { TrackList } from './TrackList.js';
import { VuMeter } from './VuMeter.js';
import { OnAir } from './OnAir.js';
import { Horizon } from './Horizon.js';
import { useSkyPhase } from './sky.js';
import { rememberBoot, rememberPalette } from './SunriseDrive.js';
import { TapeCounter } from './TapeCounter.js';
import { useTracking } from './useTracking.js';
import { NeonLogo } from './NeonLogo.js';
import { useCassetteSide } from './cassette.js';
import { useOverdrive } from './overdrive.js';
import { OverdriveCar } from './OverdriveCar.js';

// Cassette-deck shell; settings and sky phase go onto <html> as data-synth-*, side B forces night
export function SynthShell({ content }: ShellProps) {
  const active = useNav().find((item) => item.active);
  const hasSearch = useShellParts().search !== null;
  const settings = useSynthSettings();
  const side = useCassetteSide();
  const sky = useSkyPhase(side === 'B' ? 'night' : settings.sky);
  const overdrive = useOverdrive();
  useRootAttributes(settings, sky, side);
  useTracking(active?.id, settings.vhs);

  // The start animation runs before the shell: remember switch and palette for the next start
  useEffect(() => {
    if (settings.loading) return;
    rememberBoot(settings.boot);
    rememberPalette(settings.palette);
  }, [settings.loading, settings.boot, settings.palette]);

  return (
    <div className="synth-screen">
      <header className="synth-display">
        <NeonLogo />
        <div className="synth-board">
          <BoardSwitcher />
        </div>
        {hasSearch ? (
          <div className="synth-search">
            <SearchButton />
          </div>
        ) : null}
        {overdrive && (
          <span className="synth-overdrive-osd" aria-hidden="true">
            OVERDRIVE ▶▶
          </span>
        )}
        <TapeCounter vhs={settings.vhs} />
      </header>
      <div className="synth-body">
        {settings.horizon !== 'off' && <Horizon />}
        <TrackList />
        {content}
      </div>
      <footer className="synth-deck" data-section={active?.id ?? 'board'}>
        <span className="synth-tape-label">{active?.label ?? ''}</span>
        <VuMeter />
        <span className="synth-spacer" />
        <OnAir />
        {overdrive && <OverdriveCar />}
      </footer>
    </div>
  );
}
