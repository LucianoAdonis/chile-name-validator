// Visit counts with GoatCounter, the same account as the other Neorgon sites: no
// cookies, no personal data. Only on the live domain, never with Do Not Track or
// Global Privacy Control. Nothing is sent with the query string: count.js always
// adds location.search, which holds the names people check (?n=), so every count
// runs with the query briefly removed from the address. Events carry only the kind
// of action.
const ENDPOINT = 'https://neorgon.goatcounter.com/count';
const on =
  typeof location !== 'undefined' &&
  location.hostname === 'nombre.neorgon.org' &&
  navigator.doNotTrack !== '1' &&
  !navigator.globalPrivacyControl;

if (on) {
  window.goatcounter = { no_onload: true };
  const s = document.createElement('script');
  s.async = true;
  // Pinned with GoatCounter's published hash, as in the Neorgon header kit.
  s.src = 'https://gc.zgo.at/count.v5.js';
  s.integrity = 'sha384-atnOLvQb9t+jTSipvd75X2yginT4PjVbqDdlJAmxMm+wYElFmeR6EmLP5bYeoRVQ';
  s.crossOrigin = 'anonymous';
  s.dataset.goatcounter = ENDPOINT;
  s.addEventListener('load', () => count({ path: location.host + location.pathname }));
  document.head.appendChild(s);
}

// count.js reads location.search synchronously inside count(), so this is enough.
function count(vars) {
  if (!window.goatcounter?.count) return;
  const full = location.href;
  const bare = location.pathname + location.hash;
  if (location.search) history.replaceState(history.state, '', bare);
  try {
    window.goatcounter.count(vars);
  } finally {
    if (location.href !== full) history.replaceState(history.state, '', full);
  }
}

/** Count one action ("check/green", "compare", "idea", "print"). */
export function track(what) {
  if (!on) return;
  count({ path: `${location.host}/event/${what}`, title: what, event: true });
}
