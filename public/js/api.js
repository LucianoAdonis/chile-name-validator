// Calls to the Worker API.

async function getJson(url) {
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Error ${res.status}`);
  return body;
}

export const fetchCategories = () => getJson('/api/categories');
export const fetchStatus = () => getJson('/api/status');

export function fetchCheck(name, category, tlds) {
  const q = new URLSearchParams({ name, category, tlds: tlds ?? '' });
  return getJson(`/api/check?${q}`);
}
