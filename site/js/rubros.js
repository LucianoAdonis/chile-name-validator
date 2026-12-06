// The rubro combobox: type to see matching rubros, Enter or click to pick, picks become
// removable tokens. Focusing the empty field lists them all.
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function createRubroPicker({ categories, input, options, picked, onChange }) {
  const chosen = [];
  let matches = [];
  let active = 0;

  const close = () => {
    options.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  };

  function show() {
    // Empty field: the whole list, so you can browse without knowing the names.
    const q = fold(input.value.trim());
    // Best first: the short name starts with what you typed, then contains it, then the long label does.
    const rank = (c) => (!q ? 0 : fold(c.short).startsWith(q) ? 0 : fold(c.short).includes(q) ? 1 : fold(c.label).includes(q) ? 2 : 9);
    matches = categories
      .filter((c) => !chosen.includes(c.id) && rank(c) < 9)
      .sort((a, b) => rank(a) - rank(b))
      .slice(0, q ? 8 : categories.length);
    active = 0;
    options.innerHTML = matches.length
      ? matches.map((c, i) => `<li id="opt-${c.id}" role="option" data-id="${c.id}" aria-selected="${i === active}">${esc(c.short)}<small>${esc(c.label === c.short ? '' : c.label)}</small></li>`).join('')
      : '<li class="empty" role="option" aria-disabled="true">Ningún rubro con ese nombre. Prueba otra palabra.</li>';
    options.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    highlight();
  }

  function highlight() {
    [...options.querySelectorAll('[data-id]')].forEach((li, i) => li.setAttribute('aria-selected', String(i === active)));
    if (matches[active]) input.setAttribute('aria-activedescendant', `opt-${matches[active].id}`);
  }

  function renderTokens() {
    picked.innerHTML = chosen
      .map((id) => categories.find((c) => c.id === id))
      .map((c) => `<li class="token">${esc(c.short)}<button type="button" data-remove="${c.id}" aria-label="Quitar ${esc(c.short)}">×</button></li>`)
      .join('');
    input.placeholder = chosen.length ? 'Agregar otro rubro…' : 'Escribe: café, ropa, software…';
  }

  function add(id) {
    if (!id || chosen.includes(id)) return;
    chosen.push(id);
    input.value = '';
    renderTokens();
    close();
    onChange?.();
  }

  input.addEventListener('input', show);
  input.addEventListener('focus', show);
  input.addEventListener('click', show);
  input.addEventListener('blur', () => setTimeout(close, 120));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (options.hidden) return show();
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % Math.max(matches.length, 1);
      highlight();
    } else if (e.key === 'Enter') {
      if (!options.hidden && matches[active]) {
        e.preventDefault();
        add(matches[active].id);
      }
    } else if (e.key === 'Escape') {
      close();
    } else if (e.key === 'Backspace' && !input.value && chosen.length) {
      chosen.pop();
      renderTokens();
      onChange?.();
    }
  });
  options.addEventListener('mousedown', (e) => {
    const li = e.target.closest('[data-id]');
    if (!li) return;
    e.preventDefault();
    add(li.dataset.id);
    input.focus();
  });
  picked.addEventListener('click', (e) => {
    const id = e.target.closest('[data-remove]')?.dataset.remove;
    if (!id) return;
    chosen.splice(chosen.indexOf(id), 1);
    renderTokens();
    input.focus();
    onChange?.();
  });

  return {
    value: () => [...chosen],
    set: (ids) => {
      for (const id of ids) if (categories.some((c) => c.id === id) && !chosen.includes(id)) chosen.push(id);
      renderTokens();
    },
  };
}
