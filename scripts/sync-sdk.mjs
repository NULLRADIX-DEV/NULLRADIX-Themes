#!/usr/bin/env node
// Compares the SDK files of this repo with a harness checkout; usage: sync-sdk.mjs <harness> [--write]

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Folders copied verbatim: [path in this repo, path in the harness] */
export const FOLDERS = [
  ['sdk/src', 'sdk/theme/src'],
  ['sdk/tests', 'sdk/theme/tests'],
];

/** Single files copied verbatim */
export const FILES = [
  ['host-fixtures/variables.css', 'web/src/app/styles/variables.css'],
  ['sdk/tsconfig.build.json', 'sdk/theme/tsconfig.build.json'],
  ['sdk/vitest.config.ts', 'sdk/theme/vitest.config.ts'],
];

/** package.json fields that must match; the file itself is adapted by hand, so these are only reported */
export const PACKAGE_FIELDS = ['version', 'scripts', 'dependencies', 'peerDependencies', 'devDependencies'];

// Relative paths of all files below a folder, sorted; empty when it does not exist
function listFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(dir.length + 1))
    .sort();
}

const same = (a, b) => existsSync(a) && existsSync(b) && readFileSync(a).equals(readFileSync(b));

/** Parsed package.json, or an empty object */
function readPackage(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return {};
  }
}

/** Compares this repo with a harness checkout (--write fixes copies); returns drift and manual findings */
export function syncSdk(harness, { write = false, root = repo } = {}) {
  const drift = [];
  for (const [local, remote] of FOLDERS) {
    const mine = join(root, local);
    const theirs = join(harness, remote);
    if (!existsSync(theirs)) throw new Error(`${theirs} does not exist; is this a harness checkout?`);
    const names = [...new Set([...listFiles(mine), ...listFiles(theirs)])].sort();
    for (const name of names) {
      if (same(join(mine, name), join(theirs, name))) continue;
      drift.push(`${local}/${name}`);
      if (!write) continue;
      if (existsSync(join(theirs, name))) {
        mkdirSync(dirname(join(mine, name)), { recursive: true });
        cpSync(join(theirs, name), join(mine, name));
      } else {
        rmSync(join(mine, name), { force: true });
      }
    }
  }
  for (const [local, remote] of FILES) {
    const theirs = join(harness, remote);
    if (!existsSync(theirs)) throw new Error(`${theirs} does not exist; is this a harness checkout?`);
    if (same(join(root, local), theirs)) continue;
    drift.push(local);
    if (!write) continue;
    mkdirSync(dirname(join(root, local)), { recursive: true });
    cpSync(theirs, join(root, local));
  }
  const mine = readPackage(join(root, 'sdk/package.json'));
  const theirs = readPackage(join(harness, 'sdk/theme/package.json'));
  const manual = PACKAGE_FIELDS.filter((field) => JSON.stringify(mine[field] ?? null) !== JSON.stringify(theirs[field] ?? null)).map(
    (field) => `sdk/package.json ${field} differs from the harness; edit it by hand`,
  );
  return { drift, manual };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const harness = args.find((arg) => !arg.startsWith('--'));
  if (!harness) {
    console.error('Usage: node scripts/sync-sdk.mjs <harness-checkout> [--write]');
    process.exit(2);
  }
  let result;
  try {
    result = syncSdk(resolve(harness), { write });
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
  for (const path of result.drift) console.log(`${write ? 'synced' : 'drifted'}: ${path}`);
  for (const message of result.manual) console.log(`manual: ${message}`);
  if (result.drift.length === 0 && result.manual.length === 0) console.log('SDK in sync');
  // Copies fix drift under --write; package.json findings always need a hand edit
  if (result.manual.length > 0 || (!write && result.drift.length > 0)) process.exit(1);
}
