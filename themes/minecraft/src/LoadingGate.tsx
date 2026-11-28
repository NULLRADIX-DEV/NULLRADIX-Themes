// Minecraft shell frame: progress or notice on top, the page below always stays usable
import type { CSSProperties, ReactNode } from 'react';
import { BUTTON, BUTTON_HIGHLIGHTED, FONT_ATLAS, HOTBAR, HOTBAR_SELECTION, panorama, type MinecraftResources } from './resources.js';

const OFFLINE_HINT =
  'No connection to Mojang. The resources are downloaded once on first start. Please check your internet connection and try again.';

// CSS variables pointing at the proxy URLs; for missing ones the fallback colours in theme.css apply
function cssVariables(urls: Record<string, string>): CSSProperties {
  const vars: Record<string, string> = {};
  const set = (name: string, entry: string) => {
    if (urls[entry]) vars[name] = `url("${urls[entry]}")`;
  };
  set('--mc-font-atlas', FONT_ATLAS);
  set('--mc-button', BUTTON);
  set('--mc-button-highlighted', BUTTON_HIGHLIGHTED);
  for (let i = 0; i < 6; i++) set(`--mc-panorama-${i}`, panorama(i));
  set('--mc-hotbar', HOTBAR);
  set('--mc-hotbar-selection', HOTBAR_SELECTION);
  return vars as CSSProperties;
}

export function LoadingGate({ resources, children }: { resources: MinecraftResources; children: ReactNode }) {
  const { phase, done, total, urls, error, retry } = resources;
  return (
    <div data-testid="mc-shell" className={`mc-shell${phase === 'ready' ? ' mc-ready' : ''}`} style={cssVariables(urls)}>
      {phase !== 'ready' && phase !== 'error' && (
        <div data-testid="mc-loading" className="mc-status" role="status">
          <span>
            Loading Minecraft resources… {done}/{total}
          </span>
          <progress value={done} max={total} />
        </div>
      )}
      {phase === 'error' && error && (
        <div data-testid="mc-error" className="mc-status mc-error" role="alert">
          <span>{error.offline ? OFFLINE_HINT : `Minecraft resources could not be loaded. ${error.message}`}</span>
          <button type="button" onClick={retry}>
            Try again
          </button>
        </div>
      )}
      {children}
    </div>
  );
}
