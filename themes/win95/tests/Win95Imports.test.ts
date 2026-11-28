import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(import.meta.dirname, '..', 'src');
// Specifiers from import/export … from, side-effect imports and dynamic import calls
const SPECIFIER = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

// Allowed: React, the theme SDK and the package's own files under src/
export function violations(files: Array<{ path: string; text: string }>): string[] {
  return files.flatMap(({ path, text }) =>
    [...text.matchAll(SPECIFIER)]
      .map((match) => match[1]!)
      .filter((spec) => {
        if (spec === 'react' || spec.startsWith('react/') || spec === '@nullradix/theme-sdk') return false;
        if (spec.startsWith('.')) return !resolve(dirname(path), spec).startsWith(SRC + sep);
        return true;
      })
      .map((spec) => `${relative(SRC, path)}: ${spec}`),
  );
}

const FILES = sources(SRC);

describe('Win95 theme boundary', () => {
  it('finds the theme files', () => {
    expect(FILES.map((path) => relative(SRC, path))).toContain('main.tsx');
  });

  it('imports only React, the theme SDK and its own files', () => {
    expect(violations(FILES.map((path) => ({ path, text: readFileSync(path, 'utf8') })))).toEqual([]);
  });

  it('reports foreign imports with file and specifier', () => {
    const path = join(SRC, 'Probe.tsx');
    const text = "import { NavLink } from 'react-router-dom';\nimport type { X } from '../../../packages/web/src/components/BoardProjectSwitcher.js';\nimport { Win95Icon } from './Win95Icons.js';\nconst lazy = import('../tests/helper.js');";
    expect(violations([{ path, text }])).toEqual([
      'Probe.tsx: react-router-dom',
      'Probe.tsx: ../../../packages/web/src/components/BoardProjectSwitcher.js',
      'Probe.tsx: ../tests/helper.js',
    ]);
  });
});
