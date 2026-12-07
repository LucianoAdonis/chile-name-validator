// The rubro combobox: click to browse every rubro, type to filter, Enter or click to
// pick; picks become removable tokens. Changes are announced through `status`.
const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const narrow = () => matchMedia('(max-width: 560px)').matches;

export function createRubroPicker({ categories, input, options, picked, status, onChange }) {
  const chosen = [];
  let matches = [];
  let active = 0;
  let quiet = false; // a focus we caused ourselves (after a pick, a removal or an error) does not open the list

  const byId = (id) => categories.find((c) => c.id === id);
  const say = (text) => {
    if (status) status.textContent = text;
  };

  function close() {
    options.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }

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
      ? matches
          .map((c) => {
            const more = c.label === c.short ? '' : c.label;
            return `<li id="opt-${c.id}" role="option" data-id="${c.id}" aria-selected="false" aria-label="${esc(more || c.short)}">${esc(c.short)}<small aria-hidden="true">${esc(more)}</small></li>`;
          })
          .join('')
      : '<li class="empty" role="option" aria-disabled="true">Ningún rubro con ese nombre. Prueba otra palabra.</li>';
    options.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    options.scrollTop = 0;
    highlight();
    // On a phone, bring the field to the top so the list has room below it.
    if (narrow()) input.closest('.field')?.scrollIntoView({ block: 'start', behavior: 'auto' });
  }

  function highlight() {
    const items = [...options.querySelectorAll('[data-id]')];
    items.forEach((li, i) => li.setAttribute('aria-selected', String(i === active)));
    if (items[active]) {
      input.setAttribute('aria-activedescendant', items[active].id);
      items[active].scrollIntoView({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function renderTokens() {
    picked.innerHTML = chosen
      .map(byId)
      .map((c) => `<li class="token">${esc(c.short)}<button type="button" data-remove="${c.id}" aria-label="Quitar ${esc(c.short)}">×</button></li>`)
      .join('');
    input.placeholder = chosen.length ? 'Agrega otro rubro…' : 'Elige o escribe: café, ropa, software…';
  }

  function focusQuietly() {
    quiet = true;
    input.focus();
    quiet = false;
  }

  function add(id) {
    if (!id || chosen.includes(id)) return;
    chosen.push(id);
    input.value = '';
    renderTokens();
    close();
    say(`${byId(id).short} agregado. ${chosen.length} ${chosen.length === 1 ? 'rubro elegido' : 'rubros elegidos'}.`);
    onChange?.();
  }

  function remove(id) {
    chosen.splice(chosen.indexOf(id), 1);
    renderTokens();
    say(`${byId(id).short} quitado.`);
    onChange?.();
  }

  input.addEventListener('input', show);
  input.addEventListener('focus', () => quiet || show());
  input.addEventListener('click', () => options.hidden && show());
  input.addEventListener('blur', () => setTimeout(close, 120));
  input.addEventListener('keydown', (e) => {
    const n = Math.max(matches.length, 1);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (options.hidden) return show();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
      highlight();
    } else if ((e.key === 'Home' || e.key === 'End') && !options.hidden && matches.length) {
      e.preventDefault();
      active = e.key === 'Home' ? 0 : matches.length - 1;
      highlight();
    } else if (e.key === 'Enter') {
      if (!options.hidden && matches[active]) {
        e.preventDefault();
        add(matches[active].id);
      }
    } else if (e.key === 'Escape') {
      if (options.hidden) input.value = '';
      close();
    } else if (e.key === 'Tab') {
      close();
    } else if (e.key === 'Backspace' && !input.value && chosen.length) {
      remove(chosen[chosen.length - 1]);
    }
  });
  options.addEventListener('mousedown', (e) => {
    e.preventDefault(); // keep focus in the field
    const li = e.target.closest('[data-id]');
    if (li) add(li.dataset.id);
  });
  picked.addEventListener('click', (e) => {
    const id = e.target.closest('[data-remove]')?.dataset.remove;
    if (!id) return;
    remove(id);
    focusQuietly();
  });

  return {
    value: () => [...chosen],
    set: (ids) => {
      for (const id of ids) if (byId(id) && !chosen.includes(id)) chosen.push(id);
      renderTokens();
    },
    clear: () => {
      chosen.length = 0;
      input.value = '';
      renderTokens();
    },
    focusQuietly,
  };
}
