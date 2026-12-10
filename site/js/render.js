// Turns a check report into HTML. Every value from the data or the API goes through esc().

import { mainClasses } from './core/categories.js';
import { track } from './analytics.js';

const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const LABEL = { red: 'Conflicto', amber: 'Revisar', green: 'Libre', unknown: 'Sin respuesta', manual: 'Revisa a mano' };
const VERDICT = {
  red: ['ya tiene dueño', 'Hay una marca o empresa vigente casi igual en tu rubro. Mejor busca otro antes de invertir en él.'],
  amber: ['puede servir, con cuidado', 'Hay nombres parecidos o el .cl está tomado. Mira el detalle antes de decidir.'],
  green: ['se ve libre', 'No encontramos conflictos en las fuentes revisadas. Confírmalo en INAPI antes de inscribir.'],
};
const clp = (n) => `$${Math.round(n).toLocaleString('es-CL')}`;
const pill = (level) => `<span class="status ${esc(level)}">${LABEL[level] ?? esc(level)}</span>`;
const KIND = { same: 'Mismo nombre', sound: 'Suena igual', contains: 'Contiene el nombre', spelling: 'Se escribe parecido' };
const pct = (h) => `${KIND[h.kind] ?? 'Parecido'} (${Math.round((h.similarity ?? 0) * 100)}%)`;

function section({ id, title, why, block, body }) {
  const note = block.level !== 'manual' && (block.note || block.error) ? `<p class="note">${esc(block.note ?? friendlyError(block.error))}</p>` : '';
  return `<section class="section ${esc(block.level)}" id="${esc(id)}">
    <h3>${esc(title)} ${pill(block.level)}</h3>
    <p class="why">${esc(why)}</p>${note}${body}</section>`;
}

function classesText(category) {
  if (!category) return 'sin clases';
  const main = mainClasses(category);
  const rest = category.nice.filter((n) => !main.includes(n));
  return `clases Niza ${main.join(', ')}${rest.length ? ` (también ${rest.join(', ')})` : ''}`;
}

function friendlyError(error) {
  if (/404|Failed to fetch|NetworkError|Load failed/i.test(String(error))) {
    return 'No pudimos consultar este punto ahora. Usa los enlaces de abajo para revisarlo directo.';
  }
  return `No se pudo consultar: ${error}`;
}

const FIRST = 5;
function hitList(items, toHtml, empty, first = FIRST) {
  if (!items?.length) return empty ? `<p class="note">${esc(empty)}</p>` : '';
  const li = (h) => `<li class="${esc(h.level ?? 'unknown')}">${toHtml(h)}</li>`;
  const top = `<ul class="hits">${items.slice(0, first).map(li).join('')}</ul>`;
  if (items.length <= first) return top;
  const rest = items.slice(first);
  return `${top}<details class="more-hits"><summary>Ver ${rest.length} ${rest.length === 1 ? 'coincidencia más' : 'coincidencias más'}</summary><ul class="hits">${rest.map(li).join('')}</ul></details>`;
}

const links = (list) =>
  `<ul class="links">${list.map(([text, url]) => `<li><a href="${esc(url)}" rel="noopener nofollow" target="_blank">${esc(text)} ↗${NEW_TAB}</a></li>`).join('')}</ul>`;
const NEW_TAB = '<span class="sr-only"> (abre en otra pestaña)</span>';

const INAPI_SEARCH = 'https://buscadormarcas.inapi.cl/Marca/BuscarMarca.aspx';
const markHtml = (m) => `
  <a class="title" href="${INAPI_SEARCH}" target="_blank" rel="noopener" title="Busca la solicitud ${esc(m.appNo)} en INAPI">${esc(m.name)} ↗${NEW_TAB}</a>${pill(m.level)}
  <span class="meta">${esc(m.reason)} · ${pct(m)} · Clases ${esc(m.classes.join(', ') || 'sin dato')} ·
  ${esc(m.status)}${m.owner ? ` · ${esc(m.owner)}` : ''} · Solicitud ${esc(m.appNo)}${m.expires ? ` · vence ${esc(m.expires)}` : ''}</span>`;

