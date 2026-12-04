// Builds a tiny local index from the fixtures, for `npm run db:sample` and the end-to-end test.
import { readFile } from 'node:fs/promises';
import { toMark } from '../../scripts/import/inapi.mjs';
import { fileLines, readActivities, readCompanies } from '../../scripts/import/sii.mjs';
import { writeTableSql } from '../../scripts/import/sql.mjs';

const here = new URL('.', import.meta.url).pathname;
const lines = (f) => fileLines(here + f);

const marks = JSON.parse(await readFile(here + 'marks.json', 'utf8')).map(toMark).filter(Boolean);
await writeTableSql('marks', marks, 'build/sample-sql', { source: 'fixtures' });
const acts = await readActivities(lines('PUB_NOM_ACTECOS.txt'));
await writeTableSql('companies', readCompanies(lines('PUB_NOMBRES_PJ.txt'), acts), 'build/sample-sql', { source: 'fixtures' });
console.error('sample SQL written to build/sample-sql');
