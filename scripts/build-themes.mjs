#!/usr/bin/env node
// Packs every theme folder `themes/<id>/` with `nullradix theme pack` into `dist/themes/<id>.nullradix`.
// Code themes with a package.json and a `build` script are built first; their `dist/` is packed then.
// An invalid theme ends the script with exit code 1.
//
// Options: --src <dir> (default themes), --out <dir> (default dist/themes),
// --nullradix "<command>" (default: NULLRADIX_BIN, else `nullradix` from PATH).

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Value of an option with a value (`--src themes`) */
function option(args, name) {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : undefined;
}

/** Command and arguments of the CLI */
function nullradixCommand(args) {
  const given = option(args, '--nullradix');
  if (given) {
    const [command, ...rest] = given.split(/\s+/).filter(Boolean);
    return { command, args: rest };
  }
  return { command: process.env.NULLRADIX_BIN || 'nullradix', args: [] };
}

/**
 * Builds code themes (package.json with a `build` script, such as themes/win95) first; `dist/` is packed then.
 * Returns the folder to pack, or null when the build fails.
 */
function buildCodeTheme(dir) {
  const pkgPath = join(dir, 'package.json');
  if (!existsSync(pkgPath)) return dir;
  let scripts;
  try {
    scripts = JSON.parse(readFileSync(pkgPath, 'utf8')).scripts;
  } catch {
    return null;
  }
  if (!scripts?.build) return dir;
  // npm finds vite and friends through the node_modules/.bin of the parent folders (repo root).
  // A fixed command without arguments; on Windows the shell is needed for npm.cmd.
  const result = spawnSync('npm run build', { cwd: dir, encoding: 'utf8', shell: true });
  if (result.status !== 0) {
    console.error(result.error?.message ?? `${result.stdout ?? ''}${result.stderr ?? ''}`.trim());
    return null;
  }
  return join(dir, 'dist');
}

function main(args) {
  const src = resolve(root, option(args, '--src') ?? 'themes');
  const out = resolve(root, option(args, '--out') ?? 'dist/themes');
  const nullradix = nullradixCommand(args);

  // The output folder always exists, even when there is nothing to pack
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  const dirs = existsSync(src)
    ? readdirSync(src, { withFileTypes: true })
        // Dot folders are hidden, underscore folders are templates and shared kits (themes/_template)
        .filter((entry) => entry.isDirectory() && !/^[._]/.test(entry.name))
        .map((entry) => entry.name)
        .filter((name) => existsSync(join(src, name, 'manifest.json')))
        .sort()
    : [];
  if (dirs.length === 0) {
    console.log(`No themes in ${src} - ${out} stays empty.`);
    return 0;
  }

  for (const id of dirs) {
    const dir = join(src, id);
    let manifestId;
    try {
      manifestId = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')).id;
    } catch (error) {
      console.error(`Theme ${id}: manifest.json is no valid JSON (${error.message}).`);
      return 1;
    }
    if (manifestId !== id) {
      console.error(`Theme ${id}: folder name and manifest id (${manifestId}) differ.`);
      return 1;
    }
    const target = join(out, `${id}.nullradix`);
    const packDir = buildCodeTheme(dir);
    if (packDir === null) {
      console.error(`Theme ${id} could not be built (npm run build in ${dir}).`);
      return 1;
    }
    const result = spawnSync(nullradix.command, [...nullradix.args, 'theme', 'pack', packDir, '--out', target], {
      cwd: root,
      encoding: 'utf8',
    });
    if (result.status !== 0) {
      console.error(`Theme ${id} could not be packed:`);
      console.error(result.error?.message ?? `${result.stdout ?? ''}${result.stderr ?? ''}`.trim());
      rmSync(target, { force: true });
      return 1;
    }
    console.log(`Theme ${id} -> ${target}`);
  }
  return 0;
}

process.exitCode = main(process.argv.slice(2));
