import { useEffect, useRef } from 'react';
import { NavLink, useNav } from '@nullradix/theme-sdk';

// Pause-menu tab row with red badges; scrolls sideways when narrow, keeping the active tab in view
export function VTabs() {
  const items = useNav();
  const ref = useRef<HTMLElement>(null);
  const active = items.find((item) => item.active)?.id;

  useEffect(() => {
    const tab = ref.current?.querySelector<HTMLElement>('[aria-current="page"]');
    tab?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [active]);

  return (
    <nav ref={ref} className="gta-v-tabs" aria-label="Main navigation">
      {items.map((entry) => (
        <NavLink key={entry.id} id={entry.id} className="gta-v-tab">
          {(item) => (
            <>
              <span className="gta-v-tab-label">{item.label}</span>
              {item.badge ? <b className="gta-v-badge">{item.badge}</b> : null}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
