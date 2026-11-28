// Shell slot as Minecraft title screen: panorama, host header, page panel, hotbar; Esc opens the menu
import { BoardSwitcher, ConnectionStatus, Outlet, SearchButton, UsageMeter, useNav, type ShellProps } from '@nullradix/theme-sdk';
import { useEffect, useRef, useState } from 'react';
import { McText } from './BitmapText.js';
import { ResourcesProvider } from './context.js';
import { Hotbar } from './Hotbar.js';
import { LoadingGate } from './LoadingGate.js';
import { McButton } from './McButton.js';
import { Panorama } from './Panorama.js';
import { TitleMenu } from './TitleMenu.js';
import { isShortcut } from './keys.js';
import { useMinecraftResources } from './resources.js';

export function MinecraftShell({ parts }: ShellProps) {
  const resources = useMinecraftResources();
  const active = useNav().find((item) => item.active);
  // Without an open page the shell shows the title screen
  const [menuOpen, setMenuOpen] = useState(!active);
  // Open sound only when the user opens the menu, not for the page-less title screen
  const [menuSound, setMenuSound] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const title = active?.label ?? 'NULLRADIX';

  // Changing the target closes the menu
  useEffect(() => setMenuOpen(!active), [active?.id]);

  // Esc outside fields and dialogs opens the title menu like in game
  useEffect(() => {
    if (menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !isShortcut(event)) return;
      event.preventDefault();
      openMenu();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const openMenu = () => {
    setMenuSound(true);
    setMenuOpen(true);
  };

  const closeMenu =(focusMenuButton: boolean) => {
    setMenuOpen(false);
    if (focusMenuButton) menuButton.current?.focus();
  };

  return (
    <ResourcesProvider urls={resources.urls} soundUrls={resources.soundUrls}>
      <LoadingGate resources={resources}>
        <Panorama />
        <header className="mc-header">
          <McButton
            ref={menuButton}
            className="mc-menu-button"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => (menuOpen ? closeMenu(false) : openMenu())}
          >
            Menu
          </McButton>
          <McText className="mc-header-title">NULLRADIX</McText>
          <div className="mc-header-parts">
            <SearchButton />
            <BoardSwitcher />
            <UsageMeter />
            <ConnectionStatus />
          </div>
        </header>
        {menuOpen && <TitleMenu onClose={closeMenu} sound={menuSound} />}
        {/* Stays mounted while the menu is open so the page keeps its state */}
        <section className="mc-panel" aria-label={title} hidden={menuOpen}>
          <h2 className="mc-panel-title">
            <McText>{title}</McText>
          </h2>
          {parts.connection}
          <div className="mc-panel-body">
            <Outlet />
          </div>
        </section>
        <Hotbar />
      </LoadingGate>
    </ResourcesProvider>
  );
}
