import { cpSync, existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const root = import.meta.dirname;

// Copies manifest, theme.css, assets and claude next to main.js for `nullradix theme pack dist`
function copyThemeFiles(): Plugin {
  let outDir = '';
  return {
    name: 'nullradix-theme-files',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      for (const name of ['manifest.json', 'theme.css', 'assets', 'claude']) {
        if (existsSync(join(root, name))) cpSync(join(root, name), join(outDir, name), { recursive: true });
      }
    },
  };
}

const { version } = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));

export default defineConfig({
  root,
  define: { __TERMINAL_VERSION__: JSON.stringify(version) },
  // Always the production JSX runtime, even when a test runs the build with NODE_ENV=test
  oxc: { jsx: { runtime: 'automatic', development: false } },
  plugins: [copyThemeFiles()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // No public/: the package holds only what NULLRADIX loads
    copyPublicDir: false,
    lib: { entry: 'src/main.tsx', formats: ['es'], fileName: () => 'main.js' },
    rollupOptions: {
      // The host provides these at runtime (import map); never bundle them, or two Reacts run
      external: ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-dom', '@nullradix/theme-sdk'],
    },
  },
});
