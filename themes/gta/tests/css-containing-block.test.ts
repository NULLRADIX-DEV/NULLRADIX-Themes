// No lasting containing block on core content wrappers or core popups land inside; data-dead is ok
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(import.meta.dirname, '..', 'theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

// Wrappers of core content: shell root and frame, content areas, board switcher and its ancestors
const SHELLS = [
  /\.gta-frame(?![\w-])/,
  /\.gta-(sa|v)(?![\w-])/,
  /\.gta-(sa|v)-frame(?![\w-])/,
  /\.gta-(sa|v)-main(?![\w-])/,
  /\.gta-sa-(side|menu|logo)(?![\w-])/,
  /\.gta-v-(top|hud|who)(?![\w-])/,
];
const SWITCHER = /\.gta-(sa|v)-board(?![\w-])/;
const SWITCHER_ROOT = /\.(proj|board-picker)(?![\w-])/;
const PROPS =
  /(?:^|;)\s*(transform|rotate|translate|scale|filter|backdrop-filter|perspective|contain|container-type|content-visibility|will-change)\s*:\s*([^;]+)/g;

// Split a selector list at top-level commas, not inside :is, :not or :has
function splitList(list: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of list) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

// Last compound of the selector, the element the rule applies to; top-level combinators only
function subject(selector: string): string {
  let depth = 0;
  let start = 0;
  for (let i = 0; i < selector.length; i++) {
    const ch = selector[i];
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (depth === 0 && /[\s>+~]/.test(ch)) start = i + 1;
  }
  return selector.slice(start);
}

function wrapsCore(selector: string): boolean {
  const last = subject(selector);
  if (SHELLS.some((re) => re.test(last)) || SWITCHER.test(last)) return true;
  return SWITCHER.test(selector) && SWITCHER_ROOT.test(last);
}

function offenders(): string[] {
  const found: string[] = [];
  for (const [, list, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    // Initial values create no containing block
    const props = [...body.matchAll(PROPS)].filter(([, , value]) => !['none', 'normal', 'visible', 'auto'].includes(value.trim()));
    if (props.length === 0) continue;
    for (const selector of splitList(list)) {
      if (selector.includes('[data-dead]') || !wrapsCore(selector)) continue;
      found.push(`${selector} { ${props.map(([, p, v]) => `${p}: ${v.trim()}`).join('; ')} }`);
    }
  }
  return found;
}

describe('Containing blocks of wrappers around core content', () => {
  it('recognizes the wrappers', () => {
    expect(wrapsCore(":root[data-theme-mode='gta'][data-gta-style='sa'] .gta-sa-board")).toBe(true);
    expect(wrapsCore(":root[data-theme-mode='gta'] .gta-v-board .proj")).toBe(true);
    expect(wrapsCore(":root[data-theme-mode='gta'] .gta-sa-main")).toBe(true);
    expect(wrapsCore(":root[data-theme-mode='gta'] .gta-sa-board .bp-field")).toBe(false);
    expect(wrapsCore(":root[data-theme-mode='gta'] .gta-sa-main .db-card")).toBe(false);
  });

  it('no wrapper permanently becomes a containing block', () => {
    expect(offenders()).toEqual([]);
  });
});
