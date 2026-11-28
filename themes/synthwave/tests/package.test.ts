// Package: Vite build to dist/ with ESM main.js, manifest.json, theme.css; React and SDK external
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'vite';

const theme = join(import.meta.dirname, '..');
let tmp: string;
let dist: string;

// The 14 base values of every palette, from the handbook
const BASE = [
  '--synth-bg',
  '--synth-bg-deep',
  '--synth-surface',
  '--synth-fg',
  '--synth-muted',
  '--synth-line',
  '--synth-magenta',
  '--synth-cyan',
  '--synth-violet',
  '--synth-sun-top',
  '--synth-sun-bottom',
  '--synth-ok',
  '--synth-warn',
  '--synth-danger',
];

// Variables of a block, from the selector to the first closing brace
function variables(css: string, selector: string): Map<string, string> {
  const start = css.indexOf(selector);
  if (start < 0) return new Map();
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  return new Map([...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

// Parts of a selector list: only commas outside parentheses split
function topLevel(selector: string): string[] {
  const parts = [''];
  let depth = 0;
  for (const ch of selector) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) parts.push('');
    else parts[parts.length - 1] += ch;
  }
  return parts;
}

beforeAll(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'theme-synthwave-'));
  dist = join(tmp, 'dist');
  await build({ configFile: join(theme, 'vite.config.ts'), logLevel: 'silent', build: { outDir: dist } });
});

afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe('Synthwave theme package', () => {
  it('builds main.js as ESM with a default export, React and SDK are not bundled', () => {
    const main = readFileSync(join(dist, 'main.js'), 'utf8');
    expect(main).toMatch(/export\s*\{[^}]*\bas default\b[^}]*\}|export default/);
    expect(main).not.toContain('react.transitional.element');
    expect(main).not.toContain('useSyncExternalStore');
  });

  it('puts manifest.json and theme.css next to main.js', () => {
    expect(JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8')).id).toBe('synthwave');
    expect(readFileSync(join(dist, 'theme.css'), 'utf8')).toBe(readFileSync(join(theme, 'theme.css'), 'utf8'));
    expect(existsSync(join(dist, 'src'))).toBe(false);
  });

  it('theme.css only changes variables the light scheme knows, plus its own --synth-*', () => {
    const css = readFileSync(join(theme, 'theme.css'), 'utf8');
    const light = variables(readFileSync(join(theme, '..', '..', 'host-fixtures', 'variables.css'), 'utf8'), ':root {');
    const synth = variables(css, ":root[data-theme-mode='synthwave'] {");
    expect(synth.get('--synth-bg')).toBe('#120a24');
    expect(synth.get('--bg')).toBe('var(--synth-bg)');
    expect([...synth.keys()].filter((name) => !light.has(name) && !name.startsWith('--synth-'))).toEqual([]);
  });

  it('sets exactly the 14 base values as literal colors, everything else is derived', () => {
    const css = readFileSync(join(theme, 'theme.css'), 'utf8');
    const synth = variables(css, ":root[data-theme-mode='synthwave'] {");
    const literal = [...synth].filter(([, value]) => /^#[0-9a-f]{3,8}$/i.test(value)).map(([name]) => name);
    expect(literal.sort()).toEqual([...BASE].sort());
  });

  it('applies only in the Synthwave scheme: every rule hangs on :root[data-theme-mode=\'synthwave\'], no @import, url() only for bundled fonts', () => {
    const css = readFileSync(join(theme, 'theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const frame = /^(from|to|\d+%)$/;
    const selectors = [...css.matchAll(/([^{}]+)\{/g)]
      .map((m) => m[1]!.trim())
      .filter((s) => !s.startsWith('@') && !topLevel(s).every((p) => frame.test(p.trim())));
    const parts = selectors.flatMap((s) => topLevel(s).map((p) => p.trim()));
    expect(parts.length).toBeGreaterThan(0);
    expect(parts.filter((p) => !p.startsWith(":root[data-theme-mode='synthwave']"))).toEqual([]);
    expect(css).not.toMatch(/@import/);
    // Only relative url values, pointing to files in the built package
    const urls = [...css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)].map((m) => m[1]!);
    expect(urls).toHaveLength(5);
    for (const url of urls) {
      expect(url).toMatch(/^assets\/fonts\/[\w-]+\.woff2$/);
      expect(existsSync(join(dist, url)), url).toBe(true);
    }
  });

  it('the fonts are under 150 KB together, the header comment names fonts and license', () => {
    const fonts = join(theme, 'assets', 'fonts');
    const total = readdirSync(fonts).reduce((sum, file) => sum + statSync(join(fonts, file)).size, 0);
    expect(total).toBeLessThan(150 * 1024);
    const head = readFileSync(join(theme, 'theme.css'), 'utf8').match(/^(?:\s*\/\*[\s\S]*?\*\/)+/)?.[0] ?? '';
    for (const text of ['SIL Open Font License', 'Orbitron', 'Exo 2', 'Mr Dafoe']) expect(head, text).toContain(text);
  });

  it('body text does not glow: no rule sets text-shadow on body', () => {
    const css = readFileSync(join(theme, 'theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    const body = rules.filter(([, sel]) => topLevel(sel!).some((p) => /(^|\s)body(\s*$|[\s.:[])/.test(p.trim())));
    expect(body.filter(([, , decl]) => /text-shadow/.test(decl!)).map(([, sel]) => sel!.trim())).toEqual([]);
  });

  it('every palette except Outrun sets exactly the 14 base values', () => {
    const css = readFileSync(join(theme, 'theme.css'), 'utf8');
    for (const palette of ['miami', 'nightcall']) {
      const block = variables(css, `:root[data-theme-mode='synthwave'][data-synth-palette='${palette}'] {`);
      expect([...block.keys()].sort(), palette).toEqual([...BASE].sort());
      expect([...block.values()].every((value) => /^#[0-9a-f]{6}$/i.test(value)), palette).toBe(true);
    }
  });

  it('the glow levels set --synth-glow, the base block offers glow shadows', () => {
    const css = readFileSync(join(theme, 'theme.css'), 'utf8');
    expect(variables(css, ":root[data-theme-mode='synthwave'][data-synth-glow='low'] {").get('--synth-glow')).toBe('0.45');
    expect(variables(css, ":root[data-theme-mode='synthwave'][data-synth-glow='high'] {").get('--synth-glow')).toBe('1.7');
    const synth = variables(css, ":root[data-theme-mode='synthwave'] {");
    expect(synth.get('--synth-glow')).toBe('1');
    expect(synth.get('--synth-glow-magenta')).toContain('var(--synth-glow)');
    expect(synth.get('--synth-glow-cyan')).toContain('var(--synth-glow)');
  });

  it('requires SDK 2.0 and is a dark theme', () => {
    const manifest = JSON.parse(readFileSync(join(theme, 'manifest.json'), 'utf8'));
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(manifest.sdkVersion).toBe('^2.0');
    expect(manifest.colorScheme).toBe('dark');
  });

  it('names the preview image in the manifest, a PNG under 300 KB in the built package', () => {
    const manifest = JSON.parse(readFileSync(join(theme, 'manifest.json'), 'utf8'));
    expect(manifest.preview).toBe('assets/preview.png');
    const preview = join(dist, manifest.preview);
    expect(existsSync(preview)).toBe(true);
    expect(readFileSync(preview).subarray(1, 4).toString()).toBe('PNG');
    expect(statSync(preview).size).toBeLessThan(300 * 1024);
  });

  it('the theme.css header comment describes every data-synth-* attribute', () => {
    const css = readFileSync(join(theme, 'theme.css'), 'utf8');
    const head = css.match(/^(?:\s*\/\*[\s\S]*?\*\/)+/)?.[0] ?? '';
    const attributes = new Set([...css.matchAll(/data-synth-[a-z]+/g)].map((m) => m[0]));
    for (const attribute of attributes) expect(head, attribute).toContain(attribute);
  });

  it('registers exactly the slots in the manifest that main.tsx provides', () => {
    const manifest = JSON.parse(readFileSync(join(theme, 'manifest.json'), 'utf8'));
    expect(manifest.slots).toEqual(['Shell', 'NavIcon', 'Icon', 'Progress', 'StartAnimation']);
  });

  it('the laser bar flashes once at 100 % and stays still with reduced motion', () => {
    const css = readFileSync(join(theme, 'theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css).toMatch(/@keyframes synth-flash\b/);
    expect(css).toMatch(/\[data-complete\][^{]*\{[^}]*animation:[^;]*synth-flash[^;]*\b1\b/);
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toMatch(/synth-progress\[data-complete\][^{]*\{[^}]*animation: none/);
  });

  it('sets its own neon color for every board status via --synth-status', () => {
    const css = readFileSync(join(theme, 'theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const status of ['backlog', 'in-planning', 'planned', 'in-progress', 'blocked', 'done', 'not-needed']) {
      const rule = new RegExp(`\\[data-status='${status}'\\][^{]*\\{[^}]*--synth-status:`);
      expect(css, status).toMatch(rule);
    }
  });

  it('In progress pulses, Blocked flickers, both stay still with reduced motion', () => {
    const css = readFileSync(join(theme, 'theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css).toMatch(/@keyframes synth-pulse\b/);
    expect(css).toMatch(/@keyframes synth-flicker\b/);
    expect(css).toMatch(/\[data-status='in-progress'\][^{]*\{[^}]*animation:[^;]*synth-pulse/);
    expect(css).toMatch(/\[data-status='blocked'\][^{]*\{[^}]*animation:[^;]*synth-flicker/);
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toMatch(/synth-pulse|in-progress/);
    expect(reduced).toMatch(/\[data-status='in-progress'\][^{]*\{[^}]*animation: none/);
    expect(reduced).toMatch(/\[data-status='blocked'\][^{]*\{[^}]*animation: none/);
  });

  it('styles buttons, fields and dialogs, focus has an outline instead of just a glow', () => {
    const css = readFileSync(join(theme, 'theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const selectors = [...css.matchAll(/([^{}]+)\{/g)].map((m) => m[1]!.trim());
    for (const part of ['button', 'input', "[data-slot='Dialog']"]) {
      expect(selectors.some((s) => s.includes(part)), part).toBe(true);
    }
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    expect(rules.some(([, sel, decl]) => sel!.includes(':focus-visible') && /(^|[\s;])outline\s*:/.test(decl!))).toBe(true);
  });

  it('buttons have the laser sweep, which stays still with reduced motion; no backdrop-filter', () => {
    const css = readFileSync(join(theme, 'theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css).toMatch(/@keyframes synth-sweep\b/);
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toMatch(/\.btn[^{]*::after[^{]*\{[^}]*animation: none/);
    expect(css).not.toContain('backdrop-filter');
  });

  it('VHS: the layer does not catch clicks, glitch and flicker stay still with reduced motion', () => {
    const css = readFileSync(join(theme, 'theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css).toMatch(/\[data-synth-vhs='on'\] \.synth-screen::after\s*\{[^}]*pointer-events: none/);
    expect(css).toMatch(/@keyframes synth-tracking\b/);
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toMatch(/synth-tracking[^{]*\{[^}]*animation: none/);
    expect(reduced).toMatch(/\.synth-screen::after[^{]*\{[^}]*animation: none/);
  });

  it('no @keyframes rule animates box-shadow, width, height, top or left', () => {
    const css = readFileSync(join(theme, 'theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const block of css.match(/@keyframes [\w-]+\s*\{(?:[^{}]*\{[^}]*\})*\s*\}/g) ?? []) {
      expect(block).not.toMatch(/(?:^|[\s;{])(?:box-shadow|width|height|top|left)\s*:/);
    }
  });
});
