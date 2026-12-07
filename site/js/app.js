// Entry point: rubro combobox, domain toggles, the form, results, share links (?n=&c=&d=).
import { CATEGORIES, mergeCategories } from './core/categories.js';
import { runCheck } from './check.js';
import { indexMeta } from './search.js';
import { renderError, renderLoading, renderReport, renderStatus } from './render.js';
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

indexMeta()
  .then((meta) => {
    renderStatus($('index-status'), meta);
    // "2,4 millones de empresas", "456 mil marcas", "12 marcas": the "de" only after millones.
    const short = (n) => (n >= 1e6 ? `${(n / 1e6).toLocaleString('es-CL', { maximumFractionDigits: 1 })} millones de` : n >= 1e3 ? `${Math.round(n / 1e3)} mil` : n.toLocaleString('es-CL'));
    if (meta?.marks?.rows) $('count-marks').textContent = short(meta.marks.rows);
    if (meta?.companies?.rows) $('count-companies').textContent = short(meta.companies.rows);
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

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();
  const ids = picker.value();
  if (name.length < 2) return fail('Escribe un nombre de al menos 2 letras.', nameInput);
  if (!ids.length) return fail('Elige al menos un rubro: así sabemos con quién compararte.', rubroInput);
  formError.hidden = true;
  const button = form.querySelector('button[type=submit]');
  button.disabled = true;
  button.textContent = 'Revisando…';
  result.setAttribute('aria-busy', 'true');
  status.textContent = `Revisando ${name}…`;
  renderLoading(result, name);
  try {
    const report = await runCheck({ name, category: mergeCategories(ids), tlds: tlds().join(',') });
    renderReport(result, report);
    status.textContent = result.querySelector('.verdict h2')?.textContent ?? '';
    const url = new URL(location.href);
    url.searchParams.set('n', name);
    url.searchParams.set('c', ids.join(','));
    url.searchParams.set('d', tlds().join(','));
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
const params = new URLSearchParams(location.search);
if (params.get('n')) {
  nameInput.value = params.get('n');
  picker.set((params.get('c') ?? '').split(','));
  if (params.has('d')) {
    const want = new Set(params.get('d').split(','));
    form.querySelectorAll('input[name=tld]').forEach((i) => (i.checked = want.has(i.value)));
  }
  if (picker.value().length) form.requestSubmit();
  else fail(`Elige al menos un rubro para revisar “${nameInput.value}”.`, rubroInput);
}
