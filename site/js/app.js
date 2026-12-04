// Entry point: fill the category list, wire the form, render results.
import { CATEGORIES, categoryById } from './core/categories.js';
import { runCheck } from './check.js';
import { indexMeta } from './search.js';
import { renderError, renderLoading, renderReport, renderStatus } from './render.js';

const form = document.getElementById('check-form');
const select = document.getElementById('category');
const result = document.getElementById('result');

select.append(...CATEGORIES.map((c) => new Option(c.label, c.id)));
indexMeta().then((meta) => renderStatus(document.getElementById('index-status'), meta)).catch(() => {});

const parseTlds = (text) =>
  String(text ?? '')
    .split(',')
    .map((t) => t.trim().toLowerCase().replace(/^\./, ''))
    .filter((t) => /^[a-z]{2,24}$/.test(t) && t !== 'cl')
    .slice(0, 5)
    .join(',');

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const name = String(data.get('name')).trim();
  const button = form.querySelector('button');
  button.disabled = true;
  renderLoading(result);
  try {
    const report = await runCheck({ name, category: categoryById(data.get('category')), tlds: parseTlds(data.get('tlds')) });
    renderReport(result, report);
    const url = new URL(location.href);
    url.searchParams.set('n', name);
    url.searchParams.set('c', data.get('category'));
    history.replaceState(null, '', url);
  } catch (err) {
    renderError(result, err.message);
  } finally {
    button.disabled = false;
  }
});

// A shared link (?n=...&c=...) fills the form and runs the check.
const params = new URLSearchParams(location.search);
if (params.get('n')) {
  form.name.value = params.get('n');
  select.value = params.get('c') ?? '';
  if (select.value) form.requestSubmit();
}
