// scripts/sync-sdk.mjs: exit 1 on drift against a harness checkout, --write copies
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const repo = join(import.meta.dirname, '..');
const script = join(repo, 'scripts', 'sync-sdk.mjs');
let tmp: string;
let harness: string;

const run = (...args: string[]) => spawnSync(process.execPath, [script, harness, ...args], { cwd: repo, encoding: 'utf8' });

// A fake harness checkout that holds exactly what this repo holds
beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'sync-sdk-'));
  harness = join(tmp, 'harness');
  mkdirSync(join(harness, 'sdk', 'theme'), { recursive: true });
  mkdirSync(join(harness, 'web', 'src', 'app', 'styles'), { recursive: true });
  cpSync(join(repo, 'sdk', 'src'), join(harness, 'sdk', 'theme', 'src'), { recursive: true });
  cpSync(join(repo, 'sdk', 'tests'), join(harness, 'sdk', 'theme', 'tests'), { recursive: true });
  for (const name of ['package.json', 'tsconfig.build.json', 'vitest.config.ts']) cpSync(join(repo, 'sdk', name), join(harness, 'sdk', 'theme', name));
  cpSync(join(repo, 'host-fixtures', 'variables.css'), join(harness, 'web', 'src', 'app', 'styles', 'variables.css'));
});

afterEach(() => rmSync(tmp, { recursive: true, force: true }));

describe('sync-sdk', () => {
  it('exits 0 when the SDK matches the harness', () => {
    const result = run();
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('SDK in sync');
  });

  it('exits 1 and names a changed, a missing and an extra file', () => {
    writeFileSync(join(harness, 'sdk', 'theme', 'src', 'hooks.tsx'), '// changed\n');
    writeFileSync(join(harness, 'sdk', 'theme', 'tests', 'newTest.test.ts'), '// new\n');
    rmSync(join(harness, 'sdk', 'theme', 'src', 'version.ts'));
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('drifted: sdk/src/hooks.tsx');
    expect(result.stdout).toContain('drifted: sdk/tests/newTest.test.ts');
    expect(result.stdout).toContain('drifted: sdk/src/version.ts');
  });

  it('exits 1 when the host color variables changed', () => {
    writeFileSync(join(harness, 'web', 'src', 'app', 'styles', 'variables.css'), ':root {}\n');
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('drifted: host-fixtures/variables.css');
  });

  it('reports package.json fields that differ and never writes them, with a mismatch in the version', () => {
    const file = join(harness, 'sdk', 'theme', 'package.json');
    const pkg = JSON.parse(readFileSync(file, 'utf8'));
    pkg.version = '2.0.1';
    pkg.scripts = { ...pkg.scripts, extra: 'true' };
    pkg.devDependencies = { ...pkg.devDependencies, extra: '1.0.0' };
    writeFileSync(file, JSON.stringify(pkg));
    for (const args of [[], ['--write']]) {
      const result = run(...args);
      expect(result.status).toBe(1);
      expect(result.stdout).toContain('manual: sdk/package.json version differs');
      expect(result.stdout).toContain('manual: sdk/package.json scripts differs');
      expect(result.stdout).toContain('manual: sdk/package.json devDependencies differs');
      expect(result.stdout).not.toContain('synced: sdk/package.json');
    }
  });

  it('a drifted version.ts is a copied file, not a version mismatch', () => {
    writeFileSync(join(harness, 'sdk', 'theme', 'src', 'version.ts'), 'export const SDK_VERSION = "2.0.1";\n');
    const copy = join(tmp, 'copy2');
    mkdirSync(join(copy, 'host-fixtures'), { recursive: true });
    cpSync(join(repo, 'sdk'), join(copy, 'sdk'), { recursive: true, filter: (path) => !path.includes('node_modules') });
    cpSync(join(repo, 'host-fixtures', 'variables.css'), join(copy, 'host-fixtures', 'variables.css'));
    const code = `import { syncSdk } from ${JSON.stringify(script)}; console.log(JSON.stringify(syncSdk(process.argv[1], { write: true, root: process.argv[2] })));`;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', code, harness, copy], { encoding: 'utf8' });
    expect(JSON.parse(result.stdout).drift).toEqual(['sdk/src/version.ts']);
  });

  it('exits 2 for a folder that is no harness checkout', () => {
    const result = spawnSync(process.execPath, [script, tmp], { cwd: repo, encoding: 'utf8' });
    expect(result.status).toBe(2);
  });

  it('--write copies the harness files, even into a copy of this repo', () => {
    const copy = join(tmp, 'copy');
    mkdirSync(join(copy, 'host-fixtures'), { recursive: true });
    cpSync(join(repo, 'sdk'), join(copy, 'sdk'), { recursive: true, filter: (path) => !path.includes('node_modules') });
    rmSync(join(copy, 'sdk', 'tsconfig.build.json'));
    rmSync(join(copy, 'sdk', 'vitest.config.ts'));
    writeFileSync(join(copy, 'sdk', 'src', 'hooks.tsx'), '// local edit\n');
    writeFileSync(join(copy, 'sdk', 'src', 'extra.ts'), '// extra\n');
    cpSync(join(repo, 'host-fixtures', 'variables.css'), join(copy, 'host-fixtures', 'variables.css'));
    const code = `import { syncSdk } from ${JSON.stringify(script)}; console.log(JSON.stringify(syncSdk(process.argv[1], { write: true, root: process.argv[2] })));`;
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', code, harness, copy], { encoding: 'utf8' });
    expect(JSON.parse(result.stdout)).toEqual({ drift: ['sdk/src/extra.ts', 'sdk/src/hooks.tsx', 'sdk/tsconfig.build.json', 'sdk/vitest.config.ts'], manual: [] });
    expect(readFileSync(join(copy, 'sdk', 'src', 'hooks.tsx'), 'utf8')).toBe(readFileSync(join(harness, 'sdk', 'theme', 'src', 'hooks.tsx'), 'utf8'));
    expect(spawnSync('test', ['-e', join(copy, 'sdk', 'src', 'extra.ts')]).status).toBe(1);
  });
});
