// A theme must not read a custom property that neither it nor the host defines
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { stripComments } from './helpers/hostSelectors';

const root = join(import.meta.dirname, '..');
const themesDir = join(root, 'themes');
const themes = readdirSync(themesDir).filter((id) => existsSync(join(themesDir, id, 'theme.css')));

const defined = (css: string) => new Set([...stripComments(css).matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]!));

// var(--x) with no fallback; a nested var inside a fallback counts as read without one
export function readWithoutFallback(css: string): Set<string> {
  const names = new Set<string>();
  for (const m of stripComments(css).matchAll(/var\(\s*(--[\w-]+)\s*([,)])/g)) if (m[2] === ')') names.add(m[1]!);
  return names;
}

// Properties the theme code sets at runtime, such as style={{ '--v-p': ... }}
function setByCode(id: string): Set<string> {
  const src = join(themesDir, id, 'src');
  if (!existsSync(src)) return new Set();
  const files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((file) => /\.tsx?$/.test(file));
  return new Set(files.flatMap((file) => [...readFileSync(join(src, file), 'utf8').matchAll(/['"`](--[\w-]+)['"`]/g)].map((m) => m[1]!)));
}

const host = defined(readFileSync(join(root, 'host-fixtures', 'variables.css'), 'utf8'));

describe('custom properties read without a fallback', () => {
  it.each(themes)('%s defines them, its code sets them or the host does', (id) => {
    const css = readFileSync(join(themesDir, id, 'theme.css'), 'utf8');
    const own = new Set([...defined(css), ...setByCode(id)]);
    expect([...readWithoutFallback(css)].filter((name) => !own.has(name) && !host.has(name)).sort()).toEqual([]);
  });

  it('finds a read without a fallback', () => {
    expect([...readWithoutFallback('a { color: var(--a); b: var(--b, var(--c)); d: var( --e ); }')].sort()).toEqual(['--a', '--c', '--e']);
  });
});
