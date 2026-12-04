// Cloudflare Worker (free plan): only the checks a browser cannot do itself.
//   GET /api/domains?name=Kumelen&tlds=com,io   .cl via WHOIS (port 43), others via RDAP
//   GET /api/web?name=Kumelen&context=Software   Brave Search, when BRAVE_API_KEY is set
// The page and the trademark/company index are static files on GitHub Pages.
import { coreName } from '../site/js/core/normalize.js';
import { domainLabels, parseTlds } from './whois.js';
import { checkCl } from './whois-socket.js';
import { checkRdap, loadBootstrap } from './rdap.js';
import { searchWeb } from './web.js';

const CACHE_SECONDS = 6 * 3600;

function cors(request, env) {
  const origin = request.headers.get('origin') ?? '';
  const allowed = String(env.ALLOWED_ORIGINS ?? '*').split(',').map((s) => s.trim());
  const ok = allowed.includes('*') || allowed.includes(origin);
  return ok && origin ? { 'access-control-allow-origin': allowed.includes('*') ? '*' : origin, vary: 'origin' } : {};
}

const json = (body, status, headers) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...headers } });

async function domains(name, tlds) {
  const labels = domainLabels(coreName(name));
  const primary = labels[0];
  if (!primary) return { level: 'unknown', cl: [], others: [] };
  const bootstrap = tlds.length ? await loadBootstrap().catch(() => undefined) : undefined;
  const [cl, others] = await Promise.all([
    Promise.all(labels.map((l) => checkCl(`${l}.cl`))),
    Promise.all(tlds.map((t) => checkRdap(`${primary}.${t}`, bootstrap))),
  ]);
  // Only the main .cl sets the light: a taken .cl is a real cost, a taken .com is common.
  const s = cl[0].status;
  return { level: s === 'available' ? 'green' : s === 'registered' ? 'amber' : 'unknown', cl, others };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const headers = cors(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...headers, 'access-control-allow-methods': 'GET' } });
    if (!['/api/domains', '/api/web'].includes(url.pathname)) {
      // Local dev serves the site from the same Worker; in production the site is on Pages.
      return env.ASSETS ? env.ASSETS.fetch(request) : json({ error: 'not found' }, 404, headers);
    }

    const name = String(url.searchParams.get('name') ?? '').trim().slice(0, 80);
    if (name.length < 2) return json({ error: 'Escribe un nombre de al menos 2 letras.' }, 400, headers);

    // Same question, same answer for a few hours: protects NIC Chile and the search budget.
    const cache = caches.default;
    const cacheKey = new Request(`https://cache.local${url.pathname}?${url.searchParams}`);
    const hit = await cache.match(cacheKey);
    if (hit) return new Response(hit.body, { status: hit.status, headers: { ...Object.fromEntries(hit.headers), ...headers } });

    if (env.RATE_LIMITER) {
      const { success } = await env.RATE_LIMITER.limit({ key: request.headers.get('cf-connecting-ip') ?? 'anon' });
      if (!success) return json({ error: 'Demasiadas consultas seguidas. Espera un minuto.' }, 429, headers);
    }

    try {
      const body =
        url.pathname === '/api/domains'
          ? await domains(name, parseTlds(url.searchParams.get('tlds')))
          : await searchWeb(name, { label: url.searchParams.get('context') ?? '' }, env.BRAVE_API_KEY);
      const response = json(body, 200, { 'cache-control': `public, max-age=${CACHE_SECONDS}` });
      ctx.waitUntil(cache.put(cacheKey, response.clone()));
      return new Response(response.body, { status: 200, headers: { ...Object.fromEntries(response.headers), ...headers } });
    } catch (err) {
      console.error(err);
      return json({ error: 'Error interno. Intenta de nuevo.' }, 500, headers);
    }
  },
};
