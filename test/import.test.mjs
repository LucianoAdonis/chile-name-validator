import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, rm } from 'node:fs/promises';
import { toMark } from '../scripts/build-index/inapi.mjs';
import { columnIndex, fileLines, readActivities, readCompanies } from '../scripts/build-index/sii.mjs';
import { writeShards } from '../scripts/build-index/shards.mjs';

const fx = new URL('./fixtures/', import.meta.url).pathname;
const lines = (f) => fileLines(fx + f);

test('INAPI rows become marks with clean classes, owners and dates', async () => {
  const rows = JSON.parse(await readFile(fx + 'marks.json', 'utf8'));
  const m = toMark(rows[0]);
  assert.equal(m.name, 'RENOLIT');
  assert.equal(m.classes, '1 2 6 12 16 17 19 24 27 41 42');
  assert.equal(m.owner, 'JM Holding GmbH & Co. KGaa');
  assert.equal(m.expires, '2036-05-11');
  assert.equal(toMark({ BrandName: '  ' }), null);
});

test('SII files join names to activity codes and skip test rows and closed companies', async () => {
  const acts = await readActivities(lines('PUB_NOM_ACTECOS.txt'));
  assert.deepEqual([...acts.get('76000001')].sort(), ['107900', '561000']);
  const companies = [];
  for await (const c of readCompanies(lines('PUB_NOMBRES_PJ.txt'), acts)) companies.push(c);
  const names = companies.map((c) => c.name);
  assert.ok(names.includes('CAFE TOSTADO SPA'));
  assert.ok(!names.some((n) => n.startsWith('PRUEBA PJ')));
  assert.ok(!names.includes('SOC COMERCIAL PUMPIN E HIJOS LIMITADA'), 'closed companies are skipped');
  const cafe = companies.find((c) => c.name === 'CAFE TOSTADO SPA');
  assert.equal(cafe.rut, '76000001-5');
  assert.equal(cafe.started, '2021-03-15');
});

test('SII column lookup fails loudly when a column is renamed', () => {
  assert.throws(() => columnIndex('RUT\tDV\tNOMBRE', { name: ['RAZONSOCIAL'] }), /no column for "name".*found: RUT, DV, NOMBRE/);
});

test('shards hold each record under every key prefix, and skip unsearchable names', async () => {
  const out = 'build/test-index';
  await rm(out, { recursive: true, force: true });
  const { rows, shards } = await writeShards('marks', [{ name: 'Café Tostado', classes: '30', app_no: '1' }, { name: 'A' }], out);
  assert.equal(rows, 1, 'a name with no searchable words is skipped');
  assert.ok(shards >= 2);
  const kafe = JSON.parse(await readFile(`${out}/marks/kafe.json`, 'utf8'));
  assert.equal(kafe[0][0], 'Café Tostado');
  const tost = JSON.parse(await readFile(`${out}/marks/tost.json`, 'utf8'));
  assert.equal(tost.length, 1);
});

test('SII lines that are really UTF-8 are repaired, real Latin-1 is left alone', async () => {
  const { fixEncoding } = await import('../scripts/build-index/sii.mjs');
  const asLatin1 = (t) => Buffer.from(t, 'utf8').toString('latin1');
  assert.equal(fixEncoding(asLatin1('76000002\t1\tCAFÉ & TOSTADO SPA')), '76000002\t1\tCAFÉ & TOSTADO SPA');
  assert.equal(fixEncoding(asLatin1('KAFETÁ SPA')), 'KAFETÁ SPA');
  assert.equal(fixEncoding('PEÑALOLÉN LTDA'), 'PEÑALOLÉN LTDA');
  assert.equal(fixEncoding('CAFE TOSTADO SPA'), 'CAFE TOSTADO SPA');
});
