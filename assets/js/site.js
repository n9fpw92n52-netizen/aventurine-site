import { T } from './i18n.js';
export const cfg = JSON.parse(document.getElementById('cfg').textContent);
export const t = T[cfg.lang];
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const waLink = m => `https://wa.me/${cfg.wa}?text=${encodeURIComponent(m)}`;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };

/* visits are counted as daily totals; nothing about the visitor is sent */
export async function track(kind, ref = '') { if (!cfg.api) return; try { const { rpc } = await import('./api.js'); await rpc('track', { p_kind: kind, p_ref: ref }); } catch { /* counting must never disturb the page */ } }

/* the list of visible dresses, already rendered as cards */
let cat; export const catalog = () => cat = cat || fetch(cfg.root + 'catalog.json').then(r => { if (!r.ok) throw new Error('catalog'); return r.json(); });
export const cardHtml = x => x.card[cfg.lang].replaceAll('%B%', cfg.base).replaceAll('%R%', cfg.root);

/* wishlist */
export const wish = {
  get() { try { const a = JSON.parse(store('av-wish') || '[]'); return Array.isArray(a) ? a.filter(x => typeof x === 'string').slice(0, 60) : []; } catch { return []; } },
  set(a) { store('av-wish', JSON.stringify([...new Set(a)])); paint(); },
  toggle(r) { const a = this.get(), on = !a.includes(r); this.set(on ? [...a, r] : a.filter(x => x !== r)); if (on) track('wishlist', r); return on; }
};
export function paint(root = document) {
  const a = wish.get();
  $$('[data-wish]', root).forEach(b => { const on = a.includes(b.dataset.wish); b.setAttribute('aria-pressed', on); const s = $('span', b); if (s) s.textContent = on ? t.saved : t.save; });
  $$('[data-wish-count]').forEach(n => { n.textContent = a.length; n.hidden = !a.length; });
}
paint(); addEventListener('storage', e => { if (e.key === 'av-wish') paint(); }); addEventListener('pageshow', () => paint());

document.addEventListener('click', e => {
  const b = e.target.closest('[data-wish]'); if (b) { wish.toggle(b.dataset.wish); dispatchEvent(new CustomEvent('wish')); return; }
  const l = e.target.closest('[data-lang]'); if (l) { store('av-lang', l.dataset.lang); if (location.search) l.href = l.href.split('?')[0] + location.search; return; }
  if (e.target.closest('[data-track=whatsapp]')) track('whatsapp', e.target.closest('[data-track=whatsapp]').dataset.ref || $('[data-dress]')?.dataset.dress || '');
  const c = e.target.closest('[data-close]'); if (c) c.closest('dialog').close();
});

/* menu */
const menu = $('#menu'), burger = $('.burger');
if (menu) {
  const lang = $('.tools .lang'); if (lang) menu.insertBefore(lang.cloneNode(true), $('.btn', menu));
  burger.addEventListener('click', () => { menu.showModal(); burger.setAttribute('aria-expanded', true); });
  menu.addEventListener('close', () => burger.setAttribute('aria-expanded', false));
  menu.addEventListener('click', e => { if (e.target === menu) menu.close(); });
}
/* header steps aside while reading down */
const top = $('.top'); let last = 0;
if (top) addEventListener('scroll', () => { const y = scrollY; top.classList.toggle('up', y > 260 && y > last); last = y; }, { passive: true });

/* headings arrive as they come into view */
if ('IntersectionObserver' in window) { const io = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' }); $$('.rv').forEach(h => io.observe(h)); } else $$('.rv').forEach(h => h.classList.add('in'));

/* the changing word in the headline */
const rot = $('.rot');
if (rot && !calm) {
  const words = JSON.parse(rot.dataset.rot), b = $('b', rot); let i = 0;
  if (words.length > 1) setInterval(() => { if (document.hidden) return; b.className = 'out'; setTimeout(() => { i = (i + 1) % words.length; b.className = 'in'; b.textContent = words[i]; b.offsetWidth; b.className = ''; }, 480); }, 3200);
}
/* the small golden light on each tap */
if (!calm) addEventListener('pointerdown', e => {
  const d = document.createElement('div'); d.className = 'burst'; d.style.cssText = `left:${e.clientX}px;top:${e.clientY}px`; d.innerHTML = '<i class="g"></i>' + Array.from({ length: 7 }, (_, i) => { const a = i / 7 * 6.28 + Math.random() * .5, r = 16 + Math.random() * 18; return `<i class="s" style="--x:${(Math.cos(a) * r).toFixed()}px;--y:${(Math.sin(a) * r).toFixed()}px"></i>`; }).join('');
  (document.querySelector('dialog[open]') || document.body).append(d); setTimeout(() => d.remove(), 850); dispatchEvent(new CustomEvent('avflash'));
}, { passive: true });

if ($('#gem')) (window.requestIdleCallback || setTimeout)(() => import('./gem.js'));
const pd = $('[data-dress]'); track('view', cfg.path.replace(/\/$/, '').slice(0, 60)); if (pd) track('dress', pd.dataset.dress); else if (/^collections\/./.test(cfg.path)) track('collection', cfg.path.split('/')[1]);
