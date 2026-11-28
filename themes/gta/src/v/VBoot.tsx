import type { StartAnimationProps } from '@nullradix/theme-sdk';
import { Wordmark } from '../shared/Wordmark.js';
import { useBoot, useTip } from '../shared/useBoot.js';
import { SceneArt } from './VScene.js';

export { BOOT_MS } from '../shared/useBoot.js';

/** Board tips; one is picked at random */
export const TIPS = [
  'Every blocked ticket earns you a wanted star.',
  'Q and E switch between tabs, Ctrl and K opens the search.',
  'A finished ticket pays $40,000, every finished step $2,500.',
  'The green bar under the minimap is the board progress, the blue and yellow ones are Claude\'s quotas.',
  'Agent questions arrive as a message on your phone. Decide fast and the agents keep moving.',
  'A click on the minimap takes you back to the board.',
  '"Stats" shows which tickets are up next.',
];

// GTA V loading screen: two slanted scene panels, wordmark, tip and spinner; timing lives in useBoot
export function VBoot({ onDone }: StartAnimationProps) {
  const enabled = useBoot(onDone);
  const tip = useTip(TIPS);
  if (!enabled) return null;
  return (
    <div className="gta-boot gta-v-boot" data-gta-part="boot">
      <div className="gta-v-boot-panel gta-v-boot-a">
        <SceneArt className="gta-v-boot-scene" />
        <div className="gta-v-boot-dots" />
      </div>
      <div className="gta-v-boot-panel gta-v-boot-b">
        <SceneArt className="gta-v-boot-scene" />
        <div className="gta-v-boot-dots" />
      </div>
      <div className="gta-v-boot-fade" />
      <div className="gta-v-boot-logo">
        <Wordmark name="nullradix" label="NULLRADIX" />
        <em>Board</em>
      </div>
      <div className="gta-v-boot-tip">
        <b>Tip</b>
        <p>{tip}</p>
      </div>
      <div className="gta-v-boot-spin">
        <i aria-hidden="true" />
        Loading Board
      </div>
    </div>
  );
}
