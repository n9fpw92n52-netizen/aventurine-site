// Tiny static server that behaves like GitHub Pages under /aventurine-site/.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const types = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2', xml: 'application/xml', txt: 'text/plain', mp4: 'video/mp4' };
export function serve(root, port = 0, base = '/aventurine-site/') {
  return new Promise(ok => { const s = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); if (!p.startsWith(base)) { r.writeHead(404); return r.end('nope'); } p = path.join(root, p.slice(base.length)); if (!p.startsWith(root)) { r.writeHead(403); return r.end(); }
    if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html'); let code = 200; if (!fs.existsSync(p)) { code = 404; p = path.join(root, '404.html'); }
    r.writeHead(code, { 'Content-Type': types[p.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
  }).listen(port, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}${base}`, close: () => s.close() })); });
}
if (process.argv[1] === import.meta.filename) console.log((await serve(path.resolve(import.meta.dirname, '..'), +process.argv[2] || 8080)).url);
