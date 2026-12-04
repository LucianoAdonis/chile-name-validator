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
