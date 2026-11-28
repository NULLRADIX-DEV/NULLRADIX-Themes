// WCAG contrast from theme.css: text 4.5:1, focus rings and non-text 3:1, both styles, all accents
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(import.meta.dirname, '..', 'theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const ROOT = ":root[data-theme='gta']";
const V = ":root[data-theme='gta']:not([data-gta-style='sa'])";
const SA = ":root[data-theme='gta'][data-gta-style='sa']";
const STYLES = { v: V, sa: SA } as const;
const ACCENTS = ['blau', 'gruen', 'orange'] as const;
type Style = keyof typeof STYLES;
type Accent = (typeof ACCENTS)[number];

// ---- Reading rules ----

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

// Split a selector list at top-level commas
function splitList(list: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of list) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      out.push(norm(cur));
      cur = '';
    } else cur += ch;
  }
  out.push(norm(cur));
  return out;
}

const RULES = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, list, body]) => ({
  selectors: splitList(list!),
  decls: [...body!.matchAll(/(--[\w-]+|[a-z-]+)\s*:\s*([^;]+)/g)].map(([, prop, value]) => [prop!, value!.trim()] as const),
}));

/** Value of the property in the last rule whose selector list contains exactly this selector */
function decl(selector: string, prop: string): string {
  let found: string | undefined;
  for (const rule of RULES) {
    if (!rule.selectors.includes(norm(selector))) continue;
    for (const [p, v] of rule.decls) if (p === prop) found = v;
  }
  if (found === undefined) throw new Error(`no rule "${selector} { ${prop} }"`);
  return found;
}

// Variables of a style with accent: shared, style, accent and the shell's frame variables (--sa-*)
function varsOf(style: Style, accent: Accent): Map<string, string> {
  const root = STYLES[style];
  const scopes = [ROOT, root, `${root}[data-gta-accent='${accent}']`, `${root} .gta-${style}`];
  const vars = new Map<string, string>();
  for (const scope of scopes) {
    for (const rule of RULES) {
      if (!rule.selectors.includes(scope)) continue;
      for (const [p, v] of rule.decls) if (p.startsWith('--')) vars.set(p, v);
    }
  }
  return vars;
}

// ---- Color math ----

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

function args(inner: string): string[] {
  return splitList(inner);
}

function parse(value: string, vars: Map<string, string>): Rgba {
  const v = value.trim();
  const ref = /^var\((--[\w-]+)(?:,\s*(.+))?\)$/.exec(v);
  if (ref) {
    const next = vars.get(ref[1]!) ?? ref[2];
    if (next === undefined) throw new Error(`unknown variable ${ref[1]}`);
    return parse(next, vars);
  }
  if (v === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(v);
  if (hex) {
    const h = hex[1]!.length === 3 ? [...hex[1]!].map((c) => c + c).join('') : hex[1]!;
    const n = (i: number) => parseInt(h.slice(i, i + 2), 16);
    return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 };
  }
  const rgb = /^rgba?\((.+)\)$/.exec(v);
  if (rgb) {
    const [r, g, b, a = '1'] = rgb[1]!.split(/[\s,/]+/).filter(Boolean);
    return { r: Number(r), g: Number(g), b: Number(b), a: Number(a) };
  }
  const mix = /^color-mix\(in srgb,(.+)\)$/.exec(v);
  if (mix) {
    const [first, second] = args(mix[1]!).map((part) => {
      const m = /^(.*?)(?:\s+([\d.]+)%)?$/.exec(part)!;
      return { color: parse(m[1]!, vars), p: m[2] === undefined ? undefined : Number(m[2]) / 100 };
    });
    const p1 = first!.p ?? (second!.p === undefined ? 0.5 : 1 - second!.p);
    const p2 = second!.p ?? 1 - p1;
    const a = first!.color.a * p1 + second!.color.a * p2;
    const ch = (k: 'r' | 'g' | 'b') => (a === 0 ? 0 : (first!.color[k] * first!.color.a * p1 + second!.color[k] * second!.color.a * p2) / a);
    return { r: ch('r'), g: ch('g'), b: ch('b'), a };
  }
  throw new Error(`unreadable color: ${v}`);
}

/** Stacks colors in order; the first is the (opaque) base */
function stack(...layers: Rgba[]): Rgba {
  return layers.reduce((under, top) => ({
    r: top.r * top.a + under.r * (1 - top.a),
    g: top.g * top.a + under.g * (1 - top.a),
    b: top.b * top.a + under.b * (1 - top.a),
    a: 1,
  }));
}