const companyHtml = (c) => `
  <a class="title" href="https://www.google.com/search?q=${encodeURIComponent(`"${c.rut}" "${c.name}"`)}" target="_blank" rel="noopener nofollow" title="Buscar esta empresa">${esc(c.name)} ↗${NEW_TAB}</a>${pill(c.level)}
  <span class="meta">${esc(c.reason)} · ${pct(c)} · RUT ${esc(c.rut)} ·
  ${c.active ? 'activa' : 'término de giro'}${c.started ? ` desde ${esc(c.started)}` : ''} · Actividades ${esc(c.activities.join(', ') || 'sin dato')}</span>`;

const DOMAIN_TEXT = { available: 'Disponible', registered: 'Tomado', 'not-registered': 'Disponible', unknown: 'Sin respuesta' };
const DOMAIN_LEVEL = { available: 'green', 'not-registered': 'green', registered: 'amber', unknown: 'unknown' };
const domainLink = (d) => (d.domain.endsWith('.cl') ? `https://www.nic.cl/registry/Whois.do?d=${encodeURIComponent(d.domain)}` : `https://lookup.icann.org/es/lookup?name=${encodeURIComponent(d.domain)}`);
const domainHtml = (d) => `<a class="title" href="${esc(domainLink(d))}" target="_blank" rel="noopener nofollow">${esc(d.domain)} ↗</a><span class="status ${DOMAIN_LEVEL[d.status]}"${d.error ? ` title="${esc(d.error)}"` : ''}>${DOMAIN_TEXT[d.status] ?? esc(d.status)}</span>
  ${d.status === 'unknown' && d.domain.endsWith('.cl') ? '<span class="meta">NIC Chile no respondió; ábrelo con el enlace.</span>' : ''}`;

const webHtml = (w) => `<a class="title" href="${esc(w.url)}" rel="noopener nofollow" target="_blank">${esc(w.title)}</a><span class="meta">${esc(w.url)} · ${Math.round((w.similarity ?? 0) * 100)}% parecido</span>`;

function stepsHtml(c, overall) {
  if (!c) return '';
  const first = overall === 'red' ? '<p class="note">Con este nombre lo más probable es que INAPI rechace la marca. Si eliges otro, estos son los pasos.</p>' : '';
  const steps = c.steps
    .map(
      (st) => `<li><span class="step-what">${esc(st.what)}</span><span class="amt">${st.unknown ? '?' : st.amount ? clp(st.amount) : 'Gratis'}</span>
      <small>${esc(st.detail)}${st.link ? ` <a href="${esc(st.link[1])}" rel="noopener" target="_blank">${esc(st.link[0])} ↗${NEW_TAB}</a>` : ''}</small></li>`,
    )
    .join('');
  return `<section class="costs" id="sec-pasos">
    <h3>Cómo asegurarlo y cuánto sale</h3>
    ${first}<ol class="steps">${steps}</ol>
    <p class="total"><span>Total aproximado</span><span class="amt">${clp(c.total)}</span></p>
    <p class="fine">Tarifas oficiales con la UTM de ${esc(clp(c.utm.value))} (${esc(c.utm.date)}). No incluye la publicación en el Diario Oficial ni abogado.</p>
  </section>`;
}

/** Ideas when the name is taken; filled in after the report, since it takes a few more lookups. */
export function renderIdeas(el, ideas, { rubros, tlds }) {
  const box = el.querySelector('#sec-ideas');
  if (!box) return;
  if (!ideas.length) return box.remove();
  const href = (n) => `?${new URLSearchParams({ n, c: rubros, d: tlds })}`;
  box.innerHTML = `<h3>Ideas libres en tu rubro</h3>
    <p class="note">Sin marcas ni empresas parecidas en tu rubro. Ábrelas para revisar dominios y redes.</p>
    <ul class="ideas-list">${ideas.map((n) => `<li><a href="${esc(href(n))}" data-idea>${esc(n)}</a></li>`).join('')}</ul>`;
  box.hidden = false;
}

