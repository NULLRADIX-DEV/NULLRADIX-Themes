// 9-slot hotbar as main navigation: click, keys 1–9 and mouse wheel switch pages like items in game
import { NavLink, useNav, useNavigate, type NavItem } from '@nullradix/theme-sdk';
import { useEffect, useRef } from 'react';
import { McText } from './BitmapText.js';
import { NavIcon } from './NavIcon.js';
import { isShortcut } from './keys.js';
import { useSound } from './useSound.js';

/** Minimum gap between two mouse-wheel switches (touchpads fire many small events) */
const WHEEL_PAUSE_MS = 150;

export function Hotbar() {
  const nav = useNav();
  const navigate = useNavigate();
  const bar = useRef<HTMLElement>(null);
  const play = useSound();

  // Switching slots plays a sound like in game; the already active slot stays silent
  const select = (item: NavItem) => {
    if (!item.active) play('hotbar');
    navigate(item.href);
  };

  // Keys 1–9 pick the slot, except while typing, with Ctrl/Alt or over a dialog
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!/^[1-9]$/.test(event.key) || !isShortcut(event)) return;
      const item = nav[Number(event.key) - 1];
      if (!item) return;
      event.preventDefault();
      select(item);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [nav, navigate, play]);

  // Wheel over the hotbar: down = next slot, up = previous, wrapping around; the page doesn't scroll
  useEffect(() => {
    const element = bar.current;
    if (!element || nav.length === 0) return;
    let last = 0;
    const onWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      event.preventDefault();
      const now = Date.now();
      if (now - last < WHEEL_PAUSE_MS) return;
      last = now;
      const step = event.deltaY > 0 ? 1 : -1;
      const index = nav.findIndex((item) => item.active);
      const from = index === -1 ? (step > 0 ? -1 : nav.length) : index;
      select(nav[(from + step + nav.length) % nav.length]);
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [nav, navigate, play]);

  return (
    <nav ref={bar} className="mc-hotbar" aria-label="Main navigation">
      {nav.map((item) => (
        <NavLink key={item.id} id={item.id} className={`mc-hotbar-slot${item.active ? ' mc-hotbar-slot--selected' : ''}`}
          onClick={() => {
            if (!item.active) play('hotbar');
          }}
        >
          {() => (
            <>
              <NavIcon name={item.id} />
              {item.badge ? <span className="mc-hotbar-count">{item.badge}</span> : null}
              <span className="mc-hotbar-label">
                <McText>{item.label}</McText>
              </span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
