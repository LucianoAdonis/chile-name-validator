// The browser search module, run in Node against the sample index with a file-backed fetch.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { categoryById } from '../site/js/core/categories.js';

before(() => {
  execFileSync('node', ['scripts/build-index/run.mjs', '--sample', '--out', 'build/sample-index']);
  globalThis.fetch = async (url) => {
    try {
      const body = await readFile(`build/sample-${String(url).split('?')[0]}`, 'utf8');
      return new Response(body, { status: 200 });
    } catch {
      return new Response('', { status: 404 });
    }
  };
});

test('a registered mark in the same class is red', async () => {
  const { searchMarks } = await import('../site/js/search.js');
  const r = await searchMarks('Kumelen', categoryById('software'));
  assert.equal(r.level, 'red');
  assert.equal(r.hits[0].name, 'Kumelen');
});

test('sound-alike spelling still finds the company, and a denied mark is not indexed at all', async () => {
  const { searchMarks, searchCompanies } = await import('../site/js/search.js');
  const c = await searchCompanies('Kafe Tostado', categoryById('cafe'));
  assert.equal(c.hits[0].name, 'CAFE TOSTADO SPA');
  assert.equal(c.level, 'red');
  const m = await searchMarks('Cafe Tostados', categoryById('cafe'));
  assert.ok(!m.hits.some((h) => h.name === 'CAFÈ TOSTADOS'), 'refused marks are dropped at build time');
});

test('a name with no shard is simply clean', async () => {
  const { searchMarks } = await import('../site/js/search.js');
  const r = await searchMarks('Zqxwvy', categoryById('software'));
  assert.equal(r.level, 'green');
  assert.deepEqual(r.hits, []);
});
