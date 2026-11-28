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

function run(dir, base = BASE, sdk = '2.0.0', out = 'dist/catalog') {
  const result = spawnSync(
    process.execPath,
    [script, '--packages', 'dist/themes', '--themes', 'themes', '--base', base, '--out', out, '--sdk', sdk],
    { cwd: dir, encoding: 'utf8' },
  );
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

const short = (text) => createHash('sha256').update(text).digest('hex').slice(0, 12);
const warnings = (stderr) => stderr.split('\n').filter((line) => line.startsWith('warning:'));
const readIndex = (dir) => JSON.parse(readFileSync(join(dir, 'dist', 'catalog', 'index.json'), 'utf8'));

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
    const a = short('alpha bytes');
    const p = short('package plain');
    const z = short('package zeta');
    assert.deepEqual(readdirSync(out).sort(), [
      `alpha-1.2.0-${a}-preview.png`,
      `alpha-1.2.0-${a}.nullradix`,
      'index.json',
      `plain-1.2.0-${p}.nullradix`,
      `zeta-1.2.0-${z}-preview.jpg`,
      `zeta-1.2.0-${z}.nullradix`,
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
      downloadUrl: `${BASE}/alpha-1.2.0-${a}.nullradix`,
      sha256: createHash('sha256').update('alpha bytes').digest('hex'),
      preview: `${BASE}/alpha-1.2.0-${a}-preview.png`,
    });
    assert.equal('preview' in index[1], false);
    assert.equal(index[1].description, 'The plain theme');
    assert.equal(index[2].preview, `${BASE}/zeta-1.2.0-${z}-preview.jpg`);
    assert.equal(readFileSync(join(out, `alpha-1.2.0-${a}.nullradix`), 'utf8'), 'alpha bytes');
  });

  test('a base with a trailing slash gives the same urls', () => {
    const dir = fixture([{ id: 'alpha', manifest: manifest('alpha') , preview: PNG }]);
    assert.equal(run(dir, `${BASE}/`).status, 0);
    const [entry] = readIndex(dir);
    const hash = short('package alpha');
    assert.equal(entry.downloadUrl, `${BASE}/alpha-1.2.0-${hash}.nullradix`);
    assert.equal(entry.preview, `${BASE}/alpha-1.2.0-${hash}-preview.png`);
  });

  test('a missing manifest fails', () => {
    const dir = fixture([{ id: 'alpha', manifest: null }]);
    const { status, stderr } = run(dir);
    assert.equal(status, 1);
    assert.match(stderr, /alpha: .*manifest\.json is missing/);
    assert.equal(existsSync(join(dir, 'dist', 'catalog', 'index.json')), false);
  });

  test('a bad version fails', () => {
    const huge = '18446744073709551616';
    for (const version of ['one', '1.2', '01.2.3', '1.2.3+build', '1.2.3-01', '1.2.3-', '1.2.3-a..b', `${huge}.0.0`]) {
      const dir = fixture([{ id: 'alpha', manifest: manifest('alpha', { version }), preview: PNG }]);
      const { status, stderr } = run(dir);
      assert.equal(status, 1, version);
      assert.match(stderr, /alpha: version /, version);
    }
  });

  test('an oversized preview is dropped with a warning', () => {
    const big = Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]);
    const dir = fixture([{ id: 'alpha', manifest: manifest('alpha'), preview: big }]);
    const { status, stderr } = run(dir);
    assert.equal(status, 0, stderr);
    assert.match(warnings(stderr)[0], /alpha: preview is larger than/);
    assert.equal('preview' in readIndex(dir)[0], false);
    assert.equal(readdirSync(join(dir, 'dist', 'catalog')).some((name) => name.includes('preview')), false);
  });

  test('a preview of exactly 2 MiB is kept and 2 MiB plus one byte is dropped', () => {
    const exact = Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024 - PNG.length)]);
    const over = Buffer.concat([exact, Buffer.alloc(1)]);
    const kept = fixture([{ id: 'alpha', manifest: manifest('alpha'), preview: exact }]);
    assert.equal(run(kept).status, 0);
    assert.match(readIndex(kept)[0].preview, /-preview\.png$/);
    const dropped = fixture([{ id: 'alpha', manifest: manifest('alpha'), preview: over }]);
    assert.equal(run(dropped).status, 0);
    assert.equal('preview' in readIndex(dropped)[0], false);
  });

  test('a preview that is not PNG, JPEG or WebP is dropped with a warning', () => {
    const dir = fixture([{ id: 'alpha', manifest: manifest('alpha'), preview: Buffer.from('<svg></svg>') }]);
    const { status, stderr } = run(dir);
    assert.equal(status, 0, stderr);
    assert.match(warnings(stderr)[0], /not a PNG, JPEG or WebP/);
    assert.equal('preview' in readIndex(dir)[0], false);
  });

  test('a WebP preview is recognised', () => {
    const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 ')]);
    const dir = fixture([{ id: 'alpha', manifest: manifest('alpha'), preview: webp }]);
    assert.equal(run(dir).status, 0);
    assert.match(readIndex(dir)[0].preview, /-preview\.webp$/);
  });

  test('a missing preview file warns and leaves the entry without one', () => {
    const dir = fixture([{ id: 'alpha', manifest: manifest('alpha') }]);
    const { status, stderr } = run(dir);
    assert.equal(status, 0, stderr);
    assert.match(warnings(stderr)[0], /alpha: preview assets\/preview\.png not found/);
    assert.equal('preview' in readIndex(dir)[0], false);
  });

  test('a preview path that leaves the theme folder fails', () => {
    const dir = fixture([{ id: 'alpha', manifest: manifest('alpha', { preview: '../../secret.png' }) }]);
    writeFileSync(join(dir, 'secret.png'), PNG);
    const { status, stderr } = run(dir);
    assert.equal(status, 1);
    assert.match(stderr, /leaves the theme folder/);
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

  test('direction characters in the name fail', () => {
    const dir = fixture([{ id: 'alpha', manifest: manifest('alpha', { name: 'Al\u202epha' }) }]);
    const { status, stderr } = run(dir);
    assert.equal(status, 1);
    assert.match(stderr, /name holds control or direction characters/);
  });

  test('a control character in the name fails', () => {
    const dir = fixture([{ id: 'alpha', manifest: manifest('alpha', { name: 'Al\u0007pha' }) }]);
    const { status, stderr } = run(dir);
    assert.equal(status, 1);
    assert.match(stderr, /name holds control or direction characters/);
  });

  test('a line break is fine in the description but a carriage return is not', () => {
    const fine = fixture([{ id: 'alpha', manifest: manifest('alpha', { description: 'Blue\nand calm' }) }]);
    assert.equal(run(fine).status, 0);
    assert.equal(readIndex(fine)[0].description, 'Blue\nand calm');
    const bad = fixture([{ id: 'alpha', manifest: manifest('alpha', { description: 'Blue\r\ncalm' }) }]);
    const { status, stderr } = run(bad);
    assert.equal(status, 1);
    assert.match(stderr, /description holds control or direction characters/);
  });

  test('a null description is left out', () => {
    const dir = fixture([{ id: 'alpha', manifest: manifest('alpha', { description: null }) }]);
    assert.equal(run(dir).status, 0);
    assert.equal('description' in readIndex(dir)[0], false);
  });

  test('sdk ranges are caret ranges that accept the given SDK', () => {
    const cases = [
      ['^2.0', '2.0.0', true],
      ['^2.0', '2.9.1', true],
      ['^2.0.1', '2.0.0', false],
      ['^2.0.0', '2.0.0', true],
      ['^2.1', '2.0.0', false],
      ['^2.0', '3.0.0', false],
      ['^1.3', '2.0.0', false],
      ['^0.2', '0.2.5', true],
      ['^0.2', '0.3.0', false],
      ['^0.0.3', '0.0.3', true],
      ['^0.0.3', '0.0.4', false],
      ['^0.0', '0.0.9', true],
      ['^0.0', '0.1.0', false],
    ];
    for (const [sdkVersion, sdk, ok] of cases) {
      const dir = fixture([{ id: 'alpha', manifest: manifest('alpha', { sdkVersion }) }]);
      const { status, stderr } = run(dir, BASE, sdk);
      assert.equal(status, ok ? 0 : 1, `${sdkVersion} against ${sdk}: ${stderr}`);
      if (!ok) assert.match(stderr, /sdkVersion/);
    }
  });

  test('sdk ranges outside the caret form fail', () => {
    for (const sdkVersion of [
      '>=*',
      '^*',
      '^1.2.3-01',
      '^2.0.0-rc.1',
      '^2',
      '2.0',
      '~2.0',
      '>=2.0.0',
      '^2.0, <3',
      '^02.0',
      '^2.x',
      '^18446744073709551616.0',
      '',
    ]) {
      const dir = fixture([{ id: 'alpha', manifest: manifest('alpha', { sdkVersion }) }]);
      const { status, stderr } = run(dir);
      assert.equal(status, 1, `[${sdkVersion}]`);
      assert.match(stderr, /sdkVersion/, `[${sdkVersion}]`);
    }
  });

  test('a missing or malformed --sdk fails', () => {
    const dir = fixture([{ id: 'alpha', manifest: manifest('alpha') }]);
    assert.equal(run(dir, BASE, '2.0').status, 1);
    const result = spawnSync(
      process.execPath,
      [script, '--packages', 'dist/themes', '--themes', 'themes', '--base', BASE, '--out', 'dist/catalog'],
      { cwd: dir, encoding: 'utf8' },
    );
    assert.equal(result.status, 1);
    assert.match(result.stderr, /--sdk is required/);
  });

  test('--out may not overlap the inputs', () => {
    const dir = fixture([{ id: 'alpha', manifest: manifest('alpha') }]);
    for (const out of ['dist/themes', 'dist/themes/sub', 'themes', 'themes/alpha', 'dist', '.']) {
      const { status, stderr } = run(dir, BASE, '2.0.0', out);
      assert.equal(status, 1, out);
      assert.match(stderr, /--out .* must not be inside, equal to or a parent of/, out);
    }
    assert.equal(existsSync(join(dir, 'dist', 'themes', 'alpha.nullradix')), true);
  });

  test('a package of exactly 20 MiB passes', () => {
    const exact = fixture([{ id: 'alpha', manifest: manifest('alpha'), bytes: Buffer.alloc(20 * 1024 * 1024) }]);
    assert.equal(run(exact).status, 0);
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
