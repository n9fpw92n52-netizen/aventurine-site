// Stand-ins for the outside services: an in-memory GitHub, and Supabase built from a real Postgres + PostgREST.
import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync, spawn } from 'node:child_process';
const sha = (type, b) => crypto.createHash('sha1').update(`${type} ${b.length}\0`).update(b).digest('hex');
export function fakeGitHub(root, dir, KEY) {
  const blobs = new Map(), trees = new Map(), commits = []; let ref, race = null;
  const addBlob = b => { const s = sha('blob', b); blobs.set(s, b); return s; }, addTree = t => { const s = sha('tree', Buffer.from(JSON.stringify([...t].sort()))); trees.set(s, t); return s; };
  const commit = (tree, parent, message) => { const c = { sha: crypto.randomBytes(20).toString('hex'), tree, parent, message, date: new Date().toISOString() }; commits.push(c); return c; };
  const deploy = () => { fs.rmSync(dir, { recursive: true, force: true }); for (const [p, s] of trees.get(ref.tree)) { const f = path.join(dir, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, blobs.get(s)); } };
  const first = new Map(); (function walk(d) { for (const e of fs.readdirSync(path.join(root, d), { withFileTypes: true })) { if (/^(\.git|node_modules|tests)$/.test(e.name)) continue; const p = d ? d + '/' + e.name : e.name; e.isDirectory() ? walk(p) : first.set(p, addBlob(fs.readFileSync(path.join(root, p)))); } })('');
  ref = commit(addTree(first), null, 'start'); deploy(); const denied = [];
  const files = () => trees.get(ref.tree), find = s => commits.find(c => c.sha === s);
  async function handle(route) {
    const q = route.request(), u = new URL(q.url()), p = decodeURIComponent(u.pathname.split('/aventurine-site/')[1]), m = q.method(), J = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    const auth = q.headers().authorization; if (auth !== 'Bearer ' + KEY && auth !== 'Bearer read-only') { denied.push(p); return J(401, { message: 'Bad credentials' }); } if (m !== 'GET' && auth === 'Bearer read-only') return J(403, { message: 'Resource not accessible by personal access token' });
    const body = q.postData() ? JSON.parse(q.postData()) : null; let x;
    if (p === 'git/ref/heads/main') return J(200, { object: { sha: ref.sha } });
    if ((x = p.match(/^contents\/(.+)/))) { const c = find(u.searchParams.get('ref')), s = c && trees.get(c.tree).get(x[1]); return s ? route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: blobs.get(s) }) : J(404, {}); }
    if (m === 'GET' && (x = p.match(/^git\/trees\/(\w+)/))) { const t = trees.get(find(x[1])?.tree || x[1]); return J(200, { truncated: false, tree: [...t].filter(([f]) => u.searchParams.has('recursive') || !f.includes('/')).map(([f, s]) => ({ path: f, type: 'blob', sha: s })) }); }
    if (m === 'GET' && (x = p.match(/^git\/commits\/(\w+)/))) return J(200, { tree: { sha: find(x[1]).tree } });
    if (p === 'commits') return J(200, [...commits].reverse().filter(c => { for (let r = ref; r; r = find(r.parent)) if (r === c) return true; }).map(c => ({ sha: c.sha, commit: { message: c.message, author: { date: c.date } } })));
    if (p === 'git/blobs') return J(201, { sha: addBlob(Buffer.from(body.content, 'base64')) });
    if (p === 'git/trees') { const t = new Map(trees.get(body.base_tree)); for (const e of body.tree) { if (e.sha === null) t.delete(e.path); else { const s = e.sha || addBlob(Buffer.from(e.content)); if (!blobs.has(s)) return J(422, { message: 'unknown blob' }); t.set(e.path, s); } } return J(201, { sha: addTree(t) }); }
    if (p === 'git/commits') return J(201, { sha: commit(body.tree, body.parents[0], body.message).sha });
    if (p === 'git/refs/heads/main' && m === 'PATCH') { if (race) { const f = race; race = null; f(); } const c = find(body.sha); if (body.force || c.parent !== ref.sha) return J(422, { message: 'Update is not a fast forward' }); ref = c; deploy(); return J(200, {}); }
    return J(404, { message: 'not faked: ' + m + ' ' + p });
  }
  return { handle, files, denied, count: () => commits.length, read: p => blobs.get(files().get(p))?.toString(), data: () => JSON.parse(blobs.get(files().get('data.json'))), other: (p, text) => { const t = new Map(files()); t.set(p, addBlob(Buffer.from(text))); ref = commit(addTree(t), ref.sha, 'someone else'); deploy(); }, onRace: f => { race = f; } };
}
export async function fakeSupabase(root, tools, owner, stranger) {
  const pg = 54330, rest = 54331, dir = execFileSync('bash', [root + '/tests/db.sh'], { env: { ...process.env, KEEP: '1', PGPORT: pg } }).toString().trim().split('\n').pop(), secret = crypto.randomBytes(32).toString('hex');
  const sql = s => execFileSync('psql', ['-h', '127.0.0.1', '-p', pg, '-U', 'postgres', '-d', 'postgres', '-qtA', '-v', 'ON_ERROR_STOP=1', '-c', s]).toString().trim();
  const uid = {}; for (const m of [owner, stranger]) uid[m] = sql(`insert into auth.users(email) values ('${m}') returning id`); sql(fs.readFileSync(root + '/backend/schema.sql', 'utf8').trim().split('\n').pop().replace(/^--\s*/, '').replace(/'YOUR-EMAIL'/, `'${owner}'`));
  fs.writeFileSync('/tmp/av-rest.conf', `db-uri = "postgres://postgres@127.0.0.1:${pg}/postgres"\ndb-schemas = "public"\ndb-anon-role = "anon"\njwt-secret = "${secret}"\nserver-host = "127.0.0.1"\nserver-port = ${rest}\nlog-level = "crit"\n`);
  const proc = spawn(path.join(tools, 'postgrest'), ['/tmp/av-rest.conf'], { stdio: 'ignore' }); for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${rest}/`)).ok) break; } catch { /* starting */ } await new Promise(r => setTimeout(r, 100)); }
  const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url'), jwt = (mail, key = secret) => { const h = b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ role: 'authenticated', sub: uid[mail], exp: Math.floor(Date.now() / 1000) + 3600 }); return h + '.' + crypto.createHmac('sha256', key).update(h).digest('base64url'); };
  let down = false;
  async function handle(route) {
    const q = route.request(), u = new URL(q.url()), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }; if (down) return route.abort(); if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (u.pathname.startsWith('/auth/v1/')) { if (u.pathname.endsWith('logout')) return route.fulfill({ status: 204, headers: cors }); const b = JSON.parse(q.postData()), mail = b.email || b.refresh_token, good = uid[mail] && (b.refresh_token || b.password === 'right'); return route.fulfill({ status: good ? 200 : 400, headers: cors, contentType: 'application/json', body: JSON.stringify(good ? { access_token: jwt(mail), refresh_token: mail, expires_in: 3600, user: { email: mail } } : { error_code: 'invalid_credentials', msg: 'Invalid login credentials' }) }); }
    const h = q.headers(), r = await fetch(`http://127.0.0.1:${rest}${u.pathname.replace('/rest/v1', '')}${u.search}`, { method: q.method(), headers: { 'content-type': 'application/json', ...(h.authorization ? { authorization: h.authorization } : {}), ...(h.prefer ? { prefer: h.prefer } : {}) }, body: q.method() === 'GET' ? undefined : q.postData() });
    return route.fulfill({ status: r.status, headers: cors, contentType: 'application/json', body: Buffer.from(await r.arrayBuffer()) });
  }
  return { handle, sql, jwt, rest, setDown: v => { down = v; }, close: () => { proc.kill(); const bin = fs.readdirSync('/usr/lib/postgresql').at(-1); execFileSync('su', ['postgres', '-s', '/bin/bash', '-c', `/usr/lib/postgresql/${bin}/bin/pg_ctl -D ${dir}/d -m immediate stop`], { stdio: 'ignore' }); fs.rmSync(dir, { recursive: true, force: true }); } };
}
