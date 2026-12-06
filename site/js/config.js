// Where the domain/web Worker lives. On nombre.neorgon.org the Worker serves the whole
// site, so /api/* is same-origin. Anywhere else (the github.io copy) asks it across
// origins; local `npm run dev` is same-origin too.
// The Pages workflow overwrites this file when the WORKER_URL repository variable is set.
export const SITE_URL = 'https://nombre.neorgon.org';
const host = typeof location === 'undefined' ? 'localhost' : location.hostname;
const sameOrigin = host === 'nombre.neorgon.org' || host === 'localhost' || host === '127.0.0.1';
export const WORKER_URL = sameOrigin ? '' : SITE_URL;
