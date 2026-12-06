// .cl availability. NIC Chile runs no RDAP service, so this speaks WHOIS (port 43).
// The socket part lives in whois-socket.js so the parser can be tested in Node.

/** Read NIC Chile's WHOIS answer: 'registered', 'available' or 'unknown'. */
export function parseNicWhois(text) {
  const t = String(text ?? '').toLowerCase();
  if (!t.trim()) return 'unknown';
  if (/no entries found|no se encontr|no existe|not found|no match/.test(t)) return 'available';
  if (/registrant|registrar:|registry domain id|domain status|titular|expiration date|fecha de expiraci|creation date|fecha de creaci|name server|servidores de nombre/.test(t)) {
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

/** "com, .io,cl,bad!" -> ["com", "io"]: at most MAX_TLDS safe TLDs, never .cl (always checked). */
// Each extension is one RDAP lookup; 10 keeps a check well under the free plan's 50 subrequests.
export const MAX_TLDS = 10;

export function parseTlds(text) {
  return String(text ?? 'com')
    .split(',')
    .map((t) => t.trim().toLowerCase().replace(/^\./, ''))
    .filter((t) => /^[a-z]{2,24}$/.test(t) && t !== 'cl')
    .slice(0, MAX_TLDS);
}
