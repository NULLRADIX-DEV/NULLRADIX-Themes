import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./catalog-index.mjs', import.meta.url));
const BASE = 'https://github.com/example/themes/releases/download/catalog';
const PNG = Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), Buffer.from('fixture')]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

let root;
let counter = 0;

before(() => {
  root = mkdtempSync(join(tmpdir(), 'catalog-index-'));
});
after(() => rmSync(root, { recursive: true, force: true }));

function fixture(themes) {
  const dir = join(root, `case-${counter++}`);
  mkdirSync(join(dir, 'dist', 'themes'), { recursive: true });
  for (const theme of themes) {
    const folder = join(dir, 'themes', theme.id);
    mkdirSync(join(folder, 'assets'), { recursive: true });
    if (theme.manifest !== null) writeFileSync(join(folder, 'manifest.json'), JSON.stringify(theme.manifest));
    if (theme.preview) writeFileSync(join(folder, 'assets', 'preview.png'), theme.preview);
    writeFileSync(join(dir, 'dist', 'themes', `${theme.id}.nullradix`), theme.bytes ?? `package ${theme.id}`);
  }
  return dir;
}

function run(dir, base = BASE) {
  const result = spawnSync(
    process.execPath,
    [script, '--packages', 'dist/themes', '--themes', 'themes', '--base', base, '--out', 'dist/catalog'],
    { cwd: dir, encoding: 'utf8' },
  );
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

const manifest = (id, extra = {}) => ({
  id,
  name: id.toUpperCase(),
  version: '1.2.0',
  sdkVersion: '^2.0',
  description: `The ${id} theme`,
  preview: 'assets/preview.png',
  ...extra,
});

describe('catalog-index', () => {
  test('writes packages, previews and a sorted index', () => {
    const dir = fixture([
      { id: 'zeta', manifest: manifest('zeta'), preview: JPEG },
      { id: 'alpha', manifest: manifest('alpha', { description: undefined }), preview: PNG, bytes: 'alpha bytes' },
      { id: 'plain', manifest: manifest('plain', { preview: undefined }) },
    ]);
    const { status, stderr } = run(dir);
    assert.equal(status, 0, stderr);
    const out = join(dir, 'dist', 'catalog');
    assert.deepEqual(readdirSync(out).sort(), [
      'alpha-1.2.0-preview.png',
      'alpha-1.2.0.nullradix',
      'index.json',
      'plain-1.2.0.nullradix',
      'zeta-1.2.0-preview.jpg',
      'zeta-1.2.0.nullradix',
    ]);
    const index = JSON.parse(readFileSync(join(out, 'index.json'), 'utf8'));
    assert.deepEqual(
      index.map((entry) => entry.id),
      ['alpha', 'plain', 'zeta'],
    );
    assert.deepEqual(index[0], {
      id: 'alpha',
      name: 'ALPHA',
      version: '1.2.0',
      sdkVersion: '^2.0',
      downloadUrl: `${BASE}/alpha-1.2.0.nullradix`,
      sha256: createHash('sha256').update('alpha bytes').digest('hex'),
      preview: `${BASE}/alpha-1.2.0-preview.png`,
    });
    assert.equal('preview' in index[1], false);
    assert.equal(index[1].description, 'The plain theme');
    assert.equal(index[2].preview, `${BASE}/zeta-1.2.0-preview.jpg`);
    assert.equal(readFileSync(join(out, 'alpha-1.2.0.nullradix'), 'utf8'), 'alpha bytes');
  });

  test('a base with a trailing slash gives the same urls', () => {
    const dir = fixture([{ id: 'alpha', manifest: manifest('alpha') , preview: PNG }]);
    assert.equal(run(dir, `${BASE}/`).status, 0);
    const [entry] = JSON.parse(readFileSync(join(dir, 'dist', 'catalog', 'index.json'), 'utf8'));
    assert.equal(entry.downloadUrl, `${BASE}/alpha-1.2.0.nullradix`);
  });

  test('a missing manifest fails', () => {
    const dir = fixture([{ id: 'alpha', manifest: null }]);
    const { status, stderr } = run(dir);
    assert.equal(status, 1);
    assert.match(stderr, /alpha: .*manifest\.json is missing/);
    assert.equal(existsSync(join(dir, 'dist', 'catalog', 'index.json')), false);
  });

  test('a bad version fails', () => {
    for (const version of ['one', '1.2', '01.2.3', '1.2.3+build']) {
      const dir = fixture([{ id: 'alpha', manifest: manifest('alpha', { version }), preview: PNG }]);
      const { status, stderr } = run(dir);
      assert.equal(status, 1, version);
      assert.match(stderr, /alpha: version /, version);
    }
  });

  test('a bad sdk range fails', () => {
    const dir = fixture([{ id: 'alpha', manifest: manifest('alpha', { sdkVersion: 'latest' }) }]);
    const { status, stderr } = run(dir);
    assert.equal(status, 1);
    assert.match(stderr, /sdkVersion is not a semver range/);
  });

  test('an oversized preview fails', () => {
    const big = Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]);
    const dir = fixture([{ id: 'alpha', manifest: manifest('alpha'), preview: big }]);
    const { status, stderr } = run(dir);
    assert.equal(status, 1);
    assert.match(stderr, /alpha: preview is larger than/);
  });

  test('a preview that is not PNG, JPEG or WebP fails', () => {
    const dir = fixture([{ id: 'alpha', manifest: manifest('alpha'), preview: Buffer.from('<svg></svg>') }]);
    const { status, stderr } = run(dir);
    assert.equal(status, 1);
    assert.match(stderr, /not a PNG, JPEG or WebP/);
  });

  test('a manifest id that differs from the package fails', () => {
    const dir = fixture([{ id: 'alpha', manifest: manifest('beta') }]);
    const { status, stderr } = run(dir);
    assert.equal(status, 1);
    assert.match(stderr, /manifest id is "beta"/);
  });

  test('a base that is not public https fails', () => {
    const dir = fixture([{ id: 'alpha', manifest: manifest('alpha'), preview: PNG }]);
    for (const base of [
      'http://example.com/x',
      'https://localhost/x',
      'https://10.0.0.1/x',
      'https://example.com:8443/x',
      'https://user:pw@example.com/x',
      'not a url',
    ]) {
      const { status, stderr } = run(dir, base);
      assert.equal(status, 1, base);
      assert.match(stderr, /--base: /, base);
    }
  });

  test('control characters in the name fail', () => {
    const dir = fixture([{ id: 'alpha', manifest: manifest('alpha', { name: 'Al‮pha' }) }]);
    const { status, stderr } = run(dir);
    assert.equal(status, 1);
    assert.match(stderr, /name holds control or direction characters/);
  });

  test('a package over the size limit fails', () => {
    const dir = fixture([{ id: 'alpha', manifest: manifest('alpha'), bytes: Buffer.alloc(20 * 1024 * 1024 + 1) }]);
    const { status, stderr } = run(dir);
    assert.equal(status, 1);
    assert.match(stderr, /alpha: package is \d+ bytes, the limit is/);
  });

  test('no packages fails', () => {
    const dir = fixture([]);
    const { status, stderr } = run(dir);
    assert.equal(status, 1);
    assert.match(stderr, /no \.nullradix packages/);
  });
});
