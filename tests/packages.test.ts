// Mirrors the harness package rules; the CLI pack in `npm run build` stays the authority
import { existsSync, lstatSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'vite';

const root = join(import.meta.dirname, '..');
const themesDir = join(root, 'themes');
const BUILTIN = ['nullradix', 'system', 'light', 'dark'];
const MAX_TEXT = 1000;
const MAX_VERSION = 100;
const MAX_SETTINGS = 50;
const MAX_KEY = 40;
const MAX_ENTRIES = 500;
const MAX_ENTRY_PATH = 512;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_PACKAGE_BYTES = 20 * 1024 * 1024;
const U64 = (1n << 64n) - 1n;
const EXTENSIONS = ['css', 'js', 'mjs', 'json', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'avif', 'ico', 'woff', 'woff2', 'ttf', 'otf', 'mp3', 'ogg', 'wav'];
const CLAUDE_EXTENSIONS = ['ts', 'tsx'];
const PREVIEW = ['png', 'jpg', 'jpeg', 'webp', 'svg'];
const LOADING_FUNCTIONS = ['image-set', 'image', 'src', 'element', 'cross-fade'];
const OLD_SDKS = ['1.0.0', '1.1.0', '1.2.0'];
const GERMAN = /[äöüÄÖÜß]|\b(und|oder|mit|für|nicht|der|die|das|Farbe|Einstellung)\b/;

type Json = Record<string, unknown>;
const read = (path: string) => readFileSync(path, 'utf8');
const readJson = (path: string) => JSON.parse(read(path)) as Json;
const chars = (text: string) => [...text].length;
const blank = (text: string) => text.trim() === '';
const extension = (path: string) => (path.includes('.') ? path.split('/').pop()!.split('.').pop()!.toLowerCase() : '');

// Semver like the Rust crate: no leading zeros, u64 numbers, optional pre-release and build
function validSemver(text: string): boolean {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$/.exec(text);
  if (!match) return false;
  const numeric = [match[1]!, match[2]!, match[3]!];
  if (numeric.some((part) => (part.length > 1 && part.startsWith('0')) || BigInt(part) > U64)) return false;
  const pre = match[4]?.split('.') ?? [];
  if (pre.some((id) => id === '' || (/^\d+$/.test(id) && id.length > 1 && id.startsWith('0')))) return false;
  return (match[5]?.split('.') ?? []).every((id) => id !== '');
}

// Does a caret range such as `^2.0` accept this version? Enough for the ranges themes use
function caretAccepts(range: string, version: string): boolean {
  const [major = 0, minor = 0] = range.replace('^', '').split('.').map(Number);
  const [vMajor = 0, vMinor = 0] = version.split('.').map(Number);
  return vMajor === major && vMinor >= minor;
}

// Harness check_entry_path: relative, plain names, no backslash, colon, trailing dot or space
function entryPathProblem(path: string): string | null {
  const trimmed = path.endsWith('/') ? path.slice(0, -1) : path;
  if (trimmed === '' || trimmed.length > MAX_ENTRY_PATH || trimmed.startsWith('/')) return 'path';
  if (/[\\:]/.test(trimmed) || [...trimmed].some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)) return 'characters';
  const bad = trimmed.split('/').find((segment) => segment === '' || /[. ]$/.test(segment));
  return bad === undefined ? null : `segment ${JSON.stringify(bad)}`;
}

// Style text without comments and strings, so the scan sees code only
const stripCssLiterals = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/"(?:[^"\n]|\\.)*"|'(?:[^'\n]|\\.)*'/g, '""');

// Names of file-loading functions in the style text, as in the CLI: the name or a `-name` suffix
function loadingFunctions(css: string): string[] {
  const names = [...stripCssLiterals(css).matchAll(/([\w-]+)\s*\(/g)].map((match) => match[1]!.toLowerCase());
  return names.filter((name) => LOADING_FUNCTIONS.some((banned) => name === banned || name.endsWith(`-${banned}`)));
}

// What the build packs: the source folder of a CSS-only theme, the Vite output of a code theme
function listFiles(dir: string, base = dir): { path: string; size: number; link: boolean }[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    const path = full.slice(base.length + 1).split('\\').join('/');
    if (entry.isDirectory()) return listFiles(full, base);
    return [{ path, size: statSync(full).size, link: lstatSync(full).isSymbolicLink() }];
  });
}

