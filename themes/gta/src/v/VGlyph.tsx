import type { ReactNode } from 'react';

/** Neutral glyph for unknown names: a small diamond */
export const NEUTRAL = <path d="M12 5l7 7-7 7-7-7z" />;

// Filled 24 × 24 glyph in the text colour like the preview icons; hidden from screen readers
export function VGlyph({ name, children }: { name: string; children: ReactNode }) {
  return (
    <svg className="gta-v-icon" data-icon={name} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}
