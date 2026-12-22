// The only place the public site talks to the private database, and only through its public functions.
import { cfg } from './site.js';
export const online = !!cfg.api;
export async function rpc(fn, args = {}) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 9000);
  try {
    const r = await fetch(`${cfg.api.url.replace(/\/$/, '')}/rest/v1/rpc/${fn}`, { method: 'POST', signal: ctl.signal, headers: { apikey: cfg.api.key, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    const text = await r.text(), body = text ? JSON.parse(text) : null;
    if (!r.ok) throw Object.assign(new Error((body && body.message) || 'http ' + r.status), { status: r.status });
    return body;
  } finally { clearTimeout(timer); }
}
