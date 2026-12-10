// Visit counts with GoatCounter, the same account as the other Neorgon sites: no
// cookies, no personal data. Only on the live domain, never with Do Not Track or
// Global Privacy Control. Paths are sent without the query string, so the names
// people type never leave the browser; events carry only the kind of action.
const ENDPOINT = 'https://neorgon.goatcounter.com/count';
const on =
  typeof location !== 'undefined' &&
  location.hostname === 'nombre.neorgon.org' &&
  navigator.doNotTrack !== '1' &&
  !navigator.globalPrivacyControl;

if (on) {
  window.goatcounter = { path: () => location.host + location.pathname };
  const s = document.createElement('script');
  s.async = true;
  // Pinned with GoatCounter's published hash, as in the Neorgon header kit.
  s.src = 'https://gc.zgo.at/count.v5.js';
  s.integrity = 'sha384-atnOLvQb9t+jTSipvd75X2yginT4PjVbqDdlJAmxMm+wYElFmeR6EmLP5bYeoRVQ';
  s.crossOrigin = 'anonymous';
  s.dataset.goatcounter = ENDPOINT;
  document.head.appendChild(s);
}

/** Count one action ("check/green", "compare", "idea", "print"). */
export function track(what) {
  if (!on) return;
  window.goatcounter?.count?.({ path: `${location.host}/event/${what}`, title: what, event: true });
}
