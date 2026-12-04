// Web presence through the Brave Search API (needs the BRAVE_API_KEY secret).
import { nameSimilarity } from '../site/js/core/similarity.js';

export async function searchWeb(name, category, apiKey) {
  const first = (category?.label ?? '').split(/[ ,(]/)[0];
  const query = first ? `"${name}" ${first}` : `"${name}"`;
  const manual = `https://www.google.com/search?q=${encodeURIComponent(`"${name}" Chile`)}`;
  if (!apiKey) {
    return { level: 'unknown', hits: [], manual, note: 'Búsqueda web automática desactivada (falta BRAVE_API_KEY).' };
  }
  try {
    const url = new URL('https://api.search.brave.com/res/v1/web/search');
    url.searchParams.set('q', query);
    url.searchParams.set('country', 'CL');
    url.searchParams.set('search_lang', 'es');
    url.searchParams.set('count', '10');
    const res = await fetch(url, { headers: { accept: 'application/json', 'X-Subscription-Token': apiKey } });
    if (!res.ok) throw new Error(`Brave HTTP ${res.status}`);
    const data = await res.json();
    const hits = (data.web?.results ?? []).map((r) => {
      const host = new URL(r.url).hostname.replace(/^www\./, '');
      const similarity = Math.max(nameSimilarity(name, r.title ?? ''), nameSimilarity(name, host.split('.')[0]));
      return { title: r.title, url: r.url, description: r.description, similarity };
    });
    const strong = hits.filter((h) => h.similarity >= 0.9);
    return {
      level: strong.length ? 'amber' : 'green',
      hits,
      manual,
      note: strong.length ? 'Ya hay sitios usando un nombre igual o muy parecido.' : undefined,
    };
  } catch (err) {
    return { level: 'unknown', hits: [], manual, error: String(err.message ?? err) };
  }
}
