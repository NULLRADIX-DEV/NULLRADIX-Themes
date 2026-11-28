import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Limits mirror NULLRADIX-Harness crates/domain (theme.rs, theme_catalog.rs, theme_preview.rs).
export const MAX_PACKAGE_BYTES = 20 * 1024 * 1024;
export const MAX_PREVIEW_BYTES = 2 * 1024 * 1024;
export const MAX_INDEX_BYTES = 1024 * 1024;
export const MAX_INDEX_ENTRIES = 500;
const MAX_URL_CHARS = 2048;
const MAX_NAME_CHARS = 1000;
const MAX_DESCRIPTION_CHARS = 2000;
const MAX_VERSION_CHARS = 128;

const ID_PATTERN = /^[a-z0-9-]{2,40}$/;
const U64_MAX = 2n ** 64n - 1n;
const NUMBER = '(0|[1-9]\\d*)';
const IDENTIFIER = '(?:0|[1-9]\\d*|\\d*[a-zA-Z-][0-9a-zA-Z-]*)';
const VERSION = new RegExp(`^${NUMBER}\\.${NUMBER}\\.${NUMBER}(?:-(${IDENTIFIER}(?:\\.${IDENTIFIER})*))?$`);
const PLAIN_VERSION = new RegExp(`^${NUMBER}\\.${NUMBER}\\.${NUMBER}$`);
const CARET = new RegExp(`^\\^${NUMBER}\\.${NUMBER}(?:\\.${NUMBER})?$`);
const CONTROL = /\p{Cc}/u;
const BIDI = /[‪-‮⁦-⁩]/;

const chars = (text) => [...text].length;

function printable(text, newline) {
  const plain = newline ? text.replaceAll('\n', '') : text;
  return !CONTROL.test(plain) && !BIDI.test(text);
}

function publicIpv4(host) {
  const parts = host.split('.').map(Number);
  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
  if (a === 100 && b >= 64 && b < 128) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b < 32) return false;
  if (a === 192 && b === 168) return false;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return false;
  if (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  return true;
}

// Public https only, default port, no credentials; IP literals other than public IPv4 are refused.
export function checkPublicUrl(raw) {
  if (typeof raw !== 'string' || raw.length === 0) return 'the address is empty';
  if (chars(raw) > MAX_URL_CHARS) return `the address is longer than ${MAX_URL_CHARS} characters`;
  if (/[\s\p{Cc}]/u.test(raw)) return 'the address holds spaces or control characters';
  let url;
  try {
    url = new URL(raw);
  } catch {
    return 'the address is not a valid URL';
  }
  if (url.protocol !== 'https:') return 'the address must start with https://';
  if (url.username || url.password) return 'the address holds credentials';
  if (url.port) return 'only the default https port is allowed';
  const host = url.hostname.replace(/\.$/, '').toLowerCase();
  if (host.startsWith('[')) return 'the address points to an IPv6 literal';
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    return publicIpv4(host) ? null : 'the address points to a local or private host';
  }
  const local =
    host === 'localhost' || ['.localhost', '.local', '.internal'].some((s) => host.endsWith(s)) || !host.includes('.');
  return local ? 'the address points to a local or private host' : null;
}

const fitsU64 = (parts) => parts.every((part) => BigInt(part) <= U64_MAX);

// Only ^MAJOR.MINOR and ^MAJOR.MINOR.PATCH are accepted; returns a problem or null.
export function checkSdkRange(range, sdk) {
  const found = CARET.exec(range);
  if (!found) return 'sdkVersion is not a caret range such as ^2.0 or ^2.0.1';
  const [major, minor, patch] = found.slice(1).map((part) => (part === undefined ? undefined : BigInt(part)));
  if (!fitsU64(found.slice(1).filter((part) => part !== undefined))) return 'sdkVersion has a number above 64 bits';
  const given = PLAIN_VERSION.exec(sdk);
  if (!given) return `--sdk ${sdk} is not a plain version such as 2.0.0`;
  const [a, b, c] = given.slice(1).map(BigInt);
  const low = [major, minor ?? 0n, patch ?? 0n];
  let high;
  if (major > 0n) high = [major + 1n, 0n, 0n];
  else if (minor > 0n || patch === undefined) high = [0n, minor + 1n, 0n];
  else high = [0n, 0n, patch + 1n];
  const cmp = (x, y) => x.reduce((acc, value, i) => acc || (value < y[i] ? -1 : value > y[i] ? 1 : 0), 0);
  const at = [a, b, c];
  return cmp(at, low) >= 0 && cmp(at, high) < 0 ? null : `sdkVersion ${range} does not accept SDK ${sdk}`;
}

