// Title screen: logo and main menu as big Minecraft buttons; arrows move, Enter opens, Esc closes
import { NavLink, useNav, useOpenSearch, useShellParts } from '@nullradix/theme-sdk';
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { McText } from './BitmapText.js';
import { useResourceUrl } from './context.js';
import { LOGO } from './resources.js';
import { useSound } from './useSound.js';

export function TitleMenu({ onClose, sound = false }: { onClose: (focusMenuButton: boolean) => void; sound?: boolean }) {
  const menu = useRef<HTMLDivElement>(null);
  const nav = useNav();
  const openSearch = useOpenSearch();
  const hasSearch = useShellParts().search !== null;
  const logo = useResourceUrl(LOGO);
  const play = useSound();

  // On open, focus the first item and play the menu sound if the user opened it
  useEffect(() => {
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    if (sound) play('menuOpen');
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    const index = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose(true);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      items[(index + step + items.length) % items.length]?.focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      items[event.key === 'Home' ? 0 : items.length - 1]?.focus();
    }
  };

  return (
    <div className="mc-title-screen">
      <div className="mc-title-logo">
        {logo ? <img className="mc-title-logo-image" src={logo} alt="" draggable={false} /> : null}
        <McText className="mc-title-edition">NULLRADIX</McText>
      </div>
      <div ref={menu} className="mc-title-menu" role="menu" aria-label="Main menu" onKeyDown={onKeyDown}>
        {nav.map((item) => (
          <NavLink key={item.id} id={item.id} role="menuitem" className="mc-button mc-button--wide" onClick={() => onClose(false)}>
            {() => <McText>{item.label}</McText>}
          </NavLink>
        ))}
        {hasSearch ? (
          <button
            type="button"
            role="menuitem"
            className="mc-button mc-button--wide"
            onClick={() => {
              onClose(false);
              openSearch();
            }}
          >
            <McText>Search…</McText>
          </button>
        ) : null}
      </div>
    </div>
  );
}
