// Every theme.css scopes its rules to its data-theme-mode, never to the data-theme scheme
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { selectors } from './helpers/hostSelectors';

const themesDir = join(import.meta.dirname, '..', 'themes');
const themes = readdirSync(themesDir)
  .filter((dir) => existsSync(join(themesDir, dir, 'theme.css')))
  .map((dir) => ({ dir, id: JSON.parse(readFileSync(join(themesDir, dir, 'manifest.json'), 'utf8')).id as string }));

const scoped = (selector: string, id: string) => selector.startsWith(`[data-theme-mode='${id}']`) || selector.startsWith(`:root[data-theme-mode='${id}']`);
const own = (selector: string, id: string) => /^(\.[\w-]+)+$/.test(selector) && selector.split('.').slice(1).every((name) => name.startsWith(`${id}-`));

describe('theme.css of every theme', () => {
  it('finds the themes', () => {
    expect(themes.map((theme) => theme.dir)).toEqual(expect.arrayContaining(['alucard', 'gta', 'win95', '_template']));
  });

  describe.each(themes)('$dir', ({ dir, id }) => {
    const rules = selectors(readFileSync(join(themesDir, dir, 'theme.css'), 'utf8'));

    it('has rules', () => {
      expect(rules.length).toBeGreaterThan(0);
    });

    it("never scopes with the data-theme of the scheme, since the host sets that to light or dark", () => {
      expect(rules.filter((selector) => /\[data-theme\s*[=~|^$*]/.test(selector) && selector.includes(`'${id}'`))).toEqual([]);
    });

    it("starts every rule with [data-theme-mode='<id>'] or targets only classes of its own prefix", () => {
      expect(rules.filter((selector) => !scoped(selector, id) && !own(selector, id))).toEqual([]);
    });
  });
});

describe('the scope check', () => {
  it('tells scoped, own and foreign selectors apart', () => {
    expect(scoped(":root[data-theme-mode='a'] .x", 'a')).toBe(true);
    expect(scoped("[data-theme='a'] .x", 'a')).toBe(false);
    expect(scoped(":root[data-theme-mode='b'] .x", 'a')).toBe(false);
    expect([own('.a-box.a-on', 'a'), own('.box', 'a'), own('.a-box .x', 'a'), own('body', 'a')]).toEqual([true, false, false, false]);
  });
});
