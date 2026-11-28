import type { StartAnimationProps } from '@nullradix/theme-sdk';
import { Wordmark } from '../shared/Wordmark.js';
import { useBoot, useTip } from '../shared/useBoot.js';
import { SaSceneArt } from './SaScene.js';

/** Tips in the tone of San Andreas; one is picked at random */
export const TIPS = [
  'Finished missions earn respect. Respect earns progress.',
  'Every blocked ticket is a wanted star. Clear the blocker and it goes away.',
  'All the agent had to do was follow the damn plan.',
  'When the phone rings, an agent has a question. Y answers, N lets it wait.',
  'The radar shows every open ticket as a blip in the color of its column.',
  'Money comes for accepted tickets, not for started ones.',
  'Check "Stats" to see how much respect you have earned on this board.',
];

// Timing, cancelling and the on/off setting live in useBoot
export function SaBoot({ onDone }: StartAnimationProps) {
  const enabled = useBoot(onDone);
  const tip = useTip(TIPS);
  if (!enabled) return null;
  return (
    <div className="gta-boot gta-sa-boot" data-gta-part="boot">
      <SaSceneArt className="gta-sa-boot-scene" />
      <div className="gta-sa-boot-vignette" />
      <div className="gta-sa-boot-logo">
        <Wordmark name="nullradix" label="NULLRADIX" />
        <em>Board</em>
      </div>
      <div className="gta-sa-boot-foot">
        <p className="gta-sa-boot-tip">{tip}</p>
        <div className="gta-sa-boot-bar" aria-hidden="true">
          <i />
        </div>
      </div>
    </div>
  );
}
