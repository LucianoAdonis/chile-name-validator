// SII "Personas Jurídicas y Empresas" nóminas: tab-separated TXT inside ZIP files.
//   PUB_NOMBRES_PJ.zip  -> PUB_NOMBRES_PJ.txt:  RUT DV COD_SUBTIPO RAZON_SOCIAL FECHA_INICIO_VIG FECHA_TG_VIG
//   PUB_NOM_ACTECOS.zip -> PUB_NOM_ACTECOS.txt: RUT DV CODIGO ACTIVIDAD DESC... FECHA AFECTA A IVA CATEGORIA
// Columns are found by header name, so a reordered file still loads; a renamed
// column fails loudly with the headers it did find.
import { spawn } from 'node:child_process';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import readline from 'node:readline';
import path from 'node:path';

const BASE = 'https://www.sii.cl/estadisticas/nominas/';
export const FILES = { names: 'PUB_NOMBRES_PJ', activities: 'PUB_NOM_ACTECOS' };

export async function download(name, dir) {
  await mkdir(dir, { recursive: true });
  const target = path.join(dir, `${name}.zip`);
  const res = await fetch(`${BASE}${name}.zip`, { headers: { 'user-agent': 'chile-name-validator-import' } });
  if (!res.ok) throw new Error(`SII ${name}.zip: HTTP ${res.status}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(target));
  return target;
}

/**
 * Lines of one member of a ZIP, read with the system's unzip (present on every CI runner).
 * A generator, so nothing starts reading until the consumer does: a readline
 * interface created early drops the lines it emits before iteration begins.
 */
export async function* zipLines(zipPath, member) {
  const child = spawn('unzip', ['-p', zipPath, member]);
  child.stderr.on('data', (d) => process.stderr.write(d));
  // Read as Latin-1, then repair lines that were really UTF-8 (see fixEncoding).
  child.stdout.setEncoding('latin1');
  for await (const line of readline.createInterface({ input: child.stdout, crlfDelay: Infinity })) yield fixEncoding(line);
}

/** Same, for a plain text file (tests and local trials). */
export async function* fileLines(file) {
  for await (const line of readline.createInterface({ input: createReadStream(file, 'latin1'), crlfDelay: Infinity })) yield fixEncoding(line);
}

/**
 * The SII files are mostly Latin-1, but some rows carry UTF-8 bytes, which read as
 * Latin-1 turn "CAFÉ" into "CAFÃ\u0089". When a line has that pattern and its bytes
 * are valid UTF-8, use the UTF-8 reading.
 */
export function fixEncoding(line) {
  if (!/[\u00c2-\u00f4][\u0080-\u00bf]/.test(line)) return line;
  const utf8 = Buffer.from(line, 'latin1').toString('utf8');
  return utf8.includes('\ufffd') ? line : utf8;
}

const norm = (h) => h.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z]/g, '');

export function columnIndex(header, wanted) {
  const cols = header.split('\t').map(norm);
  const out = {};
  for (const [key, aliases] of Object.entries(wanted)) {
    const i = cols.findIndex((c) => aliases.includes(c));
    if (i < 0) throw new Error(`SII file: no column for "${key}" (looked for ${aliases.join('/')}); found: ${cols.join(', ')}`);
    out[key] = i;
  }
  return out;
}

// "01-01-1993" -> "1993-01-01"
const isoDay = (v) => {
  const m = /^(\d{2})-(\d{2})-(\d{4})/.exec(v ?? '');
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
};

/** Map of RUT -> set of 6-digit activity codes. */
export async function readActivities(lines) {
  const byRut = new Map();
  let idx = null;
  for await (const line of lines) {
    if (!idx) {
      idx = columnIndex(line, { rut: ['RUT'], code: ['CODIGOACTIVIDAD', 'CODACTIVIDAD', 'ACTECO'] });
      continue;
    }
    const f = line.split('\t');
    const rut = f[idx.rut]?.trim();
    const code = f[idx.code]?.trim();
    if (!rut || !code) continue;
    let set = byRut.get(rut);
    if (!set) byRut.set(rut, (set = new Set()));
    set.add(code);
  }
  return byRut;
}

/** Companies from the names file, joined with their activities. */
export async function* readCompanies(lines, activities, { includeInactive = false } = {}) {
  let idx = null;
  for await (const line of lines) {
    if (!idx) {
      idx = columnIndex(line, {
        rut: ['RUT'],
        dv: ['DV'],
        name: ['RAZONSOCIAL'],
        start: ['FECHAINICIOVIG', 'FECHAINICIOACTIVIDADES', 'FECHAINICIO'],
        end: ['FECHATGVIG', 'FECHATERMINOGIRO', 'FECHATG'],
      });
      continue;
    }
    const f = line.split('\t');
    const name = f[idx.name]?.trim();
    const rut = f[idx.rut]?.trim();
    if (!name || !rut || /^PRUEBA PJ/.test(name)) continue;
    const active = !(f[idx.end] ?? '').trim();
    if (!active && !includeInactive) continue;
    yield {
      rut: `${rut}-${(f[idx.dv] ?? '').trim()}`,
      name,
      activities: [...(activities.get(rut) ?? [])].join(' '),
      active: active ? 1 : 0,
      started: isoDay(f[idx.start]),
    };
  }
}
