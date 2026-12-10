// Ideas when a name is taken: other names in the same style, each checked against
// the trademark and company index for the same rubro, and shown only if both come
// out clean. Domains are not checked here; a click runs the full check.
import { normalize, significantWords, DESCRIPTIVE } from './core/normalize.js';
import { searchCompanies, searchMarks } from './search.js';

// Native trees, birds, plants and Mapudungun words: short, easy to say, and Chilean.
const WORDS = [
  'Lenga', 'Ulmo', 'Quillay', 'Boldo', 'Maqui', 'Murta', 'Calafate', 'Chilco', 'Copihue', 'Pehuén',
  'Nalca', 'Luma', 'Tepa', 'Raulí', 'Alerce', 'Pudú', 'Chucao', 'Queltehue', 'Loica', 'Diuca',
  'Tenca', 'Chincol', 'Mawida', 'Lafken', 'Rayen', 'Antu', 'Litre', 'Peumo', 'Canelo', 'Coigüe',
  'Huiro', 'Changle', 'Michay', 'Chaura', 'Llareta', 'Puye', 'Notro', 'Chagual', 'Fiofío', 'Cachaña',
];

// The same name always gets the same ideas, so a shared link shows what its sender saw.
function seeded(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 2 ** 32);
}

/** Candidate names: the descriptive word of the original ("Café") with a Chilean word, or the word alone. */
export function candidates(name, count = 10) {
  const words = normalize(name).split(' ');
  const original = name.trim().split(/\s+/);
  const descriptive = original.filter((w, i) => DESCRIPTIVE.has(words[i]));
  const lead = descriptive[0] ? descriptive[0][0].toUpperCase() + descriptive[0].slice(1) : '';
  const own = new Set(significantWords(name));
  const rand = seeded(normalize(name));
  const pool = WORDS.filter((w) => !own.has(normalize(w)));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count).map((w) => (lead ? `${lead} ${w}` : w));
}

/** Up to `want` ideas with no red or amber trademark or company in the rubro. */
export async function suggestNames(name, category, want = 4) {
  const ok = [];
  const list = candidates(name, 16);
  for (let i = 0; i < list.length && ok.length < want; i += 4) {
    const batch = list.slice(i, i + 4);
    const results = await Promise.all(
      batch.map(async (n) => {
        const [m, c] = await Promise.all([searchMarks(n, category), searchCompanies(n, category)]);
        return m.level === 'green' && c.level === 'green' ? n : null;
      }),
    );
    ok.push(...results.filter(Boolean));
  }
  return ok.slice(0, want);
}
