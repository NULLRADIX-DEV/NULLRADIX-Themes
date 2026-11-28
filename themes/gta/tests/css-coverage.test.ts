// Both styles give the main host parts their own look; tests/host-selectors checks the host list
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..');
const css = () => readFileSync(join(root, 'theme.css'), 'utf8');

const stripComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '');
const norm = (text: string) => text.replace(/"/g, "'").replace(/\s+/g, ' ').trim();
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Parts of a selector list; only commas outside of brackets split
function topLevel(selector: string): string[] {
  const parts = [''];
  let depth = 0;
  for (const ch of selector) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) parts.push('');
    else parts[parts.length - 1] += ch;
  }
  return parts.map(norm);
}

// An ancestor before the match (a combinator outside brackets) means the rule styles a special case
function nested(prefix: string): boolean {
  let depth = 0;
  for (const ch of prefix) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if (depth === 0 && /[\s>+~]/.test(ch)) return true;
  }
  return false;
}

// A rule starts with the selector (also in :is()), not as part of a longer name or under a parent
function covered(rules: string[], selector: string): boolean {
  const pattern = new RegExp(`(^|[\\s,(])${escape(norm(selector))}(?![\\w-])`, 'g');
  return rules.some((rule) => [...rule.matchAll(pattern)].some((m) => !nested(rule.slice(0, m.index + m[1]!.length))));
}

// Selectors of the section of one style only, without its prefix
const STYLE_PREFIX = { v: ":root[data-theme-mode='gta']:not([data-gta-style='sa'])", sa: ":root[data-theme-mode='gta'][data-gta-style='sa']" };
function styleSelectors(text: string, style: keyof typeof STYLE_PREFIX): string[] {
  const prefix = STYLE_PREFIX[style];
  return [...stripComments(text).matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((m) => m[2]!.trim() !== '')
    .flatMap((m) => topLevel(m[1]!))
    .filter((s) => s.startsWith(prefix) && !s.startsWith(`${prefix}[`))
    .map((s) => s.slice(prefix.length).trim());
}

// Board, ticket panel, inbox, dashboard, sessions and questions get a look of their own per style
const PER_STYLE = [
  '.db-column .column-head', '.column-head .count', '.db-card', '.db-card:is(:hover, :focus-within)', '.card-id',
  '.card-title', '.card-steps-bar', '.card-waiting', '.db-title', ".db-tablist [role='tab'].active", '.inbox-row',
  '.badge.inbox-badge', '.kpi-value', '.dash-card', '.todo-head', '.session-row', '.tx-tool', '.qx-row', '.qx-option',
  '.qx-option.on',
];

// Inbox kinds and their colors in theme.css; tests/host-selectors compares the kinds with the host
const inboxKinds = ['question', 'accept', 'merge', 'setup', 'blocked', 'planning', 'note'];
function kindColor(text: string, kind: string, prefix = ''): string | undefined {
  const rule = stripComments(text).match(new RegExp(`${escape(prefix)}\\s*\\.inbox-row\\.kind-${kind}(?![\\w-])[^{]*\\{([^}]*)\\}`));
  return rule?.[1]!.match(/--inbox-color:\s*([^;]+)/)?.[1]!.trim();
}

// Color of a kind in a style: style rule before the shared one, tokens from the style's first block
function kindValue(text: string, kind: string, style: keyof typeof STYLE_PREFIX): string | undefined {
  const prefix = STYLE_PREFIX[style];
  const tokens = stripComments(text).match(new RegExp(`${escape(prefix)}\\s*\\{([^}]*)\\}`))![1]!;
  const color = kindColor(text, kind, prefix) ?? kindColor(text, kind);
  const name = color?.match(/^var\((--gta-[\w-]+)\)$/)?.[1];
  return name ? tokens.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1]!.trim().toLowerCase() : color;
}

describe('looks per style in theme.css', () => {
  it.each((['v', 'sa'] as const).flatMap((style) => PER_STYLE.map((selector) => ({ style, selector }))))('style $style styles $selector', ({ style, selector }) => {
    expect(covered(styleSelectors(css(), style), selector)).toBe(true);
  });

  it('every inbox kind has a color that differs from the others in each style', () => {
    const text = css();
    for (const kind of inboxKinds) expect(kindColor(text, kind), kind).toMatch(/^var\(--gta-/);
    for (const style of ['v', 'sa'] as const) {
      const colors = inboxKinds.map((kind) => kindValue(text, kind, style));
      for (const color of colors) expect(color, style).toMatch(/^#[0-9a-f]{6}$/);
      expect(new Set(colors).size, `${style}: ${colors.join(', ')}`).toBe(inboxKinds.length);
    }
  });

  it('reads the sections of the styles apart', () => {
    const text = ":root[data-theme-mode='gta']:not([data-gta-style='sa']) .a { color: red; } :root[data-theme-mode='gta'][data-gta-style='sa'] .b { color: red; } :root[data-theme-mode='gta'] .c { color: red; }";
    expect(styleSelectors(text, 'v')).toEqual(['.a']);
    expect(styleSelectors(text, 'sa')).toEqual(['.b']);
  });

  it('tells missing selectors from ones that only start a longer name or sit under an ancestor', () => {
    expect(covered(['.btn.primary:hover'], '.btn.primary')).toBe(true);
    expect(covered([':is(.qx-filter, .segmented button).on'], '.qx-filter')).toBe(true);
    expect(covered(['.btn-group'], '.btn')).toBe(false);
    expect(covered(['.db-composer-box input:focus'], 'input')).toBe(false);
    expect(covered(['.gta-v kbd'], 'kbd')).toBe(false);
  });
});
