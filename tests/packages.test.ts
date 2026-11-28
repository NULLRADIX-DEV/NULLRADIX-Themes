// Every theme folder against the package rules of the harness (manifest, slots, settings, CSS, Claude part)
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..');
const themesDir = join(root, 'themes');
const BUILTIN = ['nullradix', 'system', 'light', 'dark'];
const MAX_TEXT = 1000;
const MAX_SETTINGS = 50;
const MAX_CSS_BYTES = 5 * 1024 * 1024;
const PREVIEW = /\.(png|jpe?g|webp|svg)$/i;
const SEMVER = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?(\+[0-9A-Za-z.-]+)?$/;
const GERMAN = /[äöüÄÖÜß]|\b(und|oder|mit|für|nicht|der|die|das|Farbe|Einstellung)\b/;

type Json = Record<string, unknown>;
const read = (path: string) => readFileSync(path, 'utf8');
const readJson = (path: string) => JSON.parse(read(path)) as Json;

const ids = readdirSync(themesDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !/^[._]/.test(entry.name) && existsSync(join(themesDir, entry.name, 'manifest.json')))
  .map((entry) => entry.name)
  .sort();

// A theme with its own code (a package.json that builds main.js) needs a slot, or the host never loads it
const hasCode = (id: string) => existsSync(join(themesDir, id, 'src', 'main.tsx'));

// Text a user reads: name, description, labels, hints and option labels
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

describe.each(ids)('theme %s', (id) => {
  const dir = join(themesDir, id);
  const manifest = readJson(join(dir, 'manifest.json'));
  const css = read(join(dir, 'theme.css'));

  it('has the id of its folder, a valid version and the SDK 2.0 range', () => {
    expect(manifest.id).toBe(id);
    expect(id).toMatch(/^[a-z0-9-]{2,40}$/);
    expect(BUILTIN).not.toContain(id);
    expect(String(manifest.version)).toMatch(SEMVER);
    expect(manifest.sdkVersion).toBe('^2.0');
    expect(manifest.colorScheme === 'light' || manifest.colorScheme === 'dark').toBe(true);
  });

  it('has a name and an author within the limits', () => {
    for (const field of ['name', 'author'] as const) {
      const value = String(manifest[field] ?? '');
      expect(value.trim(), field).not.toBe('');
      expect(value.length, field).toBeLessThanOrEqual(MAX_TEXT);
    }
  });

  it('has a hex start color and a preview image that exists', () => {
    expect(String(manifest.startColor)).toMatch(/^#[0-9a-fA-F]{3,8}$/);
    if (manifest.preview === undefined) return;
    const preview = String(manifest.preview);
    expect(preview).toMatch(PREVIEW);
    expect(preview).not.toMatch(/^\/|\\|:|\.\./);
    expect(existsSync(join(dir, preview)), preview).toBe(true);
  });

  it('names plain, unique slots, and code needs at least one', () => {
    const slots = (manifest.slots ?? []) as string[];
    expect(Array.isArray(manifest.slots)).toBe(true);
    for (const slot of slots) expect(slot).toMatch(/^[A-Za-z0-9][A-Za-z0-9.:-]*$/);
    expect(new Set(slots).size).toBe(slots.length);
    if (hasCode(id)) expect(slots.length).toBeGreaterThan(0);
    else expect(slots).toEqual([]);
  });

  it('lists network domains as plain host names', () => {
    const domains = ((manifest.permissions as Json | undefined)?.network ?? []) as string[];
    for (const domain of domains) {
      expect(domain).not.toMatch(/[\s:/?#]/);
      expect(domain.replace(/^\*\./, '')).toMatch(/^([A-Za-z0-9-]+\.)+[A-Za-z0-9-]+$/);
    }
  });

  it('has a settings schema the harness takes, in English', () => {
    const schema = (manifest.settingsSchema ?? {}) as Record<string, Json>;
    expect(Object.keys(schema).length).toBeLessThanOrEqual(MAX_SETTINGS);
    for (const [key, spec] of Object.entries(schema)) {
      expect(key, key).toMatch(/^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/);
      expect(String(spec.label ?? '').trim(), `${key}.label`).not.toBe('');
      if (spec.type === 'boolean') {
        expect(typeof spec.default, `${key}.default`).toBe('boolean');
      } else {
        expect(spec.type, key).toBe('select');
        const values = ((spec.options ?? []) as Json[]).map((option) => String(option.value));
        expect(values.length, `${key}.options`).toBeGreaterThan(0);
        expect(new Set(values).size, `${key}.options`).toBe(values.length);
        expect(values, `${key}.default`).toContain(spec.default);
      }
    }
    for (const text of userTexts(manifest)) expect(text, text).not.toMatch(GERMAN);
  });

  it('has the Claude part exactly when claudeTheme is true', () => {
    const hooks = join(dir, 'claude', 'hooks', 'hooks.json');
    if (manifest.claudeTheme === true) {
      expect(existsSync(hooks)).toBe(true);
      // The harness needs a sdkVersion that accepts no SDK before 1.3
      expect(manifest.sdkVersion).toBe('^2.0');
    } else {
      expect(manifest.claudeTheme === undefined || manifest.claudeTheme === false).toBe(true);
      expect(existsSync(join(dir, 'claude'))).toBe(false);
    }
  });

  it('has style text the harness takes: no backslash, no CR or FF, no @import, urls inside the package', () => {
    expect(statSync(join(dir, 'theme.css')).size).toBeLessThanOrEqual(MAX_CSS_BYTES);
    expect(css).not.toContain('\\');
    expect(css).not.toMatch(/[\r\f]/);
    expect(css).not.toMatch(/@import/i);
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
