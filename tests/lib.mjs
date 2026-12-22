import { createRequire } from 'node:module'; import path from 'node:path';
export const root = path.resolve(import.meta.dirname, '..'), TOOLS = process.env.TOOLS || root;
const req = createRequire(import.meta.url); export const { chromium, devices } = req('playwright');
export const launch = () => chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
let bad = 0, n = 0; export const ok = (c, m, x = '') => { n++; if (!c) { bad++; console.log('FAIL', m, x); } else if (process.env.V) console.log('ok  ', m); };
export const done = name => { console.log(`${name}: ${n - bad} of ${n} checks passed`); process.exit(bad ? 1 : 0); };
export function watch(page, name) { page.on('pageerror', e => ok(false, `${name}: script error`, e.message)); page.on('console', m => { if (m.type() === 'error' && !/google|ERR_FAILED|status of 4/.test(m.text())) ok(false, `${name}: console error`, m.text()); }); }
export const noMaps = c => c.route(/google\.com/, r => r.abort());
