// Writes the index as SQL files for `wrangler d1 execute --file`.
// Rows go into *_next tables; the last file swaps them in, so the live site
// keeps answering from the old data until the new data is complete.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { searchKeys } from '../../src/match/normalize.js';

const ROWS_PER_INSERT = 150; // keeps each statement well under D1's 100 KB limit
const BYTES_PER_FILE = 40 * 1024 * 1024;

const q = (v) => (v === null || v === undefined || v === '' ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`);
const n = (v) => (Number.isFinite(v) ? String(v) : 'NULL');

export const TABLES = {
  marks: {
    columns: ['id', 'app_no', 'reg_no', 'name', 'classes', 'status', 'owner', 'filed', 'expires', 'sign_type'],
    values: (r) => [n(r.id), q(r.app_no), q(r.reg_no), q(r.name), q(r.classes), q(r.status), q(r.owner), q(r.filed), q(r.expires), q(r.sign_type)],
    create: (t) => `CREATE TABLE ${t} (id INTEGER PRIMARY KEY, app_no TEXT, reg_no TEXT, name TEXT NOT NULL, classes TEXT, status TEXT, owner TEXT, filed TEXT, expires TEXT, sign_type TEXT);`,
  },
  companies: {
    columns: ['id', 'rut', 'name', 'activities', 'active', 'started'],
    values: (r) => [n(r.id), q(r.rut), q(r.name), q(r.activities), n(r.active), q(r.started)],
    create: (t) => `CREATE TABLE ${t} (id INTEGER PRIMARY KEY, rut TEXT, name TEXT NOT NULL, activities TEXT, active INTEGER, started TEXT);`,
  },
};

/**
 * table: 'marks' | 'companies'; rows: iterable or async iterable of plain objects.
 * Returns the list of SQL files to run, in order.
 */
export async function writeTableSql(table, rows, outDir, { source }) {
  const spec = TABLES[table];
  const next = `${table}_next`;
  await mkdir(outDir, { recursive: true });
  const files = [];
  let buf = [
    'CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);',
    `DROP TABLE IF EXISTS ${next};`,
    `DROP TABLE IF EXISTS ${next}_fts;`,
    spec.create(next),
    `CREATE VIRTUAL TABLE ${next}_fts USING fts5(keys, content='', tokenize='unicode61');`,
  ].join('\n') + '\n';
  let rowsBuf = [];
  let ftsBuf = [];
  let id = 0;

  const flushFile = async () => {
    const file = path.join(outDir, `${table}-${String(files.length + 1).padStart(4, '0')}.sql`);
    await writeFile(file, buf);
    files.push(file);
    buf = '';
  };
  const flushRows = async () => {
    if (!rowsBuf.length) return;
    buf += `INSERT INTO ${next} (${spec.columns.join(',')}) VALUES\n${rowsBuf.join(',\n')};\n`;
    buf += `INSERT INTO ${next}_fts (rowid, keys) VALUES\n${ftsBuf.join(',\n')};\n`;
    rowsBuf = [];
    ftsBuf = [];
    if (buf.length > BYTES_PER_FILE) await flushFile();
  };

  for await (const row of rows) {
    const keys = searchKeys(row.name);
    if (!keys.length) continue;
    id++;
    rowsBuf.push(`(${spec.values({ ...row, id }).join(',')})`);
    ftsBuf.push(`(${id},${q(keys.join(' '))})`);
    if (rowsBuf.length >= ROWS_PER_INSERT) await flushRows();
  }
  await flushRows();

  const now = new Date().toISOString();
  buf += [
    `DROP TABLE IF EXISTS ${table};`,
    `DROP TABLE IF EXISTS ${table}_fts;`,
    `ALTER TABLE ${next} RENAME TO ${table};`,
    `ALTER TABLE ${next}_fts RENAME TO ${table}_fts;`,
    `INSERT OR REPLACE INTO meta (key, value) VALUES (${q(`${table}_rows`)}, ${q(String(id))}), (${q(`${table}_loaded`)}, ${q(now)}), (${q(`${table}_source`)}, ${q(source)});`,
  ].join('\n') + '\n';
  await flushFile();
  return { files, rows: id };
}
