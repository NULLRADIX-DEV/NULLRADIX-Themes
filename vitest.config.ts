import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

const terminal = JSON.parse(readFileSync(resolve(import.meta.dirname, 'themes/terminal/manifest.json'), 'utf8'));

export default defineConfig({
  define: { __TERMINAL_VERSION__: JSON.stringify(terminal.version) },
  resolve: {
    alias: { '@nullradix/theme-sdk': resolve(import.meta.dirname, 'sdk/src/index.ts') },
  },
  test: {
    include: ['themes/*/tests/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    unstubGlobals: true,
  },
});
