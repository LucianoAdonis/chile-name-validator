#!/usr/bin/env node
// Build the static search index into site/index/.
//   node scripts/build-index/run.mjs                 # everything, from the live sources
//   node scripts/build-index/run.mjs --limit 2000    # a quick trial with real data
//   node scripts/build-index/run.mjs --sample        # the tiny fixture index, offline
import { parseArgs } from 'node:util';
import { readFile } from 'node:fs/promises';
import { loadMarks, toMark } from './inapi.mjs';
import { FILES, download, fileLines, readActivities, readCompanies, zipLines } from './sii.mjs';
import { writeMeta, writeShards } from './shards.mjs';
import { isLiveMark } from '../../site/js/core/score.js';

const { values } = parseArgs({
  options: {
    out: { type: 'string', default: 'site/index' },
    downloads: { type: 'string', default: 'build/downloads' },
    limit: { type: 'string' },
    sample: { type: 'boolean', default: false },
  },
});
const limit = values.limit ? Number(values.limit) : undefined;
const fixtures = new URL('../../test/fixtures/', import.meta.url).pathname;
const now = new Date().toISOString();

let marks;
let companies;
if (values.sample) {
  marks = JSON.parse(await readFile(fixtures + 'marks.json', 'utf8')).map(toMark).filter(Boolean);
  const acts = await readActivities(fileLines(fixtures + 'PUB_NOM_ACTECOS.txt'));
  companies = readCompanies(fileLines(fixtures + 'PUB_NOMBRES_PJ.txt'), acts);
} else {
  marks = await loadMarks({ limitPerFile: limit });
  const namesZip = await download(FILES.names, values.downloads);
  const actsZip = await download(FILES.activities, values.downloads);
  const acts = await readActivities(zipLines(actsZip, `${FILES.activities}.txt`));
  console.error(`sii: activities for ${acts.size} RUTs`);
  companies = readCompanies(zipLines(namesZip, `${FILES.names}.txt`), acts);
  if (limit) companies = take(companies, limit);
}

// Only marks that still protect a name go in: refused, lapsed and abandoned ones
// cannot block anyone, and dropping them halves the trademark index.
const allMarks = marks.length;
marks = marks.filter((mk) => isLiveMark(mk));
console.error(`marks: ${marks.length} of ${allMarks} are in force`);
const m = await writeShards('marks', marks, values.out);
console.error(`marks: ${m.rows} rows in ${m.shards} shards, ${(m.bytes / 1e6).toFixed(1)} MB`);
const c = await writeShards('companies', companies, values.out);
console.error(`companies: ${c.rows} rows in ${c.shards} shards, ${(c.bytes / 1e6).toFixed(1)} MB`);
await writeMeta(values.out, {
  built: now,
  sample: values.sample,
  marks: { rows: m.rows, source: 'INAPI vía datos.gob.cl (CC0)' },
  companies: { rows: c.rows, source: 'SII, nóminas de personas jurídicas' },
});

async function* take(it, n) {
  let i = 0;
  for await (const x of it) {
    if (i++ >= n) return;
    yield x;
  }
}
