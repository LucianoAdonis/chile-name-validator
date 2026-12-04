// Writes the search index as small static JSON files ("shards") for GitHub Pages.
//
// Every name gets a few phonetic search keys (see site/js/core/normalize.js).
// A record is stored in the shard of each of its keys, named after the key's
// first 4 characters: "kafetostado" lives in index/marks/kafe.json. The page
// computes the keys of the name the user typed, fetches 1 to 4 shards and does
// the rest in the browser. No database, nothing to pay for.
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { searchKeys } from '../../site/js/core/normalize.js';

export const SHARD_PREFIX = 4;
export const shardOf = (key) => key.slice(0, SHARD_PREFIX);

// Compact rows: arrays, not objects, so field names are not repeated a million times.
// The page reads them with the same column lists (site/js/search.js).
// The search keys are not stored: the page recomputes them from the name, which
// saves about a third of the index.
export const COLUMNS = {
  marks: ['name', 'classes', 'status', 'appNo', 'regNo', 'expires', 'owner'],
  companies: ['name', 'rut', 'activities', 'active', 'started'],
};

const ROW = {
  marks: (r) => [r.name, r.classes, r.status, r.app_no, r.reg_no, r.expires, (r.owner ?? '').slice(0, 60)],
  companies: (r) => [r.name, r.rut, r.activities, r.active, r.started],
};

/**
 * kind: 'marks' | 'companies'; rows: iterable or async iterable of plain records.
 * Replaces <outDir>/<kind>/ entirely. Returns { rows, shards, bytes }.
 */
export async function writeShards(kind, rows, outDir) {
  const shards = new Map();
  let count = 0;
  for await (const r of rows) {
    const keys = searchKeys(r.name);
    if (!keys.length) continue;
    count++;
    const row = ROW[kind](r);
    for (const shard of new Set(keys.map(shardOf))) {
      let list = shards.get(shard);
      if (!list) shards.set(shard, (list = []));
      list.push(row);
    }
  }
  const dir = path.join(outDir, kind);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  let bytes = 0;
  for (const [shard, list] of shards) {
    const body = JSON.stringify(list);
    bytes += body.length;
    await writeFile(path.join(dir, `${shard}.json`), body);
  }
  return { rows: count, shards: shards.size, bytes };
}

/** index/meta.json: what was loaded, when, from where. Shown in the page footer. */
export async function writeMeta(outDir, meta) {
  await mkdir(outDir, { recursive: true });
  await writeFile(path.join(outDir, 'meta.json'), JSON.stringify({ ...meta, columns: COLUMNS, shardPrefix: SHARD_PREFIX }, null, 1));
}
