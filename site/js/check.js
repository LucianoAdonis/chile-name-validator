// One full check, run in the browser. Trademarks and companies come from the
// static index; domains and web search come from the Worker (they need a server).
// A failing source marks its own section "unknown" and never sinks the report.
import { coreName, DESCRIPTIVE, significantWords } from './core/normalize.js';
import { worst } from './core/score.js';
import { searchCompanies, searchMarks } from './search.js';
import { fetchDomains, fetchWeb } from './api.js';
import { currentUtm, estimateCosts } from './costs.js';

async function safe(fn) {
  try {
    return await fn();
  } catch (err) {
    return { level: 'unknown', hits: [], error: String(err.message ?? err) };
  }
}

function socialLinks(handle) {
  const h = encodeURIComponent(handle);
  return [
    { platform: 'Instagram', url: `https://www.instagram.com/${h}/` },
    { platform: 'TikTok', url: `https://www.tiktok.com/@${h}` },
    { platform: 'Facebook', url: `https://www.facebook.com/${h}` },
    { platform: 'X', url: `https://x.com/${h}` },
    { platform: 'LinkedIn', url: `https://www.linkedin.com/company/${h}/` },
    { platform: 'YouTube', url: `https://www.youtube.com/@${h}` },
  ];
}

export async function runCheck({ name, category, tlds }) {
  const core = coreName(name);
  const handle = core.replace(/ /g, '');

  const [trademarks, companies, domains, web, utm] = await Promise.all([
    safe(() => searchMarks(name, category)),
    safe(() => searchCompanies(name, category)),
    safe(() => fetchDomains(name, tlds)),
    safe(() => fetchWeb(name, category?.label ?? '')),
    currentUtm(),
  ]);
  // No search key on the Worker is a setting, not a failure: the page offers a manual search.
  if (web.level === 'unknown' && !web.error) web.level = 'manual';
  web.manual ??= `https://www.google.com/search?q=${encodeURIComponent(`"${name}" Chile`)}`;
  domains.cl ??= [];
  domains.others ??= [];

  // INAPI refuses marks that only describe the product or service.
  const words = significantWords(name);
  const warnings = [];
  if (!words.length || words.every((w) => DESCRIPTIVE.has(w))) {
    warnings.push('El nombre es genérico o descriptivo: INAPI suele rechazar marcas que solo describen el producto o servicio.');
  }

  const levels = [trademarks.level, companies.level, domains.level, web.level].map((l) => (l === 'unknown' ? 'green' : l));
  return {
    name,
    core,
    category,
    overall: worst([...levels, warnings.length ? 'amber' : 'green']),
    warnings,
    checkedAt: new Date().toISOString(),
    trademarks,
    companies,
    domains,
    web,
    social: handle ? socialLinks(handle) : [],
    handle,
    costs: estimateCosts(category, utm, domains.cl[0]?.status === 'registered', handle),
    links: {
      inapi: 'https://buscadormarcas.inapi.cl/Marca/BuscarMarca.aspx',
      combined: 'https://www.registrodeempresasysociedades.cl/MarcaDominio.aspx',
      nic: `https://www.nic.cl/registry/Whois.do?d=${encodeURIComponent(`${handle}.cl`)}`,
    },
  };
}
