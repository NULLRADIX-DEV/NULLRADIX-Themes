// Shared checks for the shell's keyboard shortcuts 1–9 and Esc

/** Is the user typing in a field? Then the keys belong to the field */
export function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target.matches('input, textarea, select');
}

/** Is a dialog, open menu or listbox, like search, over the page or around the target? */
export function isOverlayOpen(target: EventTarget | null): boolean {
  if (target instanceof Element && target.closest('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]')) return true;
  return document.querySelector('dialog[open], [aria-modal="true"]') !== null;
}

/** A key press the shell may handle as a shortcut */
export function isShortcut(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return false;
  return !isEditable(event.target) && !isOverlayOpen(event.target);
}
