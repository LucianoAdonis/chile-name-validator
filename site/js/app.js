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

const picker = createRubroPicker({ categories: CATEGORIES, input: $('rubro-input'), options: $('rubro-options'), picked: $('rubro-picked'), onChange: () => (formError.hidden = true) });

$('tld-list').innerHTML =
  '<label class="toggle"><input type="checkbox" checked disabled><span>.cl</span></label>' +
  [...TLDS.map((t) => [t, true]), ...MORE_TLDS.map((t) => [t, false])]
    .map(([t, on]) => `<label class="toggle"><input type="checkbox" name="tld" value="${t}"${on ? ' checked' : ''}><span>.${t}</span></label>`)
    .join('');
const tlds = () => [...form.querySelectorAll('input[name=tld]:checked')].map((i) => i.value);

document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => $(b.dataset.open).showModal()));
// A click on the backdrop closes the dialog.
document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => e.target === d && d.close()));

indexMeta()
  .then((meta) => {
    renderStatus($('index-status'), meta);
    const short = (n) => (n >= 1e6 ? `${(n / 1e6).toLocaleString('es-CL', { maximumFractionDigits: 1 })} millones` : n >= 1e3 ? `${Math.round(n / 1e3)} mil` : String(n));
    if (meta?.marks?.rows) $('count-marks').textContent = short(meta.marks.rows);
    if (meta?.companies?.rows) $('count-companies').textContent = short(meta.companies.rows);
  })
  .catch(() => {});

function fail(message, focus) {
  formError.textContent = message;
  formError.hidden = false;
  focus?.focus();
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();
  const ids = picker.value();
  if (name.length < 2) return fail('Escribe un nombre de al menos 2 letras.', nameInput);
  if (!ids.length) return fail('Elige al menos un rubro: así sabemos con quién compararte.', $('rubro-input'));
  formError.hidden = true;
  const button = form.querySelector('button[type=submit]');
  button.disabled = true;
  renderLoading(result, name);
  try {
    const report = await runCheck({ name, category: mergeCategories(ids), tlds: tlds().join(',') });
    renderReport(result, report);
    const url = new URL(location.href);
    url.searchParams.set('n', name);
    url.searchParams.set('c', ids.join(','));
    url.searchParams.set('d', tlds().join(','));
    history.replaceState(null, '', url);
  } catch (err) {
    renderError(result, err.message);
  } finally {
    button.disabled = false;
  }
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
}
