// Name normalisation and Spanish phonetic keys.
// Shared by the Worker (at query time) and the import scripts (at index time),
// so a name is always reduced the same way on both sides.

// Words that say what kind of company something is, not what it is called.
// They are kept in the displayed name but never used to find matches.
const LEGAL_FORMS = new Set([
  'spa', 'sa', 'ltda', 'limitada', 'eirl', 'cia', 'compania', 'y', 'e', 'sociedad', 'soc',
  'empresa', 'empresas', 'individual', 'responsabilidad', 'anonima', 'anonimas', 'cerrada',
  'abierta', 'por', 'acciones', 'inc', 'llc', 'ltd', 'gmbh', 'srl', 'sl', 'ag', 'co', 'corp',
]);

// Very common words that would match half of Chile. Also never used to find matches.
const STOPWORDS = new Set([
  'de', 'del', 'la', 'las', 'el', 'los', 'en', 'para', 'con', 'a', 'al', 'o', 'u', 'the', 'and', 'of',
  'comercial', 'comercializadora', 'servicios', 'servicio', 'inversiones', 'inversion', 'inmobiliaria',
  'chile', 'chilena', 'chileno', 'group', 'grupo', 'hermanos', 'hijos', 'asociados', 'consultores',
  'importadora', 'exportadora', 'distribuidora', 'industrial', 'ingenieria', 'constructora', 'transportes',
  'limitada', 'spa',
]);

// Words that describe the business rather than name it ("Kumelen Tecnologia" is
// still "Kumelen"). Used only when weighing extra words in a longer name.
export const DESCRIPTIVE = new Set([
  'tecnologia', 'tecnologias', 'tech', 'software', 'digital', 'digitales', 'labs', 'lab', 'studio', 'estudio',
  'consultora', 'consultoria', 'store', 'tienda', 'shop', 'market', 'food', 'foods', 'alimentos', 'cafe',
  'restaurant', 'restaurante', 'bar', 'spa', 'travel', 'tours', 'turismo', 'design', 'diseno', 'media',
  'marketing', 'agencia', 'group', 'global', 'solutions', 'soluciones', 'sur', 'norte', 'online', 'app',
  'cafeteria', 'coffee', 'tostaduria', 'panaderia', 'pasteleria', 'boutique', 'servicios', 'chile', 'express',
]);

/** Lowercase, strip accents and punctuation, collapse spaces. "Café Tostado S.p.A." -> "cafe tostado spa" */
export function normalize(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' y ')
    .replace(/(\w)\.(?=\w\.)/g, '$1') // s.p.a. -> spa., e.i.r.l. -> eirl.
    .replace(/(\w)\.(?=\w\b)/g, '$1')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/** Normalised name without legal-form words: "cafe tostado spa" -> "cafe tostado" */
export function coreName(text) {
  const words = normalize(text).split(' ').filter(Boolean);
  const kept = words.filter((w) => !LEGAL_FORMS.has(w));
  return (kept.length ? kept : words).join(' ');
}

/** The words worth searching on: no legal forms, no stopwords, at least 3 characters. */
export function significantWords(text) {
  return coreName(text)
    .split(' ')
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

/**
 * A rough Spanish sound-alike key, so spellings a listener cannot tell apart
 * collapse together: "Kafé" and "Café" -> "kafe", "Vaya" and "Balla" -> "baya",
 * "Wawa" and "Guagua" -> "uaua", "Spot" and "Espot" -> "spot".
 */
export function phonetic(word) {
  let w = normalize(word).replace(/ /g, '');
  if (!w) return '';
  w = w
    .replace(/ph/g, 'f')
    .replace(/ch/g, '#') // keep "ch" as its own sound
    .replace(/qu([ei])/g, 'k$1')
    .replace(/q/g, 'k')
    .replace(/c([ei])/g, 's$1')
    .replace(/c/g, 'k')
    .replace(/g([ei])/g, 'j$1')
    .replace(/gu([ei])/g, 'g$1')
    .replace(/z/g, 's')
    .replace(/x/g, 'ks')
    .replace(/v/g, 'b')
    .replace(/n([bp])/g, 'm$1') // "Enbase" and "Embase" sound the same
    .replace(/gu([ao])/g, 'u$1') // "Guagua", "Huahua" and "Wawa"
    .replace(/w/g, 'u')
    .replace(/ll/g, 'y')
    .replace(/h/g, '')
    .replace(/^es(?=[ptkbdfgmnl])/, 's') // "Espot" is how "Spot" is said here
    .replace(/y$/g, 'i')
    .replace(/#/g, 'ch')
    .replace(/(.)\1+/g, '$1'); // "coffee" -> "kofe"
  return w;
}

/**
 * The search keys stored for a name and looked up for a query: the phonetic key
 * of each significant word, plus those words run together, so "Cafe Tostado"
 * and "CafeTostado" still meet.
 */
export function searchKeys(text) {
  const words = significantWords(text);
  const keys = new Set(words.map(phonetic).filter((k) => k.length >= 3));
  // The run-together key only when there are words to join. Built from the
  // significant words, not the full name: "Comercial Santa Ana" must not land
  // every "Comercial ..." company in the same giant "kome" shard.
  const joined = phonetic(words.length ? words.join('') : coreName(text));
  if (joined.length >= 3 && (words.length !== 1 || !keys.size)) keys.add(joined);
  return [...keys];
}
