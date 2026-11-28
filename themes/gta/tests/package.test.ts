// Package: Vite build to dist/ with externals React and SDK, plus the theme.css layout per style
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'vite';
import theme from '../src/main.js';
import { GTA_SETTINGS } from '../src/settings.js';

const root = join(import.meta.dirname, '..');
let tmp: string;
let dist: string;

const ROOT = ":root[data-theme-mode='gta']";
const V = ":root[data-theme-mode='gta']:not([data-gta-style='sa'])";
const SA = ":root[data-theme-mode='gta'][data-gta-style='sa']";
// Section markers are CSS comments in theme.css and stay as written there
const MARKS = ['/* ==== Shared ==== */', '/* ==== GTA V ==== */', '/* ==== San Andreas ==== */'];

// Tokens every style sets; later packages may add more, but always in both styles
const TOKENS = [
  '--gta-font-ui',
  '--gta-font-title',
  '--gta-font-hud',
  '--gta-font-script',
  '--gta-bg',
  '--gta-panel',
  '--gta-panel-2',
  '--gta-line',
  '--gta-text',
  '--gta-text-dim',
  '--gta-accent',
  '--gta-accent-ink',
  '--gta-ok',
  '--gta-warn',
  '--gta-danger',
  '--gta-money',
  '--gta-c-backlog',
  '--gta-c-waiting',
  '--gta-c-in_planning',
  '--gta-c-planned',
  '--gta-c-in_progress',
  '--gta-c-blocked',
  '--gta-c-done',
  '--gta-c-not_needed',
];

const css = () => readFileSync(join(root, 'theme.css'), 'utf8');
const stripComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '');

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
  return parts.map((p) => p.trim());
}

// All rule selectors without @-rules or keyframe steps, split into their parts
function selectorParts(text: string): string[] {
  const frame = /^(from|to|\d+(\.\d+)?%)$/;
  return [...stripComments(text).matchAll(/([^{}]+)\{/g)]
    .map((m) => m[1]!.trim())
    .filter((s) => !s.startsWith('@') && !topLevel(s).every((p) => frame.test(p)))
    .flatMap(topLevel);
}

// Section between two comment lines; without an end it runs to the end of the file
function section(text: string, start: string, end?: string): string {
  const from = text.indexOf(start);
  return text.slice(from + start.length, end ? text.indexOf(end) : undefined);
}

const tokens = (text: string) => new Set([...stripComments(text).matchAll(/(--gta-[\w-]+)\s*:/g)].map((m) => m[1]!));

beforeAll(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'theme-gta-'));
  dist = join(tmp, 'dist');
  await build({ configFile: join(root, 'vite.config.ts'), logLevel: 'silent', build: { outDir: dist } });
});

afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe('GTA theme package', () => {
  it('builds main.js as ESM with a default export, without bundling React and the SDK', () => {
    const main = readFileSync(join(dist, 'main.js'), 'utf8');
    expect(main).toMatch(/export\s*\{[^}]*\bas default\b[^}]*\}|export default/);
    expect(main).not.toContain('react.transitional.element');
    expect(main).not.toContain('useSyncExternalStore');
  });

  it('puts manifest.json, theme.css, the fonts and the Claude theme next to main.js', () => {
    expect(JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8')).id).toBe('gta');
    expect(readFileSync(join(dist, 'theme.css'), 'utf8')).toBe(css());
    expect(readdirSync(join(dist, 'assets', 'fonts')).sort()).toEqual(readdirSync(join(root, 'assets', 'fonts')).sort());
    // The Claude theme ships in the package; claudeTheme means NULLRADIX needs hooks.json there
    expect(readdirSync(join(dist, 'claude', 'hooks')).sort()).toEqual(readdirSync(join(root, 'claude', 'hooks')).sort());
    expect(existsSync(join(dist, 'src'))).toBe(false);
  });

  it('the manifest describes a dark theme with a frame and no foreign domains', () => {
    const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));
    expect(manifest).toMatchObject({
      id: 'gta',
      name: 'GTA',
      author: 'NULLRADIX',
      sdkVersion: '^2.0',
      claudeTheme: true,
      colorScheme: 'dark',
      startColor: '#0b0d0f',
      permissions: { network: [] },
    });
  });

  it('ships the preview as a 640 × 320 PNG of at most 300 KB', () => {
    const manifest = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8'));
    expect(manifest.preview).toBe('assets/preview.png');
    const preview = join(dist, manifest.preview);
    expect(existsSync(preview)).toBe(true);
    const png = readFileSync(preview);
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    // Width and height sit in the IHDR chunk from byte 16
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([640, 320]);
    expect(statSync(preview).size).toBeLessThanOrEqual(300 * 1024);
  });

  it('schema and slots match in the manifest and the code', () => {
    const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));
    expect(manifest.settingsSchema).toEqual(GTA_SETTINGS);
    expect(theme.settingsSchema).toEqual(GTA_SETTINGS);
    expect(theme.id).toBe('gta');
    expect(manifest.slots).toEqual(['Shell', 'NavIcon', 'Icon', 'Progress', 'StartAnimation']);
    expect(Object.keys(theme.slots)).toEqual(manifest.slots);
  });

  it('every rule hangs off :root[data-theme-mode=\'gta\'], no @import', () => {
    const parts = selectorParts(css());
    expect(parts.length).toBeGreaterThan(0);
    expect(parts.filter((p) => !p.startsWith(ROOT))).toEqual([]);
    expect(stripComments(css())).not.toMatch(/@import/);
  });

  it('splits into fonts, shared, GTA V and San Andreas; style sections carry their prefix', () => {
    const text = css();
    const at = MARKS.map((mark) => text.indexOf(mark));
    expect(at.every((i) => i > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(text.lastIndexOf('@font-face')).toBeLessThan(at[0]!);
    const v = selectorParts(section(text, MARKS[1]!, MARKS[2]));
    const sa = selectorParts(section(text, MARKS[2]!));
    expect(v.length).toBeGreaterThan(0);
    expect(sa.length).toBeGreaterThan(0);
    expect(v.filter((p) => !p.startsWith(V))).toEqual([]);
    expect(sa.filter((p) => !p.startsWith(SA))).toEqual([]);
  });

  it('GTA V and San Andreas define the same --gta-* tokens', () => {
    const text = css();
    const v = tokens(section(text, MARKS[1]!, MARKS[2]));
    const sa = tokens(section(text, MARKS[2]!));
    for (const token of TOKENS) expect(v.has(token), token).toBe(true);
    expect([...sa].sort()).toEqual([...v].sort());
  });

  it('both styles recolor the accent for green and orange', () => {
    const text = stripComments(css());
    for (const prefix of [V, SA]) {
      for (const accent of ['gruen', 'orange']) {
        const selector = `${prefix}[data-gta-accent='${accent}']`;
        const at = text.indexOf(`${selector} {`);
        expect(at, selector).toBeGreaterThan(0);
        const body = text.slice(text.indexOf('{', at), text.indexOf('}', at));
        expect(body, selector).toMatch(/--gta-accent\s*:/);
        expect(body, selector).toMatch(/--gta-accent-ink\s*:/);
      }
    }
  });

  it('url() points only to packaged fonts (or data:), each font sits in one @font-face', () => {
    const text = stripComments(css());
    const urls = [...text.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)].map((m) => m[1]!);
    for (const url of urls.filter((u) => !u.startsWith('data:'))) {
      expect(url).toMatch(/^assets\/fonts\/[\w-]+\.woff2$/);
      expect(existsSync(join(dist, url)), url).toBe(true);
    }
    const faces = text.match(/@font-face\s*\{[^}]*\}/g) ?? [];
    const fonts = readdirSync(join(root, 'assets', 'fonts')).filter((name) => name.endsWith('.woff2'));
    expect(fonts).toHaveLength(12);
    for (const font of fonts) {
      const face = faces.filter((f) => f.includes(`url('assets/fonts/${font}')`));
      expect(face, font).toHaveLength(1);
      expect(face[0], font).toMatch(/font-display:\s*swap/);
      expect(face[0], font).toMatch(/unicode-range:\s*U\+0000-00FF/);
    }
  });

  it('the header comment names every font family, its license and every data-gta-* attribute', () => {
    const text = css();
    const head = text.match(/^(?:\s*\/\*[\s\S]*?\*\/)+/)?.[0] ?? '';
    const families = new Set([...stripComments(text).matchAll(/@font-face\s*\{[^}]*font-family:\s*'([^']+)'/g)].map((m) => m[1]!));
    expect(families.size).toBe(8);
    for (const family of families) expect(head, family).toContain(family);
    expect(head).toContain('SIL Open Font License 1.1');
    // Per the font's name table, Yellowtail is under the Apache license, not the OFL
    expect(head).toMatch(/Yellowtail[^\n]*\n?[^\n]*Apache License 2\.0/);
    expect(head).toContain('Google Fonts');
    expect(head).toContain('assets/fonts/licenses.json');
    const attributes = new Set([...text.matchAll(/data-gta-[a-z]+/g)].map((m) => m[0]));
    for (const attribute of ['data-gta-style', 'data-gta-accent', 'data-gta-radar']) attributes.add(attribute);
    for (const attribute of attributes) expect(head, attribute).toContain(attribute);
  });

  describe('Font license texts (assets/fonts/licenses.json)', () => {
    interface Licenses {
      fonts: { family: string; files: string[]; copyright: string[]; license: string }[];
      texts: Record<string, string>;
    }
    const licenses = (): Licenses => JSON.parse(readFileSync(join(dist, 'assets', 'fonts', 'licenses.json'), 'utf8'));

    it('is in the built package', () => {
      expect(existsSync(join(dist, 'assets', 'fonts', 'licenses.json'))).toBe(true);
    });

    it('every font file is in exactly one entry, with copyright and license', () => {
      const { fonts } = licenses();
      const files = readdirSync(join(root, 'assets', 'fonts')).filter((name) => name.endsWith('.woff2'));
      for (const file of files) expect(fonts.filter((f) => f.files.includes(file)), file).toHaveLength(1);
      expect(fonts.flatMap((f) => f.files).sort()).toEqual([...files].sort());
      for (const font of fonts) {
        expect(font.copyright.length, font.family).toBeGreaterThan(0);
        expect(['OFL-1.1', 'Apache-2.0'], font.family).toContain(font.license);
      }
      expect(fonts.find((f) => f.family === 'Yellowtail')?.license).toBe('Apache-2.0');
    });

    it('every listed license has its text', () => {
      const { fonts, texts } = licenses();
      for (const license of new Set(fonts.map((f) => f.license))) expect(texts[license], license).toBeTruthy();
    });

    it('OFL 1.1 complete, without the placeholder header', () => {
      const ofl = licenses().texts['OFL-1.1']!;
      expect(ofl).toContain('SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007');
      expect(ofl).toContain('PERMISSION & CONDITIONS');
      expect(ofl).not.toContain('<dates>');
      expect(ofl.length).toBeGreaterThanOrEqual(4000);
    });

    it('Apache 2.0 complete', () => {
      const apache = licenses().texts['Apache-2.0']!;
      expect(apache).toContain('Version 2.0, January 2004');
      expect(apache).toContain('TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION');
      expect(apache.length).toBeGreaterThanOrEqual(11000);
    });
  });

  it('the end of the shared section stops animations and transitions for reduced motion', () => {
    const shared = stripComments(section(css(), MARKS[0]!, MARKS[1]));
    const at = shared.lastIndexOf('@media (prefers-reduced-motion: reduce)');
    expect(at).toBeGreaterThan(0);
    const reduced = shared.slice(at);
    expect(reduced).toMatch(/animation:\s*none\s*!important/);
    expect(reduced).toMatch(/transition:\s*none\s*!important/);
    // No further rule follows in the shared section
    expect(reduced.replace(/\s+/g, ' ').trim()).toMatch(/\}\s*\}$/);
    expect(reduced.split('@media').length).toBe(2);
  });

  it('@keyframes animate only transform, opacity, filter and clip-path', () => {
    const text = stripComments(css());
    const blocks = text.match(/@keyframes [\w-]+\s*\{(?:[^{}]*\{[^}]*\})*\s*\}/g) ?? [];
    // Every @keyframes rule is captured, otherwise the test would check nothing
    expect(blocks.length).toBeGreaterThan(0);
    expect(blocks).toHaveLength(text.match(/@keyframes\s/g)!.length);
    for (const block of blocks) {
      const props = [...block.matchAll(/([\w-]+)\s*:/g)].map((m) => m[1]!);
      expect(props.filter((p) => !['transform', 'opacity', 'filter', 'clip-path'].includes(p)), block).toEqual([]);
    }
  });

  it('vite.config.ts matches the template, except that claude/ (the Claude theme) goes to dist/ too', () => {
    const template = readFileSync(join(root, '..', '_template', 'vite.config.ts'), 'utf8');
    expect(readFileSync(join(root, 'vite.config.ts'), 'utf8')).toBe(
      template.replace("['manifest.json', 'theme.css', 'assets']", "['manifest.json', 'theme.css', 'assets', 'claude']"),
    );
  });

  it('src/ imports only react, react/jsx-runtime, @nullradix/theme-sdk and relative .js paths', () => {
    const allowed = new Set(['react', 'react/jsx-runtime', '@nullradix/theme-sdk']);
    const files = readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const source = readFileSync(join(root, 'src', file), 'utf8');
      const specifiers = [...source.matchAll(/(?:^|\n)\s*(?:import|export)\s[^'";]*?from\s*['"]([^'"]+)['"]|(?:^|\n)\s*import\s*['"]([^'"]+)['"]/g)].map(
        (m) => (m[1] ?? m[2])!,
      );
      for (const spec of specifiers) {
        const ok = allowed.has(spec) || (/^\.\.?\//.test(spec) && spec.endsWith('.js'));
        expect(ok, `${file}: ${spec}`).toBe(true);
      }
    }
  });
});
