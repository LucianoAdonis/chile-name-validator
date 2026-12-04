// One full check of a candidate name. Sources run in parallel; one failing
// source marks its own section "unknown" and never sinks the whole report.
import { coreName, DESCRIPTIVE, significantWords } from './match/normalize.js';
import { worst } from './match/score.js';
import { categoryById } from './data/categories.js';
import { searchCompanies, searchMarks, indexStatus } from './sources/index-search.js';
import { domainLabels } from './sources/whois.js';
import { checkRdap, loadBootstrap } from './sources/rdap.js';
import { searchWeb, socialLinks } from './sources/web.js';

export const DEFAULT_TLDS = ['com'];
const ALLOWED_TLDS = /^[a-z]{2,24}$/;

export function parseRequest(params) {
  const name = String(params.get('name') ?? '').trim().slice(0, 80);
  const category = categoryById(String(params.get('category') ?? ''));
  const tlds = String(params.get('tlds') ?? DEFAULT_TLDS.join(','))
    .split(',')
    .map((t) => t.trim().toLowerCase().replace(/^\./, ''))
    .filter((t) => ALLOWED_TLDS.test(t) && t !== 'cl')
    .slice(0, 5);
  return { name, category, tlds };
}

async function safe(fn) {
  try {
    return await fn();
  } catch (err) {
    return { level: 'unknown', hits: [], error: String(err.message ?? err) };
  }
}

/**
 * deps: { db, checkCl(domain), braveKey, now }
 * checkCl is injected so the .cl socket code stays out of unit tests.
 */
export async function runCheck({ name, category, tlds }, deps) {
  const core = coreName(name);
  const labels = domainLabels(core);
  const primary = labels[0];

  const domainsTask = safe(async () => {
    const bootstrap = tlds.length ? await loadBootstrap().catch(() => null) : null;
    const cl = await Promise.all(labels.map((l) => deps.checkCl(`${l}.cl`)));
    const others = primary ? await Promise.all(tlds.map((t) => checkRdap(`${primary}.${t}`, bootstrap ?? undefined))) : [];
    const clMain = cl[0];
    // Only the main .cl decides the light: a taken .cl is a real cost, a taken .com is common.
    const level = !clMain ? 'unknown' : clMain.status === 'available' ? 'green' : clMain.status === 'registered' ? 'amber' : 'unknown';
    return { level, cl, others };
  });

  const [trademarks, companies, domains, web, index] = await Promise.all([
    safe(() => searchMarks(deps.db, name, category)),
    safe(() => searchCompanies(deps.db, name, category)),
    domainsTask,
    safe(() => searchWeb(name, category, deps.braveKey)),
    indexStatus(deps.db),
  ]);

  // INAPI refuses marks that only describe the product ("Café Tostado" for coffee).
  const words = significantWords(name);
  const warnings = [];
  if (!words.length || words.every((w) => DESCRIPTIVE.has(w))) {
    warnings.push('El nombre es genérico o descriptivo: INAPI suele rechazar marcas que solo describen el producto o servicio.');
  }

  const social = primary ? socialLinks(primary.replace(/-/g, '')) : [];
  const levels = [trademarks.level, companies.level, domains.level, web.level].map((l) => (l === 'unknown' ? 'green' : l));
  const overall = worst([...levels, warnings.length ? 'amber' : 'green']);

  return {
    name,
    core,
    category: category ? { id: category.id, label: category.label, nice: category.nice, ciiu: category.ciiu } : null,
    overall,
    warnings,
    checkedAt: (deps.now ?? new Date()).toISOString(),
    trademarks,
    companies,
    domains,
    web,
    social,
    index,
    links: {
      inapi: 'https://buscadormarcas.inapi.cl/Marca/BuscarMarca.aspx',
      combined: 'https://www.registrodeempresasysociedades.cl/MarcaDominio.aspx',
      nic: `https://www.nic.cl/registry/Whois.do?d=${encodeURIComponent(`${primary ?? ''}.cl`)}`,
    },
  };
}
