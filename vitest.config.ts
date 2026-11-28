import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: { '@nullradix/theme-sdk': resolve(import.meta.dirname, 'sdk/src/index.ts') },
  },
  test: {
    include: ['themes/*/tests/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    unstubGlobals: true,
  },
});
