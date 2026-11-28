import { useEffect, type ReactNode } from 'react';
import type { ShellProps } from '@nullradix/theme-sdk';
import { GameProvider, useGame } from './data/GameContext.js';
import { SaShell } from './sa/SaShell.js';
import { rememberBoot, rememberStyle, useGtaSettings, useRootAttributes } from './settings.js';
import { VShell } from './v/VShell.js';

// Frame of the active style (remembered one while loading); the GameProvider above survives a switch
function Frame({ content }: { content: ReactNode }) {
  return useGame().style === 'sa' ? <SaShell content={content} /> : <VShell content={content} />;
}

// GTA shell: game state plus style frame; settings go to <html> as data-gta-*, nav comes from useNav()
export function GtaShell({ pid, content }: ShellProps) {
  const settings = useGtaSettings();
  useRootAttributes(settings);

  // Remember only after loading, otherwise the defaults would overwrite the remembered style
  useEffect(() => {
    if (settings.loading) return;
    rememberStyle(settings.style);
    rememberBoot(settings.boot);
  }, [settings.loading, settings.style, settings.boot]);

  return (
    <GameProvider pid={pid}>
      <Frame content={content} />
    </GameProvider>
  );
}
