import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, relative, resolve, sep } from 'node:path';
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
const SEMVER =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+[0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*)?$/;
const COMPARATOR =
  /^(?:(?:=|>=|<=|>|<|~|\^)\s*)?(?:\*|(?:0|[1-9]\d*)(?:\.(?:\*|x|X|(?:0|[1-9]\d*)(?:\.(?:\*|x|X|(?:0|[1-9]\d*)(?:-[0-9a-zA-Z.-]+)?))?))?)$/;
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

function checkRange(range) {
  if (range.trim() === '') return false;
  return range.split(',').every((part) => COMPARATOR.test(part.trim()));
}

// The same rules as CatalogEntry::build; returns the first problem or null.
export function checkEntry(entry) {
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
  if (!SEMVER.test(entry.version)) return 'version is not a semver version such as 1.2.3';
  if (!/^[0-9A-Za-z.-]+$/.test(entry.version)) return 'version may only hold 0-9, a-z, A-Z, . and - (no build metadata)';
  if (chars(entry.sdkVersion) > MAX_VERSION_CHARS) return `sdkVersion is longer than ${MAX_VERSION_CHARS} characters`;
  if (!checkRange(entry.sdkVersion)) return 'sdkVersion is not a semver range such as ^1.0';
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
    process.stderr.write(`warning: ${id}: preview ${manifest.preview} not found, entry has none\n`);
    return null;
  }
  return path;
}

export function buildCatalog({ packages, themes, base, out }) {
  const baseProblem = checkPublicUrl(base);
  if (baseProblem) fail(`--base: ${baseProblem}`);
  const root = base.replace(/\/+$/, '');
  const outDir = resolve(out);
  if ([resolve(packages), resolve(themes), resolve('.')].includes(outDir)) fail('--out must be its own directory');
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
    const stem = `${id}-${manifest.version}`;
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
      if (statSync(imagePath).size > MAX_PREVIEW_BYTES) {
        fail(`${id}: preview is larger than ${MAX_PREVIEW_BYTES} bytes`);
      }
      image = readFileSync(imagePath);
      const kind = sniffImage(image);
      if (!kind) fail(`${id}: preview is not a PNG, JPEG or WebP image`);
      previewName = `${stem}-preview.${kind}`;
      entry.preview = `${root}/${previewName}`;
    }
    if (manifest.description !== undefined) entry.description = manifest.description;
    const problem = checkEntry(entry);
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
  const known = new Set(['packages', 'themes', 'base', 'out']);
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
