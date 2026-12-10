// Cloudflare Worker (free plan): only the checks a browser cannot do itself.
//   GET /api/domains?name=Kumelen&tlds=com,io   .cl via WHOIS (port 43), others via RDAP
//   GET /api/web?name=Kumelen&context=Software   Brave Search, when BRAVE_API_KEY is set
// On nombre.neorgon.org it also serves the site: every other path is fetched from
// the GitHub Pages copy (PAGES_ORIGIN) and cached at the edge, so there is one
// deploy path for the page and the index (the Pages workflow) and no CORS.
import { coreName } from '../site/js/core/normalize.js';
import { domainLabels, parseTlds } from './whois.js';
import { checkCl, checkWhois } from './whois-socket.js';
import { checkRdap, loadBootstrap } from './rdap.js';
import { searchWeb } from './web.js';

const CACHE_SECONDS = 6 * 3600;
const SITE_CACHE_SECONDS = 3600;

// Shards requested with ?v=<build date> never change: a month. meta.json names the
// current build, so it stays short. Anything else (the page itself): 5 minutes.
function maxAge(url) {
  if (url.pathname === '/index/meta.json') return 300;
  if (url.pathname.startsWith('/index/')) return url.searchParams.has('v') ? 30 * 24 * 3600 : SITE_CACHE_SECONDS * 6;
  return 300;
}

/** The site, from GitHub Pages, through the edge cache. Only GET and HEAD. */
async function proxySite(request, env, ctx) {
  if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method not allowed', { status: 405 });
  const url = new URL(request.url);
  const upstream = new URL(env.PAGES_ORIGIN.replace(/\/$/, '') + url.pathname + url.search);
  const cache = caches.default;
  const key = new Request(upstream.toString());
  const cached = await cache.match(key);
  if (cached) return cached;
  const res = await fetch(upstream, { cf: { cacheTtl: Math.min(maxAge(url), SITE_CACHE_SECONDS), cacheEverything: true } });
  const headers = new Headers(res.headers);
  for (const h of ['set-cookie', 'x-github-request-id', 'x-proxy-cache', 'via', 'x-served-by', 'x-fastly-request-id']) headers.delete(h);
  if (res.ok) headers.set('cache-control', `public, max-age=${maxAge(url)}`);
  const out = new Response(res.body, { status: res.status, headers });
  if (res.ok) ctx.waitUntil(cache.put(key, out.clone()));
  return out;
}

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
    Promise.all(
      tlds.map(async (t) => {
        const rdap = await checkRdap(`${primary}.${t}`, bootstrap);
        return rdap.status === 'unknown' ? ((await checkWhois(rdap.domain)) ?? rdap) : rdap;
      }),
    ),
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
      // Local dev serves site/ directly; in production the site comes from GitHub Pages.
      if (env.ASSETS) return env.ASSETS.fetch(request);
      if (env.PAGES_ORIGIN) return proxySite(request, env, ctx);
      return json({ error: 'not found' }, 404, headers);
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
