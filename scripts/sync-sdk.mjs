#!/usr/bin/env node
// Compares the theme SDK of this repo with a harness checkout: sdk/src and sdk/tests (verbatim copies of
// <harness>/sdk/theme/src and /tests), the SDK version and the host color variables used by the tests.
// Usage: node scripts/sync-sdk.mjs <harness-checkout> [--write]
// Exits 1 on drift; with --write it copies the harness files over the local ones and removes extra files.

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
export const FILES = [['host-fixtures/variables.css', 'web/src/app/styles/variables.css']];

// Relative paths of all files below a folder, sorted; empty when it does not exist
function listFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(dir.length + 1))
    .sort();
}

const same = (a, b) => existsSync(a) && existsSync(b) && readFileSync(a).equals(readFileSync(b));

/** Version field of a package.json, or null */
function versionOf(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8')).version ?? null;
  } catch {
    return null;
  }
}

/** Compares (and with `write` fixes) this repo against a harness checkout; returns the drifted paths */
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
  const mineVersion = versionOf(join(root, 'sdk/package.json'));
  const theirVersion = versionOf(join(harness, 'sdk/theme/package.json'));
  if (mineVersion !== theirVersion) drift.push(`sdk/package.json version ${mineVersion} != ${theirVersion} (edit it by hand)`);
  return drift;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const harness = args.find((arg) => !arg.startsWith('--'));
  if (!harness) {
    console.error('Usage: node scripts/sync-sdk.mjs <harness-checkout> [--write]');
    process.exit(2);
  }
  let drift;
  try {
    drift = syncSdk(resolve(harness), { write });
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
  for (const path of drift) console.log(`${write ? 'synced' : 'drifted'}: ${path}`);
  if (drift.length === 0) console.log('SDK in sync');
  // Only the version line stays after --write
  const remaining = write ? drift.filter((path) => path.includes('version')) : drift;
  if (remaining.length > 0) process.exit(1);
}
