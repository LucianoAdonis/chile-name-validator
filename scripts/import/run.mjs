#!/usr/bin/env node
// Build the search index as SQL files.
//   node scripts/import/run.mjs --source all|inapi|sii [--out build/sql] [--limit 1000]
// Then load them: scripts/import/load.sh build/sql [--remote]
import { parseArgs } from 'node:util';
import path from 'node:path';
import { loadMarks } from './inapi.mjs';
import { FILES, download, readActivities, readCompanies, zipLines } from './sii.mjs';
import { writeTableSql } from './sql.mjs';

const { values } = parseArgs({
  options: {
    source: { type: 'string', default: 'all' },
    out: { type: 'string', default: 'build/sql' },
    downloads: { type: 'string', default: 'build/downloads' },
    limit: { type: 'string' }, // rows per INAPI file, for a quick trial run
  },
});
const limit = values.limit ? Number(values.limit) : undefined;
const doInapi = ['all', 'inapi'].includes(values.source);
const doSii = ['all', 'sii'].includes(values.source);

if (doInapi) {
  const marks = await loadMarks({ limitPerFile: limit });
  const { files, rows } = await writeTableSql('marks', marks, path.join(values.out), { source: 'datos.gob.cl INAPI (CC0)' });
  console.error(`marks: ${rows} rows in ${files.length} SQL files`);
}

if (doSii) {
  const namesZip = await download(FILES.names, values.downloads);
  const actsZip = await download(FILES.activities, values.downloads);
  const activities = await readActivities(zipLines(actsZip, `${FILES.activities}.txt`));
  console.error(`sii: activities for ${activities.size} RUTs`);
  let companies = readCompanies(zipLines(namesZip, `${FILES.names}.txt`), activities);
  if (limit) companies = take(companies, limit);
  const { files, rows } = await writeTableSql('companies', companies, path.join(values.out), { source: 'SII nóminas de personas jurídicas' });
  console.error(`companies: ${rows} rows in ${files.length} SQL files`);
}

async function* take(it, n) {
  let i = 0;
  for await (const x of it) {
    if (i++ >= n) return;
    yield x;
  }
}
