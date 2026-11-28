import { WORDMARKS, type WordmarkName } from './wordmarks.js';

// Padding around the path in viewBox units so the theme.css outline is not clipped
const PAD = 9;

interface WordmarkProps {
  name: WordmarkName;
  /** Accessible name; without it the wordmark is decorative */
  label?: string;
  className?: string;
}

// Wordmark SVG in the text color; theme.css adds outline and shadow via .gta-wordmark
export function Wordmark({ name, label, className }: WordmarkProps) {
  const { d, box } = WORDMARKS[name];
  const [x, y, w, h] = box;
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <svg
      className={className ? `gta-wordmark ${className}` : 'gta-wordmark'}
      data-wordmark={name}
      viewBox={`${x - PAD} ${y - PAD} ${w + 2 * PAD} ${h + 2 * PAD}`}
      fill="currentColor"
      {...a11y}
    >
      <path d={d} />
    </svg>
  );
}
