// Cheats and keys via a window keydown listener that never prevents or stops events
import { useEffect, useRef } from 'react';

export type CheatId = 'money' | 'clear' | 'wanted';

export const CHEATS: Record<string, CheatId> = {
  HESOYAM: 'money',
  TURTLE: 'money',
  AEZAKMI: 'clear',
  LAWYERUP: 'clear',
  BRINGITON: 'wanted',
  FUGITIVE: 'wanted',
};

const CODES = Object.keys(CHEATS);
const BUFFER = 12;
const PAUSE_MS = 3000;
const FIELDS = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]';
// Open core layers where letters rest (dialogs, sheets, menus, listboxes); our stats menu keeps Q/E
const OVERLAYS =
  ':is([role="dialog"], [role="alertdialog"], [aria-modal="true"], dialog[open], [role="menu"], [role="listbox"]):not([hidden], [data-gta-part="stats"])';
// Loading screen: skipping it with a letter must not switch the tab as well
const BOOT = '[data-gta-part="boot"]';

// Checks the whole document, not just the key target, since focus may be on body
function busy(): boolean {
  return document.querySelector(`${OVERLAYS}, ${BOOT}`) !== null;
}

/** Length of the longest tail of buffer that starts a cheat code */
export function cheatProgress(buffer: string): number {
  for (let length = Math.min(buffer.length, BUFFER); length > 0; length--) {
    const tail = buffer.slice(-length);
    if (CODES.some((code) => code.startsWith(tail))) return length;
  }
  return 0;
}

/** Does buffer end with a cheat code? */
export function matchCheat(buffer: string): CheatId | null {
  const code = CODES.find((c) => buffer.endsWith(c));
  return code ? CHEATS[code]! : null;
}

// Single letters outside fields, overlays and boot; no repeats, or a held E races through the nav
function letterOf(event: KeyboardEvent): string | null {
  if (event.defaultPrevented || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return null;
  if (!/^[a-z]$/i.test(event.key)) return null;
  if (event.target instanceof Element && event.target.closest(FIELDS)) return null;
  if (busy()) return null;
  return event.key.toUpperCase();
}

export function useGameKeys(options: { cheats: boolean; onCheat(id: CheatId): void; keys?: Record<string, () => void> }): void {
  // Always the latest options without re-registering the listener
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });

  useEffect(() => {
    let buffer = '';
    let pause: ReturnType<typeof setTimeout> | undefined;

    const onKeyDown = (event: KeyboardEvent) => {
      const letter = letterOf(event);
      if (!letter) return;
      const { cheats, onCheat, keys } = latest.current;
      buffer = (buffer + letter).slice(-BUFFER);
      clearTimeout(pause);
      pause = setTimeout(() => (buffer = ''), PAUSE_MS);

      const cheat = cheats ? matchCheat(buffer) : null;
      if (cheat) {
        buffer = '';
        onCheat(cheat);
        return;
      }
      // Mid-cheat (HESOYAM, AEZAKMI, TURTLE …) the same letters trigger no action
      if (cheats && cheatProgress(buffer) >= 2) return;
      keys?.[letter.toLowerCase()]?.();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      clearTimeout(pause);
    };
  }, []);
}
