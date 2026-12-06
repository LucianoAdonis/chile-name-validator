// Domain registration status for every TLD that publishes RDAP (all gTLDs and many ccTLDs).
// IANA's bootstrap file maps each TLD to its registry's RDAP server.

const BOOTSTRAP = 'https://data.iana.org/rdap/dns.json';

export function rdapBaseFor(bootstrap, tld) {
  for (const [tlds, urls] of bootstrap.services ?? []) {
    if (tlds.includes(tld)) return urls.find((u) => u.startsWith('https://')) ?? urls[0];
  }
  return null;
}

async function loadBootstrap() {
  // Cloudflare caches this for a day, so it costs one fetch per day per data centre.
  const res = await fetch(BOOTSTRAP, { cf: { cacheTtl: 86400, cacheEverything: true } });
  if (!res.ok) throw new Error(`IANA bootstrap HTTP ${res.status}`);
  return res.json();
}

/** 'registered' | 'not-registered' | 'unknown' for one domain. */
export async function checkRdap(domain, bootstrap) {
  const tld = domain.split('.').pop();
  try {
    bootstrap ??= await loadBootstrap();
    const base = rdapBaseFor(bootstrap, tld);
    if (!base) return { domain, status: 'unknown', via: 'rdap', error: `.${tld} has no RDAP server` };
    const url = `${base.replace(/\/$/, '')}/domain/${domain}`;
    const res = await fetch(url, { headers: { accept: 'application/rdap+json', 'user-agent': 'valida-tu-nombre (+https://nombre.neorgon.org)' }, redirect: 'follow' });
    if (res.status === 404) return { domain, status: 'not-registered', via: 'rdap' };
    if (res.ok) return { domain, status: 'registered', via: 'rdap' };
    return { domain, status: 'unknown', via: 'rdap', error: `HTTP ${res.status}` };
  } catch (err) {
    return { domain, status: 'unknown', via: 'rdap', error: String(err.message ?? err) };
  }
}

export { loadBootstrap };
