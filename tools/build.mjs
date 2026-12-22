// node tools/build.mjs [outDir]   Regenerates every page from data.json.
import fs from 'node:fs'; import path from 'node:path';
import { migrate, validate } from '../assets/js/model.js'; import { renderSite, OWNED } from '../assets/js/render.js';
const root = path.resolve(import.meta.dirname, '..'), out = path.resolve(process.argv[2] || root);
const raw = JSON.parse(fs.readFileSync(path.join(root, 'data.json'), 'utf8'));
const media = raw.version ? {} : JSON.parse(fs.readFileSync(path.join(root, 'tools/v1-media.json'), 'utf8'));
const data = migrate(raw, media), errs = validate(data);
if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
if (!raw.version) fs.writeFileSync(path.join(root, 'data.json'), JSON.stringify(data, null, 1));
const files = renderSite(data);
const walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.name === '.git' || e.name === 'node_modules' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : [];
for (const f of walk(out)) { const r = path.relative(out, f).split(path.sep).join('/'); if (OWNED.test(r) && !files[r]) fs.rmSync(f); }
for (const [f, s] of Object.entries(files)) { const p = path.join(out, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); }
console.log(`${Object.keys(files).length} files written`);