const ids = readdirSync(themesDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !/^[._]/.test(entry.name) && existsSync(join(themesDir, entry.name, 'manifest.json')))
  .map((entry) => entry.name)
  .sort();

const hasCode = (id: string) => existsSync(join(themesDir, id, 'src', 'main.tsx'));

// Text a user reads: name, labels, hints and option labels
function userTexts(manifest: Json): string[] {
  const schema = (manifest.settingsSchema ?? {}) as Record<string, Json>;
  return [
    String(manifest.name),
    ...Object.values(schema).flatMap((spec) => [
      String(spec.label),
      ...(spec.hint === undefined ? [] : [String(spec.hint)]),
      ...((spec.options ?? []) as Json[]).map((option) => String(option.label)),
    ]),
  ];
}

describe('theme folders', () => {
  it('finds the themes of the repo', () => {
    expect(ids).toEqual(['alucard', 'catppuccin', 'dracula', 'gta', 'minecraft', 'pastel', 'signal', 'synthwave', 'terminal', 'win95']);
  });
});

describe('the rule helpers', () => {
  it('semver refuses leading zeros, huge parts and empty identifiers', () => {
    for (const good of ['0.0.0', '1.2.3', '10.20.30', '1.0.0-alpha.1', '1.0.0+build.5', '18446744073709551615.0.0']) expect(validSemver(good), good).toBe(true);
    for (const bad of ['01.2.3', '1.02.3', '1.2.03', '1.2', '1.2.3.4', 'v1.2.3', '18446744073709551616.0.0', '1.0.0-01', '1.0.0-', '1.0.0+']) expect(validSemver(bad), bad).toBe(false);
  });

  it('^2.0 accepts SDK 2.x and no SDK before 1.3', () => {
    expect(caretAccepts('^2.0', '2.0.0')).toBe(true);
    expect(caretAccepts('^2.0', '2.7.1')).toBe(true);
    for (const old of OLD_SDKS) expect(caretAccepts('^2.0', old), old).toBe(false);
    expect(caretAccepts('^1.1', '1.1.0')).toBe(true);
  });

  it('entry paths follow check_entry_path', () => {
    expect(entryPathProblem('assets/preview.png')).toBeNull();
    expect(entryPathProblem('claude/hooks/hooks.json')).toBeNull();
    for (const bad of ['', '/abs.css', 'a\\b.css', 'c:x.css', 'a//b.css', 'a/b./c.css', 'dir /x.css', 'tab\t.css', `${'a'.repeat(513)}.css`]) {
      expect(entryPathProblem(bad), JSON.stringify(bad)).not.toBeNull();
    }
  });

  it('the CSS scan finds loading functions with prefixes and ignores comments and strings', () => {
    const found = (css: string) => loadingFunctions(css).length > 0;
    for (const name of LOADING_FUNCTIONS) {
      expect(found(`a { background: ${name}(x); }`), name).toBe(true);
      expect(found(`a { background: -webkit-${name}(x); }`), `-webkit-${name}`).toBe(true);
      expect(found(`a { background: ${name.toUpperCase()} (x); }`), name.toUpperCase()).toBe(true);
    }
    for (const name of ['my-image', '--x-src', 'x-image-set', 'a-element', 'b-cross-fade']) expect(found(`a { b: ${name}(x); }`), name).toBe(true);
    expect(found('a { b: myimage(x) var(--x-image) }')).toBe(false);
    expect(found('a { src: url(x.woff2); /* image(x) */ b::after { content: "src(" }')).toBe(false);
    expect(found('a { background-image: url(x.png); }')).toBe(false);
  });
});

