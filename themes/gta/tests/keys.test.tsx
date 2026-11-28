// @vitest-environment jsdom
// Cheats and keys: one window keydown listener, fields untouched, never preventDefault
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHEATS, cheatProgress, matchCheat, useGameKeys, type CheatId } from '../src/shared/keys.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
  vi.useRealTimers();
});

// Presses keys on target (default body); a string is single chars, a list is named keys like 'Tab'
function press(keys: string | string[], init: KeyboardEventInit = {}, target: EventTarget = document.body): KeyboardEvent[] {
  return (typeof keys === 'string' ? [...keys] : keys).map((key) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    act(() => void target.dispatchEvent(event));
    return event;
  });
}

function setup(cheats = true, keys?: Record<string, () => void>) {
  const onCheat = vi.fn<(id: CheatId) => void>();
  const hook = renderHook((props: { cheats: boolean; keys?: Record<string, () => void> }) => useGameKeys({ cheats: props.cheats, onCheat, keys: props.keys }), {
    initialProps: { cheats, keys },
  });
  return { onCheat, ...hook };
}

describe('Cheat codes', () => {
  it('knows all codes', () => {
    expect(CHEATS).toEqual({
      HESOYAM: 'money',
      TURTLE: 'money',
      AEZAKMI: 'clear',
      LAWYERUP: 'clear',
      BRINGITON: 'wanted',
      FUGITIVE: 'wanted',
    });
  });

  it('cheatProgress: longest tail that starts a code', () => {
    expect(cheatProgress('')).toBe(0);
    expect(cheatProgress('Q')).toBe(0);
    expect(cheatProgress('H')).toBe(1);
    expect(cheatProgress('XXHESO')).toBe(4);
    expect(cheatProgress('HESOYAM')).toBe(7);
    expect(cheatProgress('TURTL')).toBe(5);
    expect(cheatProgress('HESX')).toBe(0);
  });

  it('matchCheat: does the buffer end with a code?', () => {
    expect(matchCheat('QQHESOYAM')).toBe('money');
    expect(matchCheat('LAWYERUP')).toBe('clear');
    expect(matchCheat('FUGITIVE')).toBe('wanted');
    expect(matchCheat('HESOYA')).toBeNull();
    expect(matchCheat('')).toBeNull();
  });
});

