// INAPI trademarks from datos.gob.cl (CKAN, licence CC0).
// Two datasets: "registros-de-marcas" (registered, one file per year since 2009)
// and "solicitudes-de-marcas" (applications, one file per filing year).
// Each file is also loaded into CKAN's datastore, so it can be paged as JSON.

const CKAN = 'https://datos.gob.cl/api/3/action';
export const DATASETS = ['registros-de-marcas', 'solicitudes-de-marcas'];
const FIELDS = [
  'ApplicationNumber', 'RegistrationNumber', 'NizaClasses', 'Applicants', 'FilingDate',
  'ExpirationDate', 'BrandName', 'SignType', 'Status', 'LastUpdatedDate',
];
const PAGE = 32000; // CKAN's maximum page size

async function getJson(url, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'chile-name-validator-import' } });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      const body = await res.json();
      if (!body.success) throw new Error(`CKAN error for ${url}: ${JSON.stringify(body.error)}`);
      return body.result;
    } catch (err) {
      if (i >= tries) throw err;
      await new Promise((r) => setTimeout(r, 2000 * i));
    }
  }
}

const day = (v) => (v ? String(v).slice(0, 10) : '');
const classes = (v) =>
  String(v ?? '')
    .split(/[ ,;]+/)
    .map((c) => parseInt(c, 10))
    .filter((n) => n >= 1 && n <= 45)
    .sort((a, b) => a - b)
    .join(' ');
// "(DE) JM Holding GmbH; (CL) Pedro Pérez" -> "JM Holding GmbH; Pedro Pérez"
const owners = (v) => String(v ?? '').replace(/\(\w{2}\)\s*/g, '').trim();

export function toMark(row) {
  const name = String(row.BrandName ?? '').trim();
  if (!name) return null;
  return {
    app_no: String(row.ApplicationNumber ?? '').trim(),
    reg_no: String(row.RegistrationNumber ?? '').trim(),
    name,
    classes: classes(row.NizaClasses),
    status: String(row.Status ?? '').trim(),
    owner: owners(row.Applicants),
    filed: day(row.FilingDate),
    expires: day(row.ExpirationDate),
    sign_type: String(row.SignType ?? '').trim(),
    updated: String(row.LastUpdatedDate ?? ''),
  };
}

/** Every datastore resource of the INAPI datasets, registrations first. */
export async function listResources() {
  const out = [];
  for (const id of DATASETS) {
    const pkg = await getJson(`${CKAN}/package_show?id=${id}`);
    for (const r of pkg.resources) if (r.datastore_active) out.push({ dataset: id, id: r.id, name: r.name });
  }
  return out;
}

async function* resourceRows(resourceId, limit) {
  for (let offset = 0; ; offset += PAGE) {
    const size = limit ? Math.min(PAGE, limit - offset) : PAGE;
    if (size <= 0) return;
    const url = `${CKAN}/datastore_search?resource_id=${resourceId}&limit=${size}&offset=${offset}&fields=${FIELDS.join(',')}`;
    const { records } = await getJson(url);
    yield* records;
    if (records.length < size) return;
  }
}

/**
 * All marks, one per application number. The same mark appears in both datasets
 * (filed one year, registered another); the most recently updated record wins.
 */
export async function loadMarks({ limitPerFile, log = console.error } = {}) {
  const byApp = new Map();
  const resources = await listResources();
  for (const res of resources) {
    let n = 0;
    for await (const row of resourceRows(res.id, limitPerFile)) {
      const mark = toMark(row);
      if (!mark) continue;
      n++;
      const key = mark.app_no || `${res.id}:${n}`;
      const prev = byApp.get(key);
      if (!prev || mark.updated >= prev.updated) byApp.set(key, mark);
    }
    log(`inapi: ${res.dataset} ${res.name}: ${n} rows`);
  }
  return [...byApp.values()];
}