// The same rules as CatalogEntry::build; returns the first problem or null.
export function checkEntry(entry, sdk) {
  const need = (key) => (typeof entry[key] === 'string' ? null : `${key} is missing`);
  for (const key of ['id', 'name', 'version', 'sdkVersion', 'downloadUrl', 'sha256']) {
    const missing = need(key);
    if (missing) return missing;
  }
  if (!ID_PATTERN.test(entry.id)) return 'id: a theme id has 2 to 40 characters from a-z, 0-9 and -';
  if (entry.name.trim() === '') return 'name is empty';
  if (chars(entry.name) > MAX_NAME_CHARS) return `name is longer than ${MAX_NAME_CHARS} characters`;
  if (!printable(entry.name, false)) return 'name holds control or direction characters';
  if (chars(entry.version) > MAX_VERSION_CHARS) return `version is longer than ${MAX_VERSION_CHARS} characters`;
  const version = VERSION.exec(entry.version);
  if (!version || !fitsU64(version.slice(1, 4))) {
    return 'version is not a semver version such as 1.2.3 (no leading zeros, no build metadata)';
  }
  if (chars(entry.sdkVersion) > MAX_VERSION_CHARS) return `sdkVersion is longer than ${MAX_VERSION_CHARS} characters`;
  const range = checkSdkRange(entry.sdkVersion, sdk);
  if (range) return range;
  const download = checkPublicUrl(entry.downloadUrl);
  if (download) return `downloadUrl: ${download}`;
  if (!/^[0-9a-fA-F]{64}$/.test(entry.sha256)) return 'sha256 must be 64 hex characters';
  if (entry.preview !== undefined) {
    const preview = checkPublicUrl(entry.preview);
    if (preview) return `preview: ${preview}`;
  }
  if (entry.description !== undefined) {
    if (typeof entry.description !== 'string') return 'description must be text';
    if (chars(entry.description) > MAX_DESCRIPTION_CHARS) {
      return `description is longer than ${MAX_DESCRIPTION_CHARS} characters`;
    }
    if (!printable(entry.description, true)) return 'description holds control or direction characters';
  }
  return null;
}

export function sniffImage(bytes) {
  const head = (text, at = 0) => bytes.subarray(at, at + text.length).toString('latin1') === text;
  if (bytes.length >= 8 && head('\x89PNG\r\n\x1a\n')) return 'png';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  if (bytes.length >= 12 && head('RIFF') && head('WEBP', 8)) return 'webp';
  return null;
}

export class CatalogError extends Error {}

function fail(message) {
  throw new CatalogError(message);
}

function warn(message) {
  process.stderr.write(`warning: ${message}\n`);
}

function inside(parent, child) {
  const path = relative(parent, child);
  return path === '' || (!path.startsWith('..') && !isAbsolute(path));
}

function readManifest(themesDir, id) {
  const path = join(themesDir, id, 'manifest.json');
  if (!existsSync(path)) fail(`${id}: ${path} is missing`);
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    fail(`${id}: ${path} is not valid JSON (${error.message})`);
  }
  if (manifest === null || typeof manifest !== 'object' || Array.isArray(manifest)) {
    fail(`${id}: ${path} must hold a JSON object`);
  }
  if (manifest.id !== id) fail(`${id}: manifest id is ${JSON.stringify(manifest.id)}, expected "${id}"`);
  return manifest;
}

function previewSource(themesDir, id, manifest) {
  if (manifest.preview === undefined || manifest.preview === null) return null;
  if (typeof manifest.preview !== 'string') fail(`${id}: preview must be a path`);
  const root = resolve(themesDir, id);
  const path = resolve(root, manifest.preview);
  if (!path.startsWith(root + sep)) fail(`${id}: preview ${manifest.preview} leaves the theme folder`);
  if (!existsSync(path)) {
    warn(`${id}: preview ${manifest.preview} not found, entry has none`);
    return null;
  }
  return path;
}