describe('useGameKeys', () => {
  it('triggers every code, also in lower case, and clears the buffer afterwards', () => {
    const { onCheat } = setup();
    for (const code of Object.keys(CHEATS)) press(code.toLowerCase());
    expect(onCheat.mock.calls.map((c) => c[0])).toEqual(['money', 'money', 'clear', 'clear', 'wanted', 'wanted']);
    // 'TURTLE' ends with E; that E alone starts no new code from the old buffer
    press('HESOYA');
    press('M');
    expect(onCheat).toHaveBeenCalledTimes(7);
  });

  it('no cheats with cheats = false', () => {
    const { onCheat } = setup(false);
    press('HESOYAM');
    expect(onCheat).not.toHaveBeenCalled();
  });

  it('empties the buffer after a 3 s pause', () => {
    const { onCheat } = setup();
    press('HESO');
    act(() => vi.advanceTimersByTime(3000));
    press('YAM');
    expect(onCheat).not.toHaveBeenCalled();
    press('HESO');
    act(() => vi.advanceTimersByTime(2999));
    press('YAM');
    expect(onCheat).toHaveBeenCalledWith('money');
  });

  it('ignores fields, modifiers, non-letters and already handled events', () => {
    const { onCheat } = setup();
    const input = document.body.appendChild(document.createElement('input'));
    const area = document.body.appendChild(document.createElement('textarea'));
    const select = document.body.appendChild(document.createElement('select'));
    const editable = document.body.appendChild(document.createElement('div'));
    editable.setAttribute('contenteditable', 'true');
    const inner = editable.appendChild(document.createElement('span'));
    const textbox = document.body.appendChild(document.createElement('div'));
    textbox.setAttribute('role', 'textbox');
    for (const target of [input, area, select, editable, inner, textbox]) press('HESOYAM', {}, target);
    press('HESOYAM', { ctrlKey: true });
    press('HESOYAM', { altKey: true });
    press('HESOYAM', { metaKey: true });
    press('HESOYAM', { repeat: true });
    expect(onCheat).not.toHaveBeenCalled();
    // contenteditable="false" is not a field
    const plain = document.body.appendChild(document.createElement('div'));
    plain.setAttribute('contenteditable', 'false');
    press('HESOYAM', {}, plain);
    expect(onCheat).toHaveBeenCalledTimes(1);
    onCheat.mockClear();
    // Already handled: does not count, the code stays incomplete
    press('HESO');
    const handled = new KeyboardEvent('keydown', { key: 'Y', bubbles: true, cancelable: true });
    handled.preventDefault();
    act(() => void document.body.dispatchEvent(handled));
    press('AM');
    expect(onCheat).not.toHaveBeenCalled();
    // Non-letters interrupt nothing but do not count either
    press('HESO');
    press(['Shift', '1', 'ä', 'Enter']);
    press('YAM');
    expect(onCheat).toHaveBeenCalledTimes(1);
  });

  it('never calls preventDefault, not even for cheats and keys', () => {
    const q = vi.fn();
    setup(true, { q });
    const events = [...press('HESOYAM'), ...press('q'), ...press(['Tab', 'ArrowLeft', 'Enter'])];
    expect(events.every((event) => !event.defaultPrevented)).toBe(true);
    expect(q).toHaveBeenCalledTimes(1);
  });

  it('keys: lower-case letter → action, also with Shift held', () => {
    const q = vi.fn();
    const e = vi.fn();
    setup(true, { q, e });
    press('q');
    press('E', { shiftKey: true });
    expect(q).toHaveBeenCalledTimes(1);
    expect(e).toHaveBeenCalledTimes(1);
  });

  it('exception: letters in the middle of a cheat trigger no action', () => {
    const q = vi.fn();
    const e = vi.fn();
    setup(true, { q, e });
    press('HESOYAM'); // E at position 2
    press('AEZAKMI'); // E at position 2
    press('TURTLE'); // E at the end
    expect(e).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(3000));
    press('XE'); // no cheat start
    expect(e).toHaveBeenCalledTimes(1);
  });

  it('the exception does not apply without cheats', () => {
    const e = vi.fn();
    setup(false, { e });
    press('HESOYAM');
    expect(e).toHaveBeenCalledTimes(1);
  });

  it('rests while a core dialog is open, also with focus on a button or on body', () => {
    const q = vi.fn();
    const { onCheat } = setup(true, { q });
    const dialog = document.body.appendChild(document.createElement('div'));
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    const button = dialog.appendChild(document.createElement('button'));
    press('q', {}, button);
    press('q');
    press('HESOYAM', {}, button);
    expect(q).not.toHaveBeenCalled();
    expect(onCheat).not.toHaveBeenCalled();
    dialog.remove();
    act(() => vi.advanceTimersByTime(3000));
    press('q');
    expect(q).toHaveBeenCalledTimes(1);
  });

  it('rests with open menus, listboxes, side sheets and <dialog open>', () => {
    const q = vi.fn();
    setup(true, { q });
    const overlay = (tag: string, attrs: Record<string, string>) => {
      const el = document.createElement(tag);
      for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
      return el;
    };
    const overlays = [
      overlay('div', { role: 'menu' }),
      overlay('div', { role: 'listbox' }),
      overlay('aside', { role: 'dialog', 'aria-modal': 'false' }),
      overlay('dialog', { open: '' }),
    ];
    for (const el of overlays) {
      document.body.appendChild(el);
      press('q');
      el.remove();
    }
    expect(q).not.toHaveBeenCalled();
    // A hidden listbox and a closed <dialog> do not count
    const hidden = document.body.appendChild(document.createElement('div'));
    hidden.setAttribute('role', 'listbox');
    hidden.hidden = true;
    document.body.appendChild(document.createElement('dialog'));
    press('q');
    expect(q).toHaveBeenCalledTimes(1);
  });

  it('our own stats menu does not count as a core dialog', () => {
    const q = vi.fn();
    setup(true, { q });
    const stats = document.body.appendChild(document.createElement('div'));
    stats.setAttribute('role', 'dialog');
    stats.setAttribute('aria-modal', 'true');
    stats.dataset.gtaPart = 'stats';
    const button = stats.appendChild(document.createElement('button'));
    press('q', {}, button);
    expect(q).toHaveBeenCalledTimes(1);
  });

  it('rests while the loading screen is in the DOM', () => {
    const q = vi.fn();
    const { onCheat } = setup(true, { q });
    const boot = document.body.appendChild(document.createElement('div'));
    boot.dataset.gtaPart = 'boot';
    press('q');
    press('HESOYAM');
    expect(q).not.toHaveBeenCalled();
    expect(onCheat).not.toHaveBeenCalled();
    boot.remove();
    press('q');
    expect(q).toHaveBeenCalledTimes(1);
  });

  it('takes new options without a new listener and cleans up on unmount', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const first = vi.fn();
    const second = vi.fn();
    const { rerender, unmount } = setup(true, { q: first });
    rerender({ cheats: true, keys: { q: second } });
    press('q');
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(add.mock.calls.filter((c) => c[0] === 'keydown')).toHaveLength(1);
    unmount();
    expect(remove.mock.calls.filter((c) => c[0] === 'keydown')).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
    add.mockRestore();
    remove.mockRestore();
  });
});
