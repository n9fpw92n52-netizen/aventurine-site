// The private database: appointments, inquiries, reviews and counters. Needs its own sign-in.
const K = 'av-db'; let S = null, conf = { url: '', key: '' };
try { S = JSON.parse(localStorage.getItem(K) || 'null'); } catch { S = null; }
const keep = s => { S = s; try { s ? localStorage.setItem(K, JSON.stringify(s)) : localStorage.removeItem(K); } catch { /* private mode */ } };
export const setup = b => { conf = { url: (b.url || '').replace(/\/$/, ''), key: b.key || '' }; if (S && S.url !== conf.url) keep(null); };
export const configured = () => !!(conf.url && conf.key);
export const signedIn = () => configured() && !!S;
export const email = () => S && S.email;
async function call(path, { method = 'GET', body, auth = true, prefer } = {}) {
  if (auth && S && Date.now() > S.exp - 60000) await refresh();
  let r; try { r = await fetch(conf.url + path, { method, headers: { apikey: conf.key, 'Content-Type': 'application/json', ...(auth && S ? { Authorization: 'Bearer ' + S.token } : {}), ...(prefer ? { Prefer: prefer } : {}) }, body: body && JSON.stringify(body) }); }
  catch { throw new Error('The database did not answer. Free Supabase projects pause after a quiet week: open supabase.com and press “Resume project”.'); }
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch { /* not JSON */ }
  if (!r.ok) { if (r.status === 401 && auth) { keep(null); throw Object.assign(new Error('Your sign-in ended. Please sign in again.'), { auth: true }); } const m = (j && (j.message || j.msg || j.error_description)) || 'Error ' + r.status; throw new Error(/no_overlap/.test(m) ? 'That time overlaps another booking. Choose a different time.' : m); }
  return j;
}
const take = j => keep({ url: conf.url, token: j.access_token, refresh: j.refresh_token, exp: Date.now() + j.expires_in * 1000, email: j.user && j.user.email });
let going = null;
const refresh = () => going = going || call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', auth: false, body: { refresh_token: S.refresh } }).then(take, () => { keep(null); throw Object.assign(new Error('Your sign-in ended. Please sign in again.'), { auth: true }); }).finally(() => { going = null; });
export async function signIn(mail, password) {
  take(await call('/auth/v1/token?grant_type=password', { method: 'POST', auth: false, body: { email: mail, password } }).catch(e => { throw new Error(/invalid/i.test(e.message) ? 'Wrong email or password.' : e.message); }));
  if (await call('/rest/v1/rpc/is_admin', { method: 'POST', body: {} }) !== true) { keep(null); throw new Error('This account exists but is not on the staff list. Run the last line of the setup file with this email.'); }
}
export async function signOut() { try { await call('/auth/v1/logout', { method: 'POST' }); } catch { /* signing out locally is enough */ } keep(null); }
export const test = () => call('/rest/v1/rpc/open_slots', { method: 'POST', auth: false, body: { p_from: '2030-01-01', p_to: '2030-01-02' } });
export const list = (table, q) => call(`/rest/v1/${table}?${q}`);
export const patch = (table, id, body) => call(`/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body, prefer: 'return=representation' }).then(r => { if (!r || !r.length) throw new Error('Nothing was changed. It may have been deleted.'); return r[0]; });
export const insert = (table, body) => call(`/rest/v1/${table}`, { method: 'POST', body, prefer: 'return=representation' }).then(r => r[0]);
export const remove = (table, id) => call(`/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