export function renderReport(el, r) {
  const [title, text] = VERDICT[r.overall] ?? VERDICT.amber;
  const domains = [...(r.domains.cl ?? []), ...(r.domains.others ?? [])].map((d) => ({ ...d, level: DOMAIN_LEVEL[d.status] }));
  const board = [
    ['Marcas INAPI', r.trademarks.level, 'sec-marcas'],
    ['Empresas SII', r.companies.level, 'sec-empresas'],
    ['Dominios', r.domains.level, 'sec-dominios'],
    ['Web', r.web.level, 'sec-web'],
    ['Redes', 'manual', 'sec-redes'],
  ];
  const STAMP = { red: 'Tomado', amber: 'Revisar', green: 'Libre' };
  el.innerHTML = `
    <div class="verdict ${esc(r.overall)}">
      <h2 tabindex="-1">“${esc(r.name)}”: ${esc(title)}</h2>
      <div class="stamp" aria-hidden="true">${STAMP[r.overall] ?? 'Revisar'}<small>${esc(new Date(r.checkedAt).toLocaleDateString('es-CL'))}</small></div>
      ${(r.warnings ?? []).map((w) => `<p class="warning">${esc(w)}</p>`).join('')}
      <p>${esc(text)} Rubro: ${esc(r.category?.label ?? 'sin rubro')}; ${classesText(r.category)}.</p>
      <ul class="tally">${board.map(([k, l, id]) => `<li class="${esc(l)}"><a href="#${id}"><b>${esc(k)}:</b> <span>${LABEL[l] ?? esc(l)}</span></a></li>`).join('')}</ul>
    </div>
    <div class="report-grid"><div class="report-main">
    ${section({ id: 'sec-marcas', title: 'Marcas en INAPI', why: 'Una marca vigente casi igual en tu rubro bloquea tu inscripción.', block: r.trademarks,
      body: hitList(r.trademarks.hits, markHtml, 'No hay marcas vigentes parecidas.') + links([['Confirmar en INAPI', r.links.inapi]]) })}
    ${section({ id: 'sec-empresas', title: 'Empresas en el SII', why: 'Empresas activas con nombre parecido y el mismo giro.', block: r.companies,
      body: hitList(r.companies.hits, companyHtml, 'No hay empresas con nombre parecido.') })}
    ${section({ id: 'sec-dominios', title: 'Dominios', why: 'El .cl se consulta directo en NIC Chile.', block: r.domains,
      body: hitList(domains, domainHtml, 'Sin resultado automático.', 99) + links([['Ver en NIC Chile', r.links.nic], ['Consulta oficial marca + dominio', r.links.combined]]) })}
    ${section({ id: 'sec-web', title: 'Presencia web', why: 'Sitios que ya usan el nombre.', block: r.web,
      body: hitList(r.web.hits?.slice(0, 6), webHtml, r.web.level === 'manual' ? '' : 'Sin resultados parecidos.') + links([['Buscar en Google', r.web.manual]]) })}
    ${section({ id: 'sec-redes', title: 'Redes sociales', why: 'Ninguna red deja consultar si un usuario está libre, así que te dejamos los enlaces listos.', block: { level: 'manual' },
      body: `<p class="why">Abre cada uno: si aparece un perfil, <span class="handle">@${esc(r.handle)}</span> ya está tomado.</p>` + links(r.social.map((s) => [s.platform, s.url])) })}
    </div><aside class="report-aside">
    ${stepsHtml(r.costs, r.overall)}
    ${r.overall === 'green' ? '' : '<section class="ideas" id="sec-ideas" aria-live="polite" hidden></section>'}
    </aside></div>
    <p class="share">Revisado el ${esc(new Date(r.checkedAt).toLocaleString('es-CL', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }))}
      <button type="button" data-share>${navigator.share ? 'Compartir' : 'Copiar enlace'}</button>
      <button type="button" data-print>Guardar PDF</button>
      <button type="button" class="new-search" data-new>Revisar otro nombre</button></p>`;
  wireShare(el, `“${r.name}”: ${title}`);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.querySelector('.verdict')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  el.querySelector('.verdict h2')?.focus({ preventScroll: true });
}

// Share through the phone's share sheet when there is one, else copy the link.
// "Guardar PDF" opens every collapsed list and uses the browser's print dialog.
function wireShare(el, title) {
  const button = el.querySelector('[data-share]');
  button?.addEventListener('click', async () => {
    const url = new URL(location.href);
    url.hash = '';
    if (navigator.share) return navigator.share({ title, url: url.href }).catch(() => {});
    const label = button.textContent;
    const ok = await (navigator.clipboard?.writeText(url.href).then(() => true, () => false) ?? false);
    button.textContent = ok ? 'Enlace copiado' : 'No se pudo copiar';
    setTimeout(() => (button.textContent = label), 2500);
  });
  el.querySelector('[data-print]')?.addEventListener('click', () => {
    el.querySelectorAll('details').forEach((d) => (d.open = true));
    track('print');
    window.print();
  });
}

