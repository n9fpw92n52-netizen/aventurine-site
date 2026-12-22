// Website content is stored in the GitHub repository. GitHub itself checks the key on every request,
// so nobody without a valid key can change anything, whatever page they open.
import { migrate, validate } from '../model.js';
import { renderSite, OWNED } from '../render.js';
export const REPO = 'n9fpw92n52-netizen/aventurine-site', BRANCH = 'main';
const API = `https://api.github.com/repos/${REPO}/`, K = 'av-gh';
const get = s => { try { return s.getItem(K) || ''; } catch { return ''; } };
let token = get(localStorage) || get(sessionStorage), dataSha = '';
export const signedIn = () => !!token;
export function setToken(t, keep) { token = t; signOut(true); try { (keep ? localStorage : sessionStorage).setItem(K, t); } catch { /* private mode: key lives until reload */ } }
export function signOut(soft) { try { localStorage.removeItem(K); sessionStorage.removeItem(K); } catch { /* nothing stored */ } if (!soft) token = ''; }

async function api(path, { method = 'GET', body, raw } = {}) {
  let r; try { r = await fetch(API + path, { method, cache: 'no-store', headers: { Authorization: 'Bearer ' + token, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, body: body && JSON.stringify(body) }); }
  catch { throw new Error('No connection. Check your internet and try again.'); }
  if (!r.ok) {
    const m = (await r.json().catch(() => ({}))).message || '';
    throw Object.assign(new Error(r.status === 401 ? 'GitHub did not accept this key. It may be mistyped or expired.' : r.status === 403 || r.status === 404 ? 'This key is not allowed to do that. It needs “Contents: Read and write” for the aventurine-site repository.' : `GitHub answered ${r.status}. ${m}`), { status: r.status });
  }
  return raw ? r.text() : r.json();
}
const head = async () => (await api(`git/ref/heads/${BRANCH}?t=${Date.now()}`)).object.sha;
const at = async (sha, file) => api(`contents/${file}?ref=${sha}`, { raw: true });
const parse = async (text, sha) => { const o = JSON.parse(text); return migrate(o, o.version ? {} : JSON.parse(await at(sha, 'tools/v1-media.json').catch(() => fetch('tools/v1-media.json').then(r => r.text())))); };

export async function load() {
  const c = await head(), [text, tree] = await Promise.all([at(c, 'data.json'), api(`git/trees/${c}`)]);
  dataSha = tree.tree.find(t => t.path === 'data.json').sha; return parse(text, c);
}
export const history = async () => (await api(`commits?path=data.json&per_page=20&sha=${BRANCH}`)).map(c => ({ sha: c.sha, when: c.commit.author.date, text: c.commit.message.split('\n')[0] }));
export const version = async sha => parse(await at(sha, 'data.json'), sha);

const enc = new TextEncoder();
async function blobSha(bytes) { const h = enc.encode(`blob ${bytes.length}\0`), a = new Uint8Array(h.length + bytes.length); a.set(h); a.set(bytes, h.length); return [...new Uint8Array(await crypto.subtle.digest('SHA-1', a))].map(x => x.toString(16).padStart(2, '0')).join(''); }
const b64 = bytes => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = no; f.readAsDataURL(new Blob([bytes])); });

// Publishes content, pages and new media as ONE commit: the site either changes completely or not at all.
export async function publish(data, uploads, message, step = () => {}) {
  const errs = validate(data); if (errs.length) throw Object.assign(new Error(errs.join('\n')), { list: errs });
  step('Building the pages…');
  const text = { ...renderSite(data), 'data.json': JSON.stringify(data, null, 1) };
  for (let attempt = 0; ; attempt++) {
    const parent = await head(), commit = await api(`git/commits/${parent}`), tree = await api(`git/trees/${commit.tree.sha}?recursive=1`);
    if (tree.truncated) throw new Error('The repository is too large to publish safely.');
    const now = Object.fromEntries(tree.tree.filter(t => t.type === 'blob').map(t => [t.path, t.sha]));
    if (now['data.json'] !== dataSha) throw Object.assign(new Error('The website was changed somewhere else after you opened this page. Reload to get the latest version, then make your change again.'), { conflict: true });
    const entries = []; let newSha = dataSha;
    for (const [path, s] of Object.entries(text)) { const sha = await blobSha(enc.encode(s)); if (path === 'data.json') newSha = sha; if (now[path] !== sha) entries.push({ path, mode: '100644', type: 'blob', content: s }); }
    for (const path of Object.keys(now)) if (OWNED.test(path) && !(path in text)) entries.push({ path, mode: '100644', type: 'blob', sha: null });
    let i = 0; for (const [path, bytes] of uploads) { step(`Uploading file ${++i} of ${uploads.size}…`); const b = await api('git/blobs', { method: 'POST', body: { content: await b64(bytes), encoding: 'base64' } }); entries.push({ path, mode: '100644', type: 'blob', sha: b.sha }); }
    if (!entries.length) return 0;
    step('Publishing…');
    const t = await api('git/trees', { method: 'POST', body: { base_tree: commit.tree.sha, tree: entries } }), c = await api('git/commits', { method: 'POST', body: { message, tree: t.sha, parents: [parent] } });
    try { await api(`git/refs/heads/${BRANCH}`, { method: 'PATCH', body: { sha: c.sha, force: false } }); dataSha = newSha; return entries.length; }
    catch (e) { if (e.status !== 422 || attempt) throw e; }
  }
}
