// Entry point: rubro chips, the form, results, shareable links (?n=...&c=a,b).
import { CATEGORIES, mergeCategories } from './core/categories.js';
import { runCheck } from './check.js';
import { indexMeta } from './search.js';
import { renderError, renderLoading, renderReport, renderStatus } from './render.js';

const form = document.getElementById('check-form');
const list = document.getElementById('rubro-list');
const filter = document.getElementById('rubro-filter');
const count = document.getElementById('rubro-count');
const formError = document.getElementById('form-error');
const result = document.getElementById('result');
const nameInput = document.getElementById('name');
const tldInput = document.getElementById('tlds');

const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
list.innerHTML = CATEGORIES.map(
  (c) => `<label class="chip" data-search="${fold(`${c.short} ${c.label}`)}" title="${c.label}">
    <input type="checkbox" name="rubro" value="${c.id}"><span><span aria-hidden="true">${c.icon}</span>${c.short}</span></label>`,
).join('');
const checked = () => [...list.querySelectorAll('input:checked')].map((i) => i.value);
const updateCount = () => {
  const n = checked().length;
  count.textContent = n ? `${n} ${n === 1 ? 'rubro elegido' : 'rubros elegidos'}` : '';
};
list.addEventListener('change', () => {
  updateCount();
  formError.hidden = true;
});
filter.addEventListener('input', () => {
  const q = fold(filter.value.trim());
  for (const chip of list.children) chip.hidden = Boolean(q) && !chip.dataset.search.includes(q) && !chip.querySelector('input').checked;
});
// Enter in the filter picks the only visible chip instead of submitting.
filter.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  const visible = [...list.children].filter((c) => !c.hidden && !c.querySelector('input').checked);
  if (visible.length === 1) {
    visible[0].querySelector('input').checked = true;
    filter.value = '';
    filter.dispatchEvent(new Event('input'));
    updateCount();
  }
});

indexMeta().then((meta) => renderStatus(document.getElementById('index-status'), meta)).catch(() => {});

const parseTlds = (text) =>
  String(text ?? '')
    .split(',')
    .map((t) => t.trim().toLowerCase().replace(/^\./, ''))
    .filter((t) => /^[a-z]{2,24}$/.test(t) && t !== 'cl')
    .slice(0, 5)
    .join(',');

function fail(message, focus) {
  formError.textContent = message;
  formError.hidden = false;
  focus?.focus();
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();
  const ids = checked();
  if (name.length < 2) return fail('Escribe un nombre de al menos 2 letras.', nameInput);
  if (!ids.length) return fail('Marca al menos un rubro: así sabemos con quién compararte.', filter);
  formError.hidden = true;
  const button = form.querySelector('button[type=submit]');
  button.disabled = true;
  renderLoading(result, name);
  try {
    const report = await runCheck({ name, category: mergeCategories(ids), tlds: parseTlds(tldInput.value) });
    renderReport(result, report);
    const url = new URL(location.href);
    url.searchParams.set('n', name);
    url.searchParams.set('c', ids.join(','));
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
  for (const id of (params.get('c') ?? '').split(',')) {
    const box = list.querySelector(`input[value="${CSS.escape(id)}"]`);
    if (box) box.checked = true;
  }
  updateCount();
  if (checked().length) form.requestSubmit();
}
