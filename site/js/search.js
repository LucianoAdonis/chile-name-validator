// Trademark and company lookups against the static index in /index/ (built by
// scripts/build-index). Fetches only the shards the name's search keys point to.
import { searchKeys } from './core/normalize.js';
import { nameSimilarity } from './core/similarity.js';
import { rateCompany, rateMark, sortHits, worst } from './core/score.js';

const SHARD_PREFIX = 4;
const SHOWN = 12;
const shardCache = new Map();

async function shard(kind, id) {
  const key = `${kind}/${id}`;
  if (!shardCache.has(key)) {
    shardCache.set(
      key,
      fetch(`index/${key}.json`).then((res) => {
        if (res.status === 404) return []; // no name in Chile starts with these sounds
        if (!res.ok) throw new Error(`Índice no disponible (${res.status})`);
        return res.json();
      }),
    );
  }
  return shardCache.get(key);
}

/**
 * Rows whose keys start with one of the query's keys ("kafe" finds "kafetostado"),
 * each row once. Rows are arrays; column 0 is the name, and its keys are
 * recomputed here rather than stored in the index.
 */
export async function candidates(kind, name) {
  const keys = searchKeys(name);
  const ids = [...new Set(keys.map((k) => k.slice(0, SHARD_PREFIX)))];
  const lists = await Promise.all(ids.map((id) => shard(kind, id)));
  const seen = new Set();
  const out = [];
  for (const list of lists) {
    for (const row of list) {
      const id = `${row[0]}|${row[1]}|${row[3]}`;
      if (seen.has(id)) continue;
      const rowKeys = searchKeys(row[0]);
      if (!keys.some((k) => rowKeys.some((rk) => rk.startsWith(k)))) continue;
      seen.add(id);
      out.push(row);
    }
  }
  return out;
}

const tooShort = { level: 'unknown', hits: [], note: 'El nombre es muy corto o genérico para buscar.' };

export async function searchMarks(name, category) {
  if (!searchKeys(name).length) return tooShort;
  const rows = await candidates('marks', name);
  const hits = rows.map(([n, classes, status, appNo, regNo, expires, owner]) =>
    rateMark(
      {
        name: n,
        classes: String(classes ?? '').split(' ').filter(Boolean).map(Number),
        status,
        appNo,
        regNo,
        expires,
        owner,
        similarity: nameSimilarity(name, n),
      },
      category,
    ),
  );
  const relevant = sortHits(hits.filter((h) => h.similarity >= 0.6)).slice(0, SHOWN);
  return { level: worst(relevant.map((h) => h.level)), hits: relevant, scanned: rows.length };
}

export async function searchCompanies(name, category) {
  if (!searchKeys(name).length) return tooShort;
  const rows = await candidates('companies', name);
  const hits = rows.map(([n, rut, activities, active, started]) =>
    rateCompany(
      {
        name: n,
        rut,
        activities: String(activities ?? '').split(' ').filter(Boolean),
        active: active === 1,
        started,
        similarity: nameSimilarity(name, n),
      },
      category,
    ),
  );
  const relevant = sortHits(hits.filter((h) => h.similarity >= 0.6)).slice(0, SHOWN);
  return { level: worst(relevant.map((h) => h.level)), hits: relevant, scanned: rows.length };
}

export async function indexMeta() {
  const res = await fetch('index/meta.json');
  return res.ok ? res.json() : null;
}