export function buildCatalog({ packages, themes, base, out, sdk }) {
  const baseProblem = checkPublicUrl(base);
  if (baseProblem) fail(`--base: ${baseProblem}`);
  const root = base.replace(/\/+$/, '');
  const outDir = resolve(out);
  for (const input of [packages, themes]) {
    if (inside(resolve(input), outDir) || inside(outDir, resolve(input))) {
      fail(`--out ${out} must not be inside, equal to or a parent of ${input}`);
    }
  }
  if (!existsSync(packages) || !statSync(packages).isDirectory()) fail(`${packages} is not a directory`);
  const files = readdirSync(packages)
    .filter((name) => name.endsWith('.nullradix'))
    .sort();
  if (files.length === 0) fail(`no .nullradix packages in ${packages}`);
  if (files.length > MAX_INDEX_ENTRIES) fail(`more than ${MAX_INDEX_ENTRIES} packages`);

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  const entries = [];
  for (const file of files) {
    const id = basename(file, '.nullradix');
    const manifest = readManifest(themes, id);
    const source = join(packages, file);
    const size = statSync(source).size;
    if (size === 0) fail(`${id}: package is empty`);
    if (size > MAX_PACKAGE_BYTES) fail(`${id}: package is ${size} bytes, the limit is ${MAX_PACKAGE_BYTES}`);
    const bytes = readFileSync(source);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const stem = `${id}-${manifest.version}-${sha256.slice(0, 12)}`;
    const packageName = `${stem}.nullradix`;
    const entry = {
      id,
      name: manifest.name,
      version: manifest.version,
      sdkVersion: manifest.sdkVersion,
      downloadUrl: `${root}/${packageName}`,
      sha256,
    };
    const imagePath = previewSource(themes, id, manifest);
    let previewName = null;
    let image = null;
    if (imagePath) {
      image = readFileSync(imagePath);
      const kind = sniffImage(image);
      if (image.length > MAX_PREVIEW_BYTES) {
        warn(`${id}: preview is larger than ${MAX_PREVIEW_BYTES} bytes, entry has none`);
        image = null;
      } else if (!kind) {
        warn(`${id}: preview is not a PNG, JPEG or WebP image, entry has none`);
        image = null;
      } else {
        previewName = `${stem}-preview.${kind}`;
        entry.preview = `${root}/${previewName}`;
      }
    }
    if (manifest.description !== undefined && manifest.description !== null) entry.description = manifest.description;
    const problem = checkEntry(entry, sdk);
    if (problem) fail(`${id}: ${problem}`);
    copyFileSync(source, join(outDir, packageName));
    if (previewName) writeFileSync(join(outDir, previewName), image);
    entries.push(entry);
  }

  entries.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const text = `${JSON.stringify(entries, null, 2)}\n`;
  if (Buffer.byteLength(text) > MAX_INDEX_BYTES) fail(`the index is larger than ${MAX_INDEX_BYTES} bytes`);
  writeFileSync(join(outDir, 'index.json'), text);
  return { entries, text, outDir };
}

function parseArgs(argv) {
  const known = new Set(['packages', 'themes', 'base', 'out', 'sdk']);
  const values = {};
  for (let i = 0; i < argv.length; i += 2) {
    const flag = argv[i];
    const name = flag?.startsWith('--') ? flag.slice(2) : null;
    if (!name || !known.has(name) || argv[i + 1] === undefined) fail(`unexpected argument ${flag}`);
    values[name] = argv[i + 1];
  }
  for (const name of known) if (!values[name]) fail(`--${name} is required`);
  return values;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { entries, outDir } = buildCatalog(parseArgs(process.argv.slice(2)));
    process.stdout.write(`catalog: ${entries.length} themes written to ${relative('.', outDir) || '.'}\n`);
  } catch (error) {
    if (!(error instanceof CatalogError)) throw error;
    process.stderr.write(`catalog-index: ${error.message}\n`);
    process.exit(1);
  }
}