export function renderLoading(el, name) {
  el.innerHTML = `<p class="loading">Revisando “${esc(name)}” en INAPI, el SII, NIC Chile y la web…</p>`;
}

export function renderError(el, message) {
  el.innerHTML = `<p class="error">${esc(message)}</p>`;
}

export function renderStatus(el, meta) {
  if (!meta?.built) return;
  const n = (v) => Number(v ?? 0).toLocaleString('es-CL');
  const sample = meta.sample ? ' (datos de ejemplo)' : '';
  el.textContent = ` Índice del ${new Date(meta.built).toLocaleDateString('es-CL')}: ${n(meta.marks?.rows)} marcas y ${n(meta.companies?.rows)} empresas${sample}.`;
}

/** Several names side by side, best first. Each row links to its full report. */
export function renderCompare(el, reports, { rubros, tlds }) {
  const order = { green: 0, amber: 1, red: 2 };
  const sorted = [...reports].sort((a, b) => (order[a.overall] ?? 1) - (order[b.overall] ?? 1));
  // Every other extension in one cell: which are still free, so the table stays narrow.
  const others = (r) => {
    const list = r.domains.others ?? [];
    if (!list.length) return '<span class="muted">sin dato</span>';
    const free = list.filter((d) => DOMAIN_LEVEL[d.status] === 'green').map((d) => `.${d.domain.split('.').pop()}`);
    const unknown = list.every((d) => d.status === 'unknown');
    if (unknown) return `<span class="status unknown">${DOMAIN_TEXT.unknown}</span>`;
    return free.length ? `<span class="status green">Libres: ${esc(free.join(', '))}</span>` : '<span class="status amber">Todos tomados</span>';
  };
  const domainCell = (d) => (d ? `<span class="status ${DOMAIN_LEVEL[d.status]}">${DOMAIN_TEXT[d.status] ?? esc(d.status)}</span>` : '<span class="muted">sin dato</span>');
  const href = (n) => `?${new URLSearchParams({ n, c: rubros, d: tlds })}`;
  const rows = sorted
    .map(
      (r) => `<tr class="${esc(r.overall)}">
        <th scope="row"><a href="${esc(href(r.name))}" data-detail>${esc(r.name)}</a></th>
        <td data-label="Veredicto">${pill(r.overall)}</td>
        <td data-label="Marcas INAPI">${pill(r.trademarks.level)}</td>
        <td data-label="Empresas SII">${pill(r.companies.level)}</td>
        <td data-label=".cl">${domainCell(r.domains.cl?.[0])}</td>
        <td data-label="Otros dominios">${others(r)}</td>
        <td data-label="Para asegurarlo" class="amt">${r.costs ? clp(r.costs.total) : '?'}</td>
      </tr>`,
    )
    .join('');
  el.innerHTML = `
    <div class="compare">
      <h2 tabindex="-1">${reports.length} nombres comparados</h2>
      <p class="note">Ordenados del más libre al más complicado, en tu rubro: ${esc(reports[0].category?.label ?? '')}. Abre cualquiera para ver el detalle.</p>
      <table class="compare-table">
        <thead><tr><th scope="col">Nombre</th><th scope="col">Veredicto</th><th scope="col">Marcas INAPI</th><th scope="col">Empresas SII</th><th scope="col">.cl</th><th scope="col">Otros dominios</th><th scope="col">Para asegurarlo</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <p class="share">Revisado el ${esc(new Date().toLocaleString('es-CL', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }))}
      <button type="button" data-share>${navigator.share ? 'Compartir' : 'Copiar enlace'}</button>
      <button type="button" data-print>Guardar PDF</button>
      <button type="button" class="new-search" data-new>Revisar otro nombre</button></p>`;
  wireShare(el, `${reports.length} nombres comparados`);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.querySelector('.compare')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  el.querySelector('.compare h2')?.focus({ preventScroll: true });
}
