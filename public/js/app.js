// Entry point: load categories, wire the form, render results.
import { fetchCategories, fetchCheck, fetchStatus } from './api.js';
import { renderError, renderLoading, renderReport, renderStatus } from './render.js';

const form = document.getElementById('check-form');
const select = document.getElementById('category');
const result = document.getElementById('result');

fetchCategories()
  .then((cats) => select.append(...cats.map((c) => new Option(c.label, c.id))))
  .catch(() => renderError(result, 'No se pudieron cargar los rubros. Recarga la página.'));
fetchStatus().then((s) => renderStatus(document.getElementById('index-status'), s)).catch(() => {});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const button = form.querySelector('button');
  button.disabled = true;
  renderLoading(result);
  try {
    const report = await fetchCheck(data.get('name'), data.get('category'), data.get('tlds'));
    renderReport(result, report);
    const url = new URL(location.href);
    url.searchParams.set('n', data.get('name'));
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
  const waitForOptions = setInterval(() => {
    if (select.options.length > 1) {
      clearInterval(waitForOptions);
      select.value = params.get('c') ?? '';
      if (select.value) form.requestSubmit();
    }
  }, 50);
}
