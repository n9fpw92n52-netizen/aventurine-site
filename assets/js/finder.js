import { $, t, catalog, cardHtml, paint, track, waLink } from './site.js';
import { esc } from './render-lite.js';
const f = $('#finder'), out = $('#results'), err = $('#finder-e');
f.addEventListener('submit', async e => {
  e.preventDefault(); const want = [...new FormData(f)]; err.textContent = want.length ? '' : t.choose; if (!want.length) return;
  let cat; try { cat = await catalog(); } catch { err.textContent = t.failed; return; }
  const scored = Object.values(cat).map(x => ({ x, n: want.filter(([k, v]) => x[k].includes(v)).length }));
  const full = scored.filter(s => s.n === want.length), near = scored.filter(s => s.n && s.n < want.length).sort((a, b) => b.n - a.n).slice(0, 6);
  const cards = (l, why) => `<div class="grid">${l.map(s => `<div>${cardHtml(s.x)}${why ? `<p class="why">${esc(t.match(s.n, want.length))}</p>` : ''}</div>`).join('')}</div>`;
  out.innerHTML = `<h2>${esc(t.exact(full.length))}</h2>${full.length ? cards(full) : ''}${near.length ? `<h2>${esc(t.near)}</h2>${cards(near, true)}` : !full.length ? `<p>${esc(t.noNear)}</p><p><a class="btn line" href="${esc(waLink(t.waHello))}" target="_blank" rel="noopener">${esc(t.whatsapp)}</a></p>` : ''}`;
  paint(out); out.hidden = false; out.focus({ preventScroll: true }); out.scrollIntoView(); track('finder');
});
f.addEventListener('reset', () => { out.hidden = true; out.innerHTML = ''; err.textContent = ''; scrollTo({ top: 0 }); });
