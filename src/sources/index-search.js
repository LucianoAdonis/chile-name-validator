// Trademark and company lookups against the D1 index built by the import job.
import { searchKeys } from '../match/normalize.js';
import { nameSimilarity } from '../match/similarity.js';
import { rateCompany, rateMark, sortHits, worst } from '../match/score.js';

const CANDIDATES = 300; // rows pulled from the index before scoring in code
const SHOWN = 12; // hits returned to the page

/** FTS5 query: any key, as a whole word or a prefix ("kafe" also finds "kafetostado"). */
export function ftsQuery(name) {
  const keys = searchKeys(name);
  if (!keys.length) return null;
  return keys.map((k) => `"${k}"*`).join(' OR ');
}

export async function searchMarks(db, name, category) {
  const query = ftsQuery(name);
  if (!query) return { level: 'unknown', hits: [], note: 'El nombre es muy corto o genérico para buscar.' };
  const { results } = await db
    .prepare(
      `SELECT m.* FROM marks_fts f JOIN marks m ON m.id = f.rowid
       WHERE marks_fts MATCH ?1 ORDER BY rank LIMIT ${CANDIDATES}`,
    )
    .bind(query)
    .all();
  const hits = results.map((r) =>
    rateMark(
      {
        name: r.name,
        appNo: r.app_no,
        regNo: r.reg_no,
        classes: (r.classes ?? '').split(' ').filter(Boolean).map(Number),
        status: r.status,
        owner: r.owner,
        filed: r.filed,
        expires: r.expires,
        signType: r.sign_type,
        similarity: nameSimilarity(name, r.name),
      },
      category,
    ),
  );
  const relevant = sortHits(hits.filter((h) => h.similarity >= 0.6)).slice(0, SHOWN);
  return { level: worst(relevant.map((h) => h.level)), hits: relevant, scanned: results.length };
}

export async function searchCompanies(db, name, category) {
  const query = ftsQuery(name);
  if (!query) return { level: 'unknown', hits: [], note: 'El nombre es muy corto o genérico para buscar.' };
  const { results } = await db
    .prepare(
      `SELECT c.* FROM companies_fts f JOIN companies c ON c.id = f.rowid
       WHERE companies_fts MATCH ?1 ORDER BY rank LIMIT ${CANDIDATES}`,
    )
    .bind(query)
    .all();
  const hits = results.map((r) =>
    rateCompany(
      {
        name: r.name,
        rut: r.rut,
        activities: (r.activities ?? '').split(' ').filter(Boolean),
        active: r.active === 1,
        started: r.started,
        similarity: nameSimilarity(name, r.name),
      },
      category,
    ),
  );
  const relevant = sortHits(hits.filter((h) => h.similarity >= 0.6)).slice(0, SHOWN);
  return { level: worst(relevant.map((h) => h.level)), hits: relevant, scanned: results.length };
}

export async function indexStatus(db) {
  try {
    const { results } = await db.prepare('SELECT key, value FROM meta').all();
    return Object.fromEntries(results.map((r) => [r.key, r.value]));
  } catch {
    return {};
  }
}
