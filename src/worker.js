// Cloudflare Worker: serves the API; static files in public/ are served by the assets binding.
import { CATEGORIES } from './data/categories.js';
import { parseRequest, runCheck } from './check.js';
import { checkCl } from './sources/whois-socket.js';
import { indexStatus } from './sources/index-search.js';

const CACHE_SECONDS = 6 * 3600;

const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...extra },
  });

async function handleCheck(request, env, ctx) {
  const url = new URL(request.url);
  const params = parseRequest(url.searchParams);
  if (params.name.length < 2) return json({ error: 'Escribe un nombre de al menos 2 letras.' }, 400);

  // Same question, same answer for a few hours: protects NIC Chile and the search budget.
  const cacheKey = new Request(
    `https://cache.local/check?n=${encodeURIComponent(params.name.toLowerCase())}&c=${params.category?.id ?? ''}&t=${params.tlds.join(',')}`,
  );
  const cache = caches.default;
  const hit = await cache.match(cacheKey);
  if (hit) return hit;

  if (env.RATE_LIMITER) {
    const ip = request.headers.get('cf-connecting-ip') ?? 'anon';
    const { success } = await env.RATE_LIMITER.limit({ key: ip });
    if (!success) return json({ error: 'Demasiadas consultas seguidas. Espera un minuto.' }, 429);
  }

  const report = await runCheck(params, { db: env.DB, checkCl, braveKey: env.BRAVE_API_KEY });
  const response = json(report, 200, { 'cache-control': `public, max-age=${CACHE_SECONDS}` });
  ctx.waitUntil(cache.put(cacheKey, response.clone()));
  return response;
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    try {
      if (pathname === '/api/check') return await handleCheck(request, env, ctx);
      if (pathname === '/api/categories') {
        return json(CATEGORIES.map(({ id, label }) => ({ id, label })), 200, { 'cache-control': 'public, max-age=3600' });
      }
      if (pathname === '/api/status') return json({ ok: true, index: await indexStatus(env.DB) });
      if (pathname.startsWith('/api/')) return json({ error: 'not found' }, 404);
      return env.ASSETS.fetch(request);
    } catch (err) {
      console.error(err);
      return json({ error: 'Error interno. Intenta de nuevo.' }, 500);
    }
  },
};