describe.each(ids)('theme %s', (id) => {
  const dir = join(themesDir, id);
  const manifest = readJson(join(dir, 'manifest.json'));
  const css = read(join(dir, 'theme.css'));
  const code = hasCode(id);
  let tmp = '';
  let packed: { path: string; size: number; link: boolean }[] = [];

  // A code theme packs its Vite output, a CSS-only theme its folder (like scripts/build-themes.mjs)
  beforeAll(async () => {
    if (!code) {
      packed = listFiles(dir);
      return;
    }
    tmp = mkdtempSync(join(tmpdir(), `packages-${id}-`));
    await build({ configFile: join(dir, 'vite.config.ts'), logLevel: 'silent', build: { outDir: join(tmp, 'dist') } });
    packed = listFiles(join(tmp, 'dist'));
  });
  afterAll(() => {
    if (tmp) rmSync(tmp, { recursive: true, force: true });
  });

  it('has the id of its folder, a valid version and the SDK 2.0 range', () => {
    expect(manifest.id).toBe(id);
    expect(id).toMatch(/^[a-z0-9-]{2,40}$/);
    expect(BUILTIN).not.toContain(id);
    expect(typeof manifest.version).toBe('string');
    expect(validSemver(String(manifest.version))).toBe(true);
    expect(chars(String(manifest.version))).toBeLessThanOrEqual(MAX_VERSION);
    expect(manifest.sdkVersion).toBe('^2.0');
    expect(manifest.colorScheme === 'light' || manifest.colorScheme === 'dark').toBe(true);
  });

  it('has a name and an author within the limits', () => {
    for (const field of ['name', 'author'] as const) {
      expect(typeof manifest[field], field).toBe('string');
      const value = String(manifest[field]);
      expect(blank(value), field).toBe(false);
      expect(chars(value), field).toBeLessThanOrEqual(MAX_TEXT);
    }
  });

  it('has a hex start color and a preview image that exists', () => {
    expect(String(manifest.startColor)).toMatch(/^#[0-9a-fA-F]{3,8}$/);
    if (manifest.preview === undefined) return;
    const preview = String(manifest.preview);
    expect(entryPathProblem(preview)).toBeNull();
    expect(preview.endsWith('/')).toBe(false);
    expect(PREVIEW).toContain(extension(preview));
    expect(existsSync(join(dir, preview)), preview).toBe(true);
  });

  it('names plain, unique slots, and code needs at least one', () => {
    expect(Array.isArray(manifest.slots)).toBe(true);
    const slots = manifest.slots as unknown[];
    for (const slot of slots) {
      expect(typeof slot).toBe('string');
      expect(blank(String(slot))).toBe(false);
      expect(String(slot)).toMatch(/^[A-Za-z0-9][A-Za-z0-9.:-]*$/);
    }
    expect(new Set(slots).size).toBe(slots.length);
    if (code) expect(slots.length).toBeGreaterThan(0);
    else expect(slots).toEqual([]);
  });

  it('lists network domains as plain host names', () => {
    const permissions = manifest.permissions as Json | undefined;
    if (permissions !== undefined) expect(typeof permissions).toBe('object');
    const domains = (permissions?.network ?? []) as unknown[];
    expect(Array.isArray(domains)).toBe(true);
    for (const domain of domains) {
      expect(typeof domain).toBe('string');
      const name = String(domain);
      expect(name).not.toBe('');
      expect(name).not.toMatch(/[\s:/?#]/);
      const labels = name.replace(/^\*\./, '').split('.');
      expect(labels.length).toBeGreaterThanOrEqual(2);
      for (const label of labels) expect(label).toMatch(/^[A-Za-z0-9-]+$/);
    }
  });

  it('has a settings schema the harness takes, with text that is a string, in English', () => {
    const schema = (manifest.settingsSchema ?? {}) as Record<string, Json>;
    expect(Object.keys(schema).length).toBeLessThanOrEqual(MAX_SETTINGS);
    for (const [key, spec] of Object.entries(schema)) {
      expect(key.length, key).toBeLessThanOrEqual(MAX_KEY);
      expect(key, key).toMatch(/^[A-Za-z][A-Za-z0-9_-]*$/);
      expect(typeof spec.label, `${key}.label`).toBe('string');
      expect(blank(String(spec.label)), `${key}.label`).toBe(false);
      if (spec.hint !== undefined) expect(typeof spec.hint, `${key}.hint`).toBe('string');
      if (spec.type === 'boolean') {
        expect(typeof spec.default, `${key}.default`).toBe('boolean');
        continue;
      }
      expect(spec.type, key).toBe('select');
      expect(typeof spec.default, `${key}.default`).toBe('string');
      expect(Array.isArray(spec.options), `${key}.options`).toBe(true);
      const options = spec.options as Json[];
      expect(options.length, `${key}.options`).toBeGreaterThan(0);
      for (const option of options) {
        expect(typeof option.value, `${key} option value`).toBe('string');
        expect(typeof option.label, `${key} option label`).toBe('string');
      }
      const values = options.map((option) => option.value);
      expect(new Set(values).size, `${key}.options`).toBe(values.length);
      expect(values, `${key}.default`).toContain(spec.default);
    }
    for (const text of userTexts(manifest)) expect(text, text).not.toMatch(GERMAN);
  });

  it('has the Claude part exactly when claudeTheme is true, and then an SDK range without SDK before 1.3', () => {
    if (manifest.claudeTheme !== undefined) expect(typeof manifest.claudeTheme).toBe('boolean');
    const hooks = join(dir, 'claude', 'hooks', 'hooks.json');
    if (manifest.claudeTheme === true) {
      expect(existsSync(hooks)).toBe(true);
      for (const old of OLD_SDKS) expect(caretAccepts(String(manifest.sdkVersion), old), old).toBe(false);
    } else {
      expect(existsSync(join(dir, 'claude'))).toBe(false);
    }
  });

  it('packs files the harness takes: paths, types, sizes, counts, no hidden files', () => {
    const paths = packed.map((file) => file.path);
    expect(paths).toContain('manifest.json');
    expect(paths).toContain('theme.css');
    expect(packed.length).toBeLessThanOrEqual(MAX_ENTRIES);
    expect(new Set(paths.map((path) => path.toLowerCase())).size).toBe(paths.length);
    let total = 0;
    for (const file of packed) {
      expect(entryPathProblem(file.path), file.path).toBeNull();
      expect(file.link, `${file.path} is a link`).toBe(false);
      expect(file.path.split('/').some((segment) => segment.startsWith('.')), `${file.path} is hidden`).toBe(false);
      const ext = extension(file.path);
      const claudeExtra = file.path.split('/')[0] === 'claude' && CLAUDE_EXTENSIONS.includes(ext);
      expect(EXTENSIONS.includes(ext) || claudeExtra, `${file.path} has a type the harness refuses`).toBe(true);
      expect(file.size, file.path).toBeLessThanOrEqual(MAX_FILE_BYTES);
      total += file.size;
    }
    expect(total).toBeLessThanOrEqual(MAX_PACKAGE_BYTES);
  });

  it('has style text without backslash, CR or FF, @import, loading functions or outside urls', () => {
    expect(css).not.toContain('\\');
    expect(css).not.toMatch(/[\r\f]/);
    expect(stripCssLiterals(css)).not.toMatch(/@import/i);
    expect(loadingFunctions(css)).toEqual([]);
    for (const match of css.matchAll(/url\(\s*(["']?)([^"')]*)\1\s*\)/gi)) {
      const url = match[2] ?? '';
      if (/^data:/i.test(url)) continue;
      expect(url, url).not.toMatch(/^[a-z][a-z0-9+.-]*:|^\/|\.\.|\\/i);
    }
  });

  it('has a package version equal to its manifest version when it has a package.json', () => {
    const file = join(dir, 'package.json');
    if (!existsSync(file)) return;
    expect(readJson(file).version).toBe(manifest.version);
  });
});
