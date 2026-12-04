// Turns a check report into HTML. Every value from the API goes through esc().

const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const LABEL = { red: 'Conflicto', amber: 'Revisar', green: 'Sin conflictos', unknown: 'Sin datos' };
const VERDICT = {
  red: ['Mejor busca otro nombre', 'Hay una marca o empresa vigente casi igual en tu rubro.'],
  amber: ['Puede servir, con cuidado', 'Hay coincidencias parecidas o el .cl está tomado. Revisa el detalle.'],
  green: ['Buen candidato', 'No encontramos conflictos en las fuentes revisadas. Confírmalo antes de inscribir.'],
};

const pill = (level) => `<span class="pill ${esc(level)}">${LABEL[level] ?? esc(level)}</span>`;
const pct = (s) => `${Math.round((s ?? 0) * 100)}% parecido`;

function section(title, block, body) {
  const note = block.note || block.error ? `<p class="note">${esc(block.note ?? `No se pudo consultar: ${block.error}`)}</p>` : '';
  return `<article class="card section ${esc(block.level)}"><h3>${esc(title)} ${pill(block.level)}</h3>${note}${body}</article>`;
}

function hitList(items, toHtml, empty) {
  if (!items?.length) return `<p class="note">${esc(empty)}</p>`;
  return `<ul class="hits">${items.map((h) => `<li class="${esc(h.level ?? 'unknown')}">${toHtml(h)}</li>`).join('')}</ul>`;
}

const markHtml = (m) => `
  <span class="title">${esc(m.name)}</span>${pill(m.level)}
  <span class="meta">${esc(m.reason)} · ${pct(m.similarity)} · Clases ${esc(m.classes.join(', ') || 'sin dato')} ·
  ${esc(m.status)}${m.owner ? ` · ${esc(m.owner)}` : ''} · Solicitud ${esc(m.appNo)}${m.expires ? ` · vence ${esc(m.expires)}` : ''}</span>`;

const companyHtml = (c) => `
  <span class="title">${esc(c.name)}</span>${pill(c.level)}
  <span class="meta">${esc(c.reason)} · ${pct(c.similarity)} · RUT ${esc(c.rut)} ·
  ${c.active ? 'activa' : 'término de giro'}${c.started ? ` desde ${esc(c.started)}` : ''} · Actividades ${esc(c.activities.join(', ') || 'sin dato')}</span>`;

const DOMAIN_TEXT = { available: 'Disponible', registered: 'Registrado', 'not-registered': 'No registrado', unknown: 'Sin respuesta' };
const DOMAIN_LEVEL = { available: 'green', 'not-registered': 'green', registered: 'amber', unknown: 'unknown' };
const domainHtml = (d) => `<span class="title">${esc(d.domain)}</span><span class="pill ${DOMAIN_LEVEL[d.status]}"${d.error ? ` title="${esc(d.error)}"` : ''}>${DOMAIN_TEXT[d.status] ?? esc(d.status)}</span>
  ${d.status === 'unknown' ? '<span class="meta">El registro no respondió. Usa el enlace a NIC Chile.</span>' : ''}`;

const webHtml = (w) => `<a class="title" href="${esc(w.url)}" rel="noopener nofollow">${esc(w.title)}</a><span class="meta">${esc(w.url)} · ${pct(w.similarity)}</span>`;

export function renderReport(el, r) {
  const [title, text] = VERDICT[r.overall] ?? VERDICT.amber;
  const domains = [...(r.domains.cl ?? []), ...(r.domains.others ?? [])].map((d) => ({ ...d, level: DOMAIN_LEVEL[d.status] }));
  el.innerHTML = `
    <article class="card verdict ${esc(r.overall)}">
      <h2>${esc(title)}: “${esc(r.name)}”</h2>
      ${(r.warnings ?? []).map((w) => `<p class="warning">${esc(w)}</p>`).join('')}
      <p>${esc(text)} Rubro: ${esc(r.category?.label ?? 'sin rubro')} (clases Niza ${esc(r.category?.nice.join(', ') ?? '-')}).</p>
    </article>
    ${section('Marcas en INAPI', r.trademarks, hitList(r.trademarks.hits, markHtml, 'No hay marcas parecidas en el índice.') + `<ul class="links"><li><a href="${esc(r.links.inapi)}" rel="noopener">Confirmar en INAPI</a></li></ul>`)}
    ${section('Empresas en el SII', r.companies, hitList(r.companies.hits, companyHtml, 'No hay empresas con nombre parecido.'))}
    ${section('Dominios', r.domains, hitList(domains, domainHtml, 'No se pudieron revisar dominios.') + `<ul class="links"><li><a href="${esc(r.links.nic)}" rel="noopener">Ver en NIC Chile</a></li><li><a href="${esc(r.links.combined)}" rel="noopener">Consulta oficial combinada</a></li></ul>`)}
    ${section('Presencia web', r.web, hitList(r.web.hits?.slice(0, 6), webHtml, 'Sin resultados automáticos.') + `<ul class="links"><li><a href="${esc(r.web.manual)}" rel="noopener">Buscar en Google</a></li></ul>`)}
    ${section('Redes sociales', { level: 'unknown', note: 'Ninguna red social permite consultar disponibilidad. Abre cada enlace: si muestra un perfil, el nombre está tomado.' },
      `<ul class="links">${r.social.map((s) => `<li><a href="${esc(s.url)}" rel="noopener nofollow">${esc(s.platform)}</a></li>`).join('')}</ul>`)}
    <p class="note">Revisado: ${esc(new Date(r.checkedAt).toLocaleString('es-CL'))}</p>`;
  el.querySelector('.verdict')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function renderLoading(el) {
  el.innerHTML = '<article class="card"><p>Revisando INAPI, SII, NIC Chile y la web…</p></article>';
}

export function renderError(el, message) {
  el.innerHTML = `<article class="card"><p class="error">${esc(message)}</p></article>`;
}

export function renderStatus(el, status) {
  const i = status?.index ?? {};
  const day = (v) => (v ? new Date(v).toLocaleDateString('es-CL') : null);
  const parts = [];
  if (i.marks_loaded) parts.push(`marcas al ${day(i.marks_loaded)}`);
  if (i.companies_loaded) parts.push(`empresas al ${day(i.companies_loaded)}`);
  el.textContent = parts.length ? ` Índice: ${parts.join(', ')}.` : '';
}
