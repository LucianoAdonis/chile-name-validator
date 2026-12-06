// Turns a check report into HTML. Every value from the data or the API goes through esc().

const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const LABEL = { red: 'Conflicto', amber: 'Revisar', green: 'Libre', unknown: 'Sin respuesta', manual: 'Revisa a mano' };
const VERDICT = {
  red: ['Ojo, este nombre ya tiene dueño', 'Hay una marca o empresa vigente casi igual en tu rubro. Mejor busca otro antes de invertir en él.'],
  amber: ['Puede servir, pero con cuidado', 'Hay nombres parecidos o el .cl está tomado. Mira el detalle antes de decidir.'],
  green: ['¡Buena! Se ve libre', 'No encontramos conflictos en las fuentes revisadas. Confírmalo en INAPI antes de inscribir.'],
};
const clp = (n) => `$${Math.round(n).toLocaleString('es-CL')}`;
const pill = (level) => `<span class="pill ${esc(level)}">${LABEL[level] ?? esc(level)}</span>`;
const pct = (s) => `${Math.round((s ?? 0) * 100)}% parecido`;

function section({ icon, title, why, block, body }) {
  const note = block.level !== 'manual' && (block.note || block.error) ? `<p class="note">${esc(block.note ?? friendlyError(block.error))}</p>` : '';
  return `<article class="card section ${esc(block.level)}">
    <h3><span class="ico" aria-hidden="true">${icon}</span>${esc(title)} ${pill(block.level)}</h3>
    <p class="why">${esc(why)}</p>${note}${body}</article>`;
}

function friendlyError(error) {
  if (/404|Failed to fetch|NetworkError|Load failed/i.test(String(error))) {
    return 'No pudimos consultar este punto ahora. Usa los enlaces de abajo para revisarlo directo.';
  }
  return `No se pudo consultar: ${error}`;
}

function hitList(items, toHtml, empty) {
  if (!items?.length) return `<p class="note">${esc(empty)}</p>`;
  return `<ul class="hits">${items.map((h) => `<li class="${esc(h.level ?? 'unknown')}">${toHtml(h)}</li>`).join('')}</ul>`;
}

const links = (list) =>
  `<ul class="links">${list.map(([text, url]) => `<li><a href="${esc(url)}" rel="noopener nofollow" target="_blank">${esc(text)} ↗</a></li>`).join('')}</ul>`;

const markHtml = (m) => `
  <span class="title">${esc(m.name)}</span>${pill(m.level)}
  <span class="meta">${esc(m.reason)} · ${pct(m.similarity)} · Clases ${esc(m.classes.join(', ') || 'sin dato')} ·
  ${esc(m.status)}${m.owner ? ` · ${esc(m.owner)}` : ''} · Solicitud ${esc(m.appNo)}${m.expires ? ` · vence ${esc(m.expires)}` : ''}</span>`;

const companyHtml = (c) => `
  <span class="title">${esc(c.name)}</span>${pill(c.level)}
  <span class="meta">${esc(c.reason)} · ${pct(c.similarity)} · RUT ${esc(c.rut)} ·
  ${c.active ? 'activa' : 'término de giro'}${c.started ? ` desde ${esc(c.started)}` : ''} · Actividades ${esc(c.activities.join(', ') || 'sin dato')}</span>`;

const DOMAIN_TEXT = { available: 'Disponible', registered: 'Tomado', 'not-registered': 'Disponible', unknown: 'Sin respuesta' };
const DOMAIN_LEVEL = { available: 'green', 'not-registered': 'green', registered: 'amber', unknown: 'unknown' };
const domainHtml = (d) => `<span class="title">${esc(d.domain)}</span><span class="pill ${DOMAIN_LEVEL[d.status]}"${d.error ? ` title="${esc(d.error)}"` : ''}>${DOMAIN_TEXT[d.status] ?? esc(d.status)}</span>
  ${d.status === 'unknown' ? '<span class="meta">El registro no respondió. Usa el enlace a NIC Chile.</span>' : ''}`;

const webHtml = (w) => `<a class="title" href="${esc(w.url)}" rel="noopener nofollow" target="_blank">${esc(w.title)}</a><span class="meta">${esc(w.url)} · ${pct(w.similarity)}</span>`;

function costsHtml(c) {
  if (!c) return '';
  const rows = c.items
    .map((i) => `<tr><td>${esc(i.what)}<small>${esc(i.detail)}</small></td><td class="amt">${i.unknown ? '?' : i.amount ? clp(i.amount) : 'Gratis'}</td></tr>`)
    .join('');
  return `<article class="card costs">
    <h3>¿Cuánto sale asegurarlo?</h3>
    <p class="note">Lo mínimo para que el nombre sea tuyo, con tarifas oficiales.</p>
    <table><tbody>${rows}<tr class="total"><td>Total aproximado</td><td class="amt">${clp(c.total)}</td></tr></tbody></table>
    <p class="fine">UTM ${esc(clp(c.utm.value))} (${esc(c.utm.date)}). INAPI cobra 1 UTM por clase al pedir la marca y 2 UTM al concederla; no incluye la publicación en el Diario Oficial ni abogado.
      Dominio a precio de NIC Chile. ${links([
        ['Aranceles INAPI', 'https://www.inapi.cl/marcas/tramites/tarifas'],
        ['Precios NIC Chile', 'https://www.nic.cl/dominios/tarifas.html'],
        ['Empresa en un Día', 'https://www.registrodeempresasysociedades.cl/'],
      ])}</p>
  </article>`;
}

