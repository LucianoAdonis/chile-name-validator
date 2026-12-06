// Raw WHOIS over TCP from a Cloudflare Worker.
import { connect } from 'cloudflare:sockets';
import { parseNicWhois } from './whois.js';

const NIC_WHOIS = { hostname: 'whois.nic.cl', port: 43 };
const TIMEOUT_MS = 6000;

export async function whoisQuery(domain, server = NIC_WHOIS) {
  const socket = connect(server);
  const timer = new Promise((_, reject) => setTimeout(() => reject(new Error('whois timeout')), TIMEOUT_MS));
  const talk = (async () => {
    const writer = socket.writable.getWriter();
    await writer.write(new TextEncoder().encode(`${domain}\r\n`));
    writer.releaseLock();
    const reader = socket.readable.getReader();
    const decoder = new TextDecoder();
    let text = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
      if (text.length > 20000) break;
    }
    return text;
  })();
  try {
    return await Promise.race([talk, timer]);
  } finally {
    socket.close().catch(() => {});
  }
}

export async function checkCl(domain) {
  try {
    const raw = await whoisQuery(domain);
    return { domain, status: parseNicWhois(raw), via: 'whois.nic.cl' };
  } catch (err) {
    return { domain, status: 'unknown', via: 'whois.nic.cl', error: String(err.message ?? err) };
  }
}

// Registries with no usable RDAP from Cloudflare (none published, or they refuse
// Cloudflare's network): ask their WHOIS on port 43 instead, as for .cl.
export const WHOIS_FALLBACK = { io: 'whois.nic.io', co: 'whois.nic.co', lat: 'whois.nic.lat', shop: 'whois.nic.shop', ai: 'whois.nic.ai' };

export async function checkWhois(domain) {
  const hostname = WHOIS_FALLBACK[domain.split('.').pop()];
  if (!hostname) return null;
  try {
    const status = parseNicWhois(await whoisQuery(domain, { hostname, port: 43 }));
    return { domain, status: status === 'available' ? 'not-registered' : status, via: hostname };
  } catch (err) {
    return { domain, status: 'unknown', via: hostname, error: String(err.message ?? err) };
  }
}
