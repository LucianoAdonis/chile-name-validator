// .cl availability. NIC Chile runs no RDAP service, so this speaks WHOIS (port 43).
// The socket part lives in whois-socket.js so the parser can be tested in Node.

/** Read NIC Chile's WHOIS answer: 'registered', 'available' or 'unknown'. */
export function parseNicWhois(text) {
  const t = String(text ?? '').toLowerCase();
  if (!t.trim()) return 'unknown';
  if (/no entries found|no se encontr|no existe|not found|no match/.test(t)) return 'available';
  if (/registrant|titular|expiration date|fecha de expiraci|creation date|fecha de creaci|name server|servidores de nombre/.test(t)) {
    return 'registered';
  }
  return 'unknown';
}

/** Domain-safe labels for a name: "Café Tostado" -> ["cafetostado", "cafe-tostado"]. */
export function domainLabels(core) {
  const words = core.split(' ').filter(Boolean);
  const joined = words.join('');
  const labels = new Set();
  if (joined.length >= 2 && joined.length <= 63) labels.add(joined);
  if (words.length > 1) {
    const hyphen = words.join('-');
    if (hyphen.length <= 63) labels.add(hyphen);
  }
  return [...labels];
}

/** "com, .io,cl,bad!" -> ["com", "io"]: at most 5 safe TLDs, never .cl (always checked). */
export function parseTlds(text) {
  return String(text ?? 'com')
    .split(',')
    .map((t) => t.trim().toLowerCase().replace(/^\./, ''))
    .filter((t) => /^[a-z]{2,24}$/.test(t) && t !== 'cl')
    .slice(0, 5);
}
