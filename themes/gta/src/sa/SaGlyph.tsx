import type { ReactNode } from 'react';

/** Neutral glyph for unknown names: a small square like a blip */
export const NEUTRAL = <rect x="7" y="7" width="10" height="10" />;

// Solid 24 × 24 glyph in currentColor; theme.css adds the black HUD outline
export function SaGlyph({ name, children }: { name: string; children: ReactNode }) {
  return (
    <svg className="gta-sa-icon" data-icon={name} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}
