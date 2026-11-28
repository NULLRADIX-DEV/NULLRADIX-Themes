import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { findConflicts } from './check-catalog-conflicts.mjs';

const exec = promisify(execFile);
const script = fileURLToPath(new URL('./check-catalog-conflicts.mjs', import.meta.url));
const entry = (id, version, sha) => ({ id, version, sha256: sha.repeat(64) });
const live = [entry('alpha', '1.0.0', 'a'), entry('beta', '2.0.0', 'b')];

let dir;
let server;
let base;

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'conflicts-'));
  server = createServer((request, response) => {
    if (request.url === '/live.json') response.end(JSON.stringify(live));
    else if (request.url === '/object.json') response.end('{}');
    else if (request.url === '/broken.json') response.end('nope');
    else if (request.url === '/error.json') {
      response.statusCode = 500;
      response.end();
    } else {
      response.statusCode = 404;
      response.end();
    }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.close();
  rmSync(dir, { recursive: true, force: true });
});

async function node(args) {
  try {
    const { stderr } = await exec(process.execPath, [script, ...args]);
    return { status: 0, stderr };
  } catch (error) {
    return { status: error.code, stderr: error.stderr };
  }
}

function run(local, path) {
  const file = join(dir, 'local.json');
  writeFileSync(file, JSON.stringify(local));
  return node([file, `${base}${path}`]);
}

describe('check-catalog-conflicts', () => {
  test('findConflicts flags only the same id and version with other contents', () => {
    assert.deepEqual(findConflicts([entry('alpha', '1.0.0', 'a')], live), []);
    assert.deepEqual(findConflicts([entry('alpha', '1.0.1', 'c')], live), []);
    assert.deepEqual(findConflicts([entry('gamma', '1.0.0', 'c')], live), []);
    assert.deepEqual(findConflicts([entry('alpha', '1.0.0', 'c'), entry('beta', '2.0.0', 'b')], live), ['alpha 1.0.0']);
    assert.deepEqual(findConflicts([{ id: 'alpha', version: '1.0.0', sha256: 'A'.repeat(64) }], live), []);
  });

  test('an unchanged or bumped theme passes', async () => {
    assert.equal((await run([entry('alpha', '1.0.0', 'a'), entry('beta', '2.1.0', 'c')], '/live.json')).status, 0);
  });

  test('changed contents without a version bump fail', async () => {
    const { status, stderr } = await run([entry('alpha', '1.0.0', 'c')], '/live.json');
    assert.equal(status, 1);
    assert.match(stderr, /bump version in the manifest.*alpha 1\.0\.0/);
  });

  test('a 404 means no live index and passes', async () => {
    const { status, stderr } = await run([entry('alpha', '1.0.0', 'c')], '/missing.json');
    assert.equal(status, 0);
    assert.match(stderr, /no live index yet/);
  });

  test('another error status fails', async () => {
    const { status, stderr } = await run([entry('alpha', '1.0.0', 'a')], '/error.json');
    assert.equal(status, 1);
    assert.match(stderr, /answered 500/);
  });

  test('a live index that is not a list is ignored', async () => {
    for (const path of ['/object.json', '/broken.json']) {
      const { status, stderr } = await run([entry('alpha', '1.0.0', 'c')], path);
      assert.equal(status, 0, path);
      assert.match(stderr, /not a list/, path);
    }
  });

  test('missing arguments fail', async () => {
    const result = await node([]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /usage:/);
  });
});
