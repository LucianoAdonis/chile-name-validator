// How alike two names are, from 0 (nothing in common) to 1 (the same name).
import { coreName, DESCRIPTIVE, phonetic, significantWords } from './normalize.js';

/** Jaro-Winkler similarity of two strings. */
export function jaroWinkler(a, b) {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;
  const range = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const aHit = new Array(a.length).fill(false);
  const bHit = new Array(b.length).fill(false);
  let matches = 0;
  for (let i = 0; i < a.length; i++) {
    const lo = Math.max(0, i - range);
    const hi = Math.min(i + range + 1, b.length);
    for (let j = lo; j < hi; j++) {
      if (bHit[j] || a[i] !== b[j]) continue;
      aHit[i] = bHit[j] = true;
      matches++;
      break;
    }
  }
  if (!matches) return 0;
  let k = 0;
  let transpositions = 0;
  for (let i = 0; i < a.length; i++) {
    if (!aHit[i]) continue;
    while (!bHit[k]) k++;
    if (a[i] !== b[k]) transpositions++;
    k++;
  }
  const m = matches;
  const jaro = (m / a.length + m / b.length + (m - transpositions / 2) / m) / 3;
  let prefix = 0;
  while (prefix < 4 && a[prefix] && a[prefix] === b[prefix]) prefix++;
  return jaro + prefix * 0.1 * (1 - jaro);
}

/**
 * Similarity of a candidate name to an existing one.
 * Takes the best of: spelling (Jaro-Winkler on the core names), sound (the same
 * on phonetic keys) and containment (every significant word of the shorter name
 * appears in the longer one, as in "Tostado" inside "Cafe Tostado del Sur").
 */
export function nameSimilarity(candidate, existing) {
  const a = coreName(candidate);
  const b = coreName(existing);
  if (!a || !b) return 0;
  if (a === b) return 1;

  const spelling = jaroWinkler(a.replace(/ /g, ''), b.replace(/ /g, ''));
  const sound = jaroWinkler(phonetic(a), phonetic(b));

  const ra = significantWords(a);
  const rb = significantWords(b);
  let containment = 0;
  if (ra.length && rb.length) {
    const [shortRaw, longRaw] = ra.length <= rb.length ? [ra, rb] : [rb, ra];
    const short = shortRaw.map(phonetic);
    const long = longRaw.map(phonetic);
    const hits = short.filter((w) => long.includes(w)).length;
    // Containing the whole of the other name is close to identical, but a
    // longer name with extra distinctive words is a little less likely to be
    // confused. Descriptive extras ("tecnologia", "store") do not count.
    const extra = longRaw.filter((w, i) => !short.includes(long[i]) && !DESCRIPTIVE.has(w)).length;
    containment = hits === short.length ? Math.max(0.75, 0.95 - 0.05 * extra) : (0.6 * hits) / long.length;
  }

  return Math.min(1, Math.max(spelling * 0.97, sound * 0.95, containment));
}
