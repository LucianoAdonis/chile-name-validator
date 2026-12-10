// Entry point: rubro combobox, domain toggles, the form, results, share links (?n=&c=&d=).
import { CATEGORIES, mergeCategories } from './core/categories.js';
import { runCheck } from './check.js';
import { indexMeta } from './search.js';
import { renderCompare, renderError, renderIdeas, renderLoading, renderReport, renderStatus } from './render.js';
import { suggestNames } from './suggest.js';
import { track } from './analytics.js';
import { createRubroPicker } from './rubros.js';

// .cl is always checked. Then what Chilean companies use most, on by default, and a
// few common alternatives off. The Worker takes at most 10.
const TLDS = ['com', 'net', 'org', 'io', 'ai'];
// .shop is left out: its registry blocks lookups from Cloudflare, so it could only ever say "Sin respuesta".
const MORE_TLDS = ['co', 'lat', 'app', 'store'];

const $ = (id) => document.getElementById(id);
const form = $('check-form');
const nameInput = $('name');
const formError = $('form-error');
const result = $('result');

const status = $('status');
const rubroInput = $('rubro-input');
const picker = createRubroPicker({ categories: CATEGORIES, input: rubroInput, options: $('rubro-options'), picked: $('rubro-picked'), status, onChange: () => clearError(rubroInput) });

$('tld-list').innerHTML =
  '<label class="toggle" title="El .cl se revisa siempre"><input type="checkbox" checked disabled><span>.cl<span class="sr-only"> (siempre incluido)</span></span></label>' +
  [...TLDS.map((t) => [t, true]), ...MORE_TLDS.map((t) => [t, false])]
    .map(([t, on]) => `<label class="toggle"><input type="checkbox" name="tld" value="${t}"${on ? ' checked' : ''}><span>.${t}</span></label>`)
    .join('');
const tlds = () => [...form.querySelectorAll('input[name=tld]:checked')].map((i) => i.value);

document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => $(b.dataset.open).showModal()));
// A click on the backdrop (outside the dialog's box) closes it.
document.querySelectorAll('dialog').forEach((d) =>
  d.addEventListener('click', (e) => {
    const r = d.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (e.target === d && !inside) d.close();
  }),
);

$('rubro-links').innerHTML = CATEGORIES.map((c) => `<a href="rubro/${c.id}/">${c.short}</a>`).join(', ');

indexMeta()
  .then((meta) => {
    renderStatus($('index-status'), meta);
    // "2,4 millones de empresas", "456 mil marcas", "12 marcas": the "de" only after millones.
    const short = (n) => (n >= 1e6 ? `${(n / 1e6).toLocaleString('es-CL', { maximumFractionDigits: 1 })} millones de` : n >= 1e3 ? `${Math.round(n / 1e3)} mil` : n.toLocaleString('es-CL'));
    if (meta?.marks?.rows) $('count-marks').textContent = short(meta.marks.rows);
    if (meta?.companies?.rows) $('count-companies').textContent = short(meta.companies.rows);
    if (meta?.built) {
      $('data-date').textContent = new Date(meta.built).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });
      $('data-updated').hidden = false;
    }
  })
  .catch(() => {});

function clearError(field) {
  field?.removeAttribute('aria-invalid');
  if (!form.querySelector('[aria-invalid]')) formError.hidden = true;
}

function fail(message, field) {
  form.querySelectorAll('[aria-invalid]').forEach((f) => f.removeAttribute('aria-invalid'));
  formError.textContent = message;
  formError.hidden = false;
  field.setAttribute('aria-invalid', 'true');
  field.setAttribute('aria-describedby', 'form-error');
  if (field === rubroInput) picker.focusQuietly();
  else field.focus();
}
nameInput.addEventListener('input', () => clearError(nameInput));

// "Kumelen, Lafken, Rayen" compares up to 4 names; one name gets the full report.
const MAX_COMPARE = 4;
const splitNames = (text) => [...new Set(text.split(/[,;\n]/).map((n) => n.trim()).filter(Boolean))];

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const names = splitNames(nameInput.value);
  const ids = picker.value();
  if (!names.length || names.some((n) => n.length < 2)) return fail('Escribe un nombre de al menos 2 letras.', nameInput);
  if (names.some((n) => n.length > 80)) return fail('Cada nombre puede tener hasta 80 letras.', nameInput);
  if (names.length > MAX_COMPARE) return fail(`Puedes comparar hasta ${MAX_COMPARE} nombres a la vez.`, nameInput);
  if (!ids.length) return fail('Elige al menos un rubro: así sabemos con quién compararte.', rubroInput);
  formError.hidden = true;
  const button = form.querySelector('button[type=submit]');
  button.disabled = true;
  button.textContent = 'Revisando…';
  result.setAttribute('aria-busy', 'true');
  const label = names.join(', ');
  status.textContent = `Revisando ${label}…`;
  renderLoading(result, label);
  const category = mergeCategories(ids);
  const share = { rubros: ids.join(','), tlds: tlds().join(',') };
  try {
    const reports = await Promise.all(names.map((name) => runCheck({ name, category, tlds: share.tlds })));
    if (reports.length > 1) {
      renderCompare(result, reports, share);
      status.textContent = `${reports.length} nombres comparados.`;
      track('compare');
    } else {
      const report = reports[0];
      renderReport(result, report);
      status.textContent = result.querySelector('.verdict h2')?.textContent ?? '';
      track(`check/${report.overall}`);
      if (report.overall !== 'green') suggestNames(report.name, category).then((ideas) => renderIdeas(result, ideas, share), () => renderIdeas(result, [], share));
    }
    const url = new URL(location.href);
    url.searchParams.set('n', names.join(', '));
    url.searchParams.set('c', share.rubros);
    url.searchParams.set('d', share.tlds);
    history.replaceState(null, '', url);
  } catch (err) {
    renderError(result, err.message);
    status.textContent = err.message;
  } finally {
    button.disabled = false;
    button.textContent = 'Revisar nombre';
    result.removeAttribute('aria-busy');
  }
});

// "Revisar otro nombre": back to an empty form, keeping the chosen rubros and domains.
result.addEventListener('click', (e) => {
  if (!e.target.closest('[data-new]')) return;
  result.innerHTML = '';
  nameInput.value = '';
  history.replaceState(null, '', location.pathname);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  form.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  nameInput.focus({ preventScroll: true });
});

// A shared link fills the form and runs the check.
// A rubro page links here with only ?c=, which picks the rubro and waits for a name.
const params = new URLSearchParams(location.search);
if (params.get('c')) picker.set(params.get('c').split(','));
if (params.has('d')) {
  const want = new Set(params.get('d').split(','));
  form.querySelectorAll('input[name=tld]').forEach((i) => (i.checked = want.has(i.value)));
}
if (params.get('n')) {
  nameInput.value = params.get('n');
  if (picker.value().length) form.requestSubmit();
  else fail(`Elige al menos un rubro para revisar “${nameInput.value}”.`, rubroInput);
}

// A click on an idea or on a compared name opens its full report in place.
result.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-idea], a[data-detail]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  if (a.dataset.idea !== undefined) track('idea');
  nameInput.value = new URL(a.href).searchParams.get('n');
  form.requestSubmit();
});
