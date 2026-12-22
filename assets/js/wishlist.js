import { $, $$, t, cfg, wish, catalog, cardHtml, paint, waLink, track } from './site.js';
import { esc } from './render-lite.js';
const grid = $('#wish-grid'), acts = $('#wish-acts'), note = $('#wish-note'), url = new URLSearchParams(location.search);
const shared = (url.get('d') || '').split(',').filter(r => /^[A-Za-z0-9-]{2,20}$/.test(r)).slice(0, 40);
const say = s => { note.textContent = s; note.hidden = !s; };
const cat = await catalog().catch(() => null);
function draw() {
  if (!cat) { say(t.failed); return; }
  const mine = wish.get(), gone = mine.filter(r => !cat[r]); if (gone.length) { wish.set(mine.filter(r => cat[r])); say(t.wishGone(gone.length)); }
  const list = (shared.length ? shared : wish.get()).filter(r => cat[r]);
  grid.innerHTML = list.map(r => cardHtml(cat[r])).join(''); paint(grid);
  $('#wish-empty').hidden = list.length > 0; acts.hidden = !list.length; if (shared.length && list.length) $('#wish-intro').textContent = t.wishShared;
  if (!list.length) return;
  const link = `${cfg.site}${cfg.lang === 'en' ? 'en/' : ''}wishlist/?d=${list.join(',')}`, lines = list.map(r => `• ${cat[r].name[cfg.lang] || cat[r].name.ar} (${r})`).join('\n');
  acts.innerHTML = `<a class="btn green" id="w-send" target="_blank" rel="noopener" href="${esc(waLink(t.waWish(lines + '\n' + link)))}">${esc(t.wishSend)}</a><a class="btn line" href="${cfg.base}appointment/?dress=${list.join(',')}">${esc(t.appointment)}</a>${shared.length ? `<button class="btn line" id="w-keep" type="button">${esc(t.wishKeep)}</button>` : `<button class="btn line" id="w-share" type="button">${esc(t.share)}</button><button class="textbtn" id="w-clear" type="button">${esc(t.clearAll)}</button>`}`;
  $('#w-send').onclick = () => track('whatsapp', 'wishlist');
  if (shared.length) $('#w-keep').onclick = () => { wish.set([...wish.get(), ...list]); location.href = cfg.base + 'wishlist/'; };
  else {
    $('#w-clear').onclick = () => { wish.set([]); draw(); };
    $('#w-share').onclick = async () => { try { if (navigator.share) await navigator.share({ title: t.wishTitle, url: link }); else { await navigator.clipboard.writeText(link); say(t.copied); } } catch (e) { if (e.name !== 'AbortError') say(link); } };
  }
}
addEventListener('wish', () => { if (!shared.length) draw(); }); draw();
