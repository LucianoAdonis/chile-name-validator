// Calls to the Worker, which does only what a browser cannot: WHOIS for .cl,
// RDAP without CORS trouble, and web search with a secret key.
import { WORKER_URL } from './config.js';

async function getJson(path, params) {
  const res = await fetch(`${WORKER_URL}${path}?${new URLSearchParams(params)}`);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Error ${res.status}`);
  return body;
}

export const fetchDomains = (name, tlds) => getJson('/api/domains', { name, tlds: tlds ?? '' });
export const fetchWeb = (name, context) => getJson('/api/web', { name, context });