export function renderReport(el, r) {
  const [title, text] = VERDICT[r.overall] ?? VERDICT.amber;
  const domains = [...(r.domains.cl ?? []), ...(r.domains.others ?? [])].map((d) => ({ ...d, level: DOMAIN_LEVEL[d.status] }));
  const board = [
    ['Marcas INAPI', r.trademarks.level],
    ['Empresas SII', r.companies.level],
    ['Dominio .cl', r.domains.level],
    ['Web', r.web.level],
    ['Redes', 'manual'],
  ];
  el.innerHTML = `
    <article class="card verdict ${esc(r.overall)}">
      <div class="semaforo ${esc(r.overall)}" aria-hidden="true"><i class="r"></i><i class="a"></i><i class="g"></i></div>
      <div>
        <h2>${esc(title)}: <span class="the-name">“${esc(r.name)}”</span></h2>
        ${(r.warnings ?? []).map((w) => `<p class="warning">${esc(w)}</p>`).join('')}
        <p>${esc(text)}</p>
        <p>Rubro: ${esc(r.category?.label ?? 'sin rubro')} · clases Niza ${esc(r.category?.nice.join(', ') ?? '-')}</p>
      </div>
      <ul class="scoreboard">${board.map(([k, l]) => `<li class="${esc(l)}"><b>${esc(k)}</b><span>${LABEL[l] ?? esc(l)}</span></li>`).join('')}</ul>
    </article>
    ${section({ icon: '™️', title: 'Marcas en INAPI', why: 'Una marca vigente casi igual en tu rubro bloquea tu inscripción.', block: r.trademarks,
      body: hitList(r.trademarks.hits, markHtml, 'No hay marcas vigentes parecidas.') + links([['Confirmar en INAPI', r.links.inapi]]) })}
    ${section({ icon: '🏢', title: 'Empresas en el SII', why: 'Empresas activas con nombre parecido y el mismo giro.', block: r.companies,
      body: hitList(r.companies.hits, companyHtml, 'No hay empresas con nombre parecido.') })}
    ${section({ icon: '🌐', title: 'Dominios', why: 'El .cl se consulta directo en NIC Chile.', block: r.domains,
      body: hitList(domains, domainHtml, 'Sin resultado automático.') + links([['Ver en NIC Chile', r.links.nic], ['Consulta oficial marca + dominio', r.links.combined]]) })}
    ${section({ icon: '🔎', title: 'Presencia web', why: 'Sitios que ya usan el nombre.', block: r.web,
      body: hitList(r.web.hits?.slice(0, 6), webHtml, r.web.level === 'manual' ? 'Búscalo en Google con un clic:' : 'Sin resultados parecidos.') + links([['Buscar en Google', r.web.manual]]) })}
    ${section({ icon: '📱', title: 'Redes sociales', why: 'Ninguna red deja consultar si un usuario está libre, así que te dejamos los enlaces listos.', block: { level: 'manual' },
      body: `<p class="why">Abre cada uno: si aparece un perfil, <span class="handle">@${esc(r.handle)}</span> ya está tomado.</p>` + links(r.social.map((s) => [s.platform, s.url])) })}
    ${costsHtml(r.costs)}
    <p class="share">Revisado el ${esc(new Date(r.checkedAt).toLocaleString('es-CL'))}. <button type="button" data-share>Copiar enlace</button></p>`;
  el.querySelector('[data-share]')?.addEventListener('click', async (e) => {
    await navigator.clipboard?.writeText(location.href).catch(() => {});
    e.target.textContent = 'Enlace copiado';
  });
  el.querySelector('.verdict')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export function renderLoading(el, name) {
  el.innerHTML = `<article class="card loading"><div class="semaforo"><i class="r"></i><i class="a"></i><i class="g"></i></div>
    <p>Revisando “${esc(name)}” en INAPI, el SII, NIC Chile y la web…</p></article>`;
}

export function renderError(el, message) {
  el.innerHTML = `<article class="card"><p class="error">${esc(message)}</p></article>`;
}

export function renderStatus(el, meta) {
  if (!meta?.built) return;
  const n = (v) => Number(v ?? 0).toLocaleString('es-CL');
  const sample = meta.sample ? ' (datos de ejemplo)' : '';
  el.textContent = ` Índice del ${new Date(meta.built).toLocaleDateString('es-CL')}: ${n(meta.marks?.rows)} marcas y ${n(meta.companies?.rows)} empresas${sample}.`;
}