function luminance({ r, g, b }: Rgba): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(fg: Rgba, bg: Rgba): number {
  const top = stack(bg, fg);
  const [hi, lo] = [luminance(top), luminance(bg)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

// ---- Backgrounds ----

// Brightest San Andreas scene spot: the sun (#fff1c4 in SaScene.tsx) under the world's brightness()
function saSceneBrightest(): Rgba {
  const factor = Number(/brightness\(([\d.]+)\)/.exec(decl(`${SA} .gta-sa-world`, 'filter'))![1]);
  const sun = parse('#fff1c4', new Map());
  return { r: sun.r * factor, g: sun.g * factor, b: sun.b * factor, a: 1 };
}

const black: Rgba = { r: 0, g: 0, b: 0, a: 1 };

function surface(style: Style, accent: Accent, token: string): Rgba {
  const vars = varsOf(style, accent);
  return stack(parse(vars.get('--gta-bg')!, vars), parse(`var(${token})`, vars));
}

// ---- Pairs ----

interface Pair {
  name: string;
  fg: string | (() => string); // color (expression) or value of a theme.css rule
  bg: (style: Style, accent: Accent) => Rgba;
  min: 4.5 | 3;
  styles: Style[];
}

const both: Style[] = ['v', 'sa'];
const onToken = (token: string) => (style: Style, accent: Accent) => surface(style, accent, token);

// San Andreas card: panel (--gta-panel) over the brightest scene spot, then the card tint
function saCard(state: 'rest' | 'hover' | 'focus') {
  return (_style: Style, accent: Accent) => {
    const vars = varsOf('sa', accent);
    const layers = [saSceneBrightest(), parse('var(--gta-panel)', vars)];
    if (state === 'hover') layers.push(parse(decl(`${SA} .db-card:is(:hover, :focus-within)`, 'background'), vars));
    if (state === 'focus') layers.push(parse(decl(`${SA} .db-card:focus-within`, 'background'), vars));
    return stack(...layers);
  };
}

function saInbox(hover: boolean) {
  return (_style: Style, accent: Accent) => {
    const vars = varsOf('sa', accent);
    const layers = [saSceneBrightest(), parse('var(--gta-panel)', vars)];
    if (hover) layers.push(parse(decl(`${SA} .inbox-row:is(:hover, :focus-within)`, 'background'), vars));
    return stack(...layers);
  };
}

// San Andreas bars over the scene: their background over the brightest scene spot
const SA_BARS = `${SA} .gta-sa-main :is(.page > .tabs, .page > .filters, .guide-nav, .dash-head .segmented, .page-head .fchip)`;
function saBar(_style: Style, accent: Accent): Rgba {
  return stack(saSceneBrightest(), parse(decl(SA_BARS, 'background'), varsOf('sa', accent)));
}

const RED_MARK = `${SA} .db-card :is(.badge.blocked, .badge.prio-high, .badge.prio-urgent)`;
const RED_MARK_ON = `${SA} .db-card:is(:hover, :focus-within) :is(.badge.blocked, .badge.prio-high, .badge.prio-urgent)`;

const PAIRS: Pair[] = [
  // Core error texts
  { name: '--blocked-fg on --blocked-bg', fg: 'var(--blocked-fg)', bg: onToken('--blocked-bg'), min: 4.5, styles: both },
  { name: '--connection-fg on --error-bg', fg: 'var(--connection-fg)', bg: onToken('--error-bg'), min: 4.5, styles: both },
  { name: '--blocked-fg on --surface', fg: 'var(--blocked-fg)', bg: onToken('--surface'), min: 4.5, styles: both },
  // Where the core uses --danger as text color, the lightened tone applies
  ...['.usage-num.crit', '.kpi-value.tone-bad', '.ladder-summary .tone-bad'].map((sel) => ({
    name: `${sel} (text in --danger) on --surface`,
    fg: () => decl(`${ROOT} ${sel}`, 'color'),
    bg: onToken('--surface'),
    min: 4.5 as const,
    styles: both,
  })),
  // White text on the red surface
  { name: 'danger button: --gta-danger-fg on --gta-danger-bg', fg: 'var(--gta-danger-fg)', bg: onToken('--gta-danger-bg'), min: 4.5, styles: ['v'] },
  { name: 'white on --gta-danger', fg: '#ffffff', bg: onToken('--gta-danger'), min: 4.5, styles: both },
  // GTA V: black focus ring on white surfaces (the surface is read from the element's rule)
  ...[
    [`${V} .gta-v-tab[aria-current='page']:focus-visible`, `${V} .gta-v-tab[aria-current='page']`],
    [`${V} .gta-v-cat[aria-pressed='true']:focus-visible`, `${V} .gta-v-cat[aria-pressed='true']`],
    [`${V} .db-card:is(:hover, :focus-within) :focus-visible`, `${V} .db-card:is(:hover, :focus-within)`],
  ].map(([ring, surface]) => ({
    name: `focus ring ${ring!.slice(V.length + 1)} on its surface`,
    fg: () => decl(ring!, 'outline-color'),
    bg: (style: Style, accent: Accent) => stack(black, parse(decl(surface!, 'background'), varsOf(style, accent))),
    min: 3 as const,
    styles: ['v'] as Style[],
  })),
  { name: 'accent focus ring on the background', fg: 'var(--gta-accent)', bg: onToken('--gta-bg'), min: 3, styles: both },
  // San Andreas: card and the My tasks list
  { name: '.card-id on the card', fg: () => decl(`${SA} .card-id`, 'color'), bg: saCard('rest'), min: 4.5, styles: ['sa'] },
  { name: '.card-id on the hover tint', fg: () => decl(`${SA} .db-card:is(:hover, :focus-within) .card-id`, 'color'), bg: saCard('hover'), min: 4.5, styles: ['sa'] },
  { name: '.card-id on the focus tint', fg: () => decl(`${SA} .db-card:is(:hover, :focus-within) .card-id`, 'color'), bg: saCard('focus'), min: 4.5, styles: ['sa'] },
  { name: 'red badge on the panel', fg: () => decl(RED_MARK, 'color'), bg: saCard('rest'), min: 4.5, styles: ['sa'] },
  { name: 'red badge on the hover tint', fg: () => decl(RED_MARK_ON, 'color'), bg: saCard('hover'), min: 4.5, styles: ['sa'] },
  { name: 'red badge on the focus tint', fg: () => decl(RED_MARK_ON, 'color'), bg: saCard('focus'), min: 4.5, styles: ['sa'] },
  { name: '.inbox-id in the list', fg: () => decl(`${SA} .inbox-id`, 'color'), bg: saInbox(false), min: 4.5, styles: ['sa'] },
  { name: 'tabs and filters over the scene', fg: 'var(--gta-tab-fg)', bg: saBar, min: 4.5, styles: ['sa'] },
  { name: 'active tab over the scene', fg: 'var(--gta-tab-on-fg)', bg: saBar, min: 4.5, styles: ['sa'] },
  { name: 'guide jump links over the scene', fg: () => decl(`${SA} .guide-nav a`, 'color'), bg: saBar, min: 4.5, styles: ['sa'] },
  { name: '.inbox-id on the hover tint', fg: () => decl(`${SA} .inbox-row:is(:hover, :focus-within) .inbox-id`, 'color'), bg: saInbox(true), min: 4.5, styles: ['sa'] },
];

describe('Color math', () => {
  it('reads hex, rgba over a base and color-mix', () => {
    const vars = new Map([['--a', '#ff0000']]);
    expect(parse('#fff', vars)).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(stack(black, parse('rgba(255, 255, 255, 0.5)', vars)).r).toBeCloseTo(127.5);
    const mixed = parse('color-mix(in srgb, var(--a) 70%, #fff)', vars);
    expect([mixed.r, mixed.g, mixed.b, mixed.a].map((n) => Math.round(n * 10) / 10)).toEqual([255, 76.5, 76.5, 1]);
    expect(parse('color-mix(in srgb, var(--a) 20%, transparent)', vars)).toMatchObject({ r: 255, g: 0, b: 0, a: 0.2 });
    expect(contrast(parse('#fff', vars), black)).toBeCloseTo(21);
    expect(contrast(parse('#777', vars), parse('#fff', vars))).toBeCloseTo(4.48, 2);
  });
});

describe('Contrast in both styles and all accents', () => {
  for (const pair of PAIRS) {
    for (const style of pair.styles) {
      for (const accent of ACCENTS) {
        it(`${style}/${accent}: ${pair.name} ≥ ${pair.min}:1`, () => {
          const vars = varsOf(style, accent);
          const fg = typeof pair.fg === 'string' ? pair.fg : pair.fg();
          const value = contrast(parse(fg, vars), pair.bg(style, accent));
          expect(value).toBeGreaterThanOrEqual(pair.min);
        });
      }
    }
  }
});

describe('Font size of IDs in San Andreas', () => {
  for (const sel of ['.card-id', '.inbox-id']) {
    it(`${sel} is at least 10.5 px`, () => {
      const size = Number(/([\d.]+)px/.exec(decl(`${SA} ${sel}`, 'font'))![1]);
      expect(size).toBeGreaterThanOrEqual(10.5);
    });
  }
});
