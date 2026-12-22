import { $, $$, t, waLink } from './site.js';
/* WhatsApp message follows the chosen colour and size */
const ask = $('#ask'), pick = n => ($(`input[name=${n}]:checked`) || {}).value || '';
const upd = () => { const d = ask.dataset; ask.href = waLink(t.waDress(d.name, d.ref, pick('color'), pick('size'), d.url)); };
$$('.choice input').forEach(i => i.addEventListener('change', upd)); upd();
/* gallery */
const shots = $('#shots'), thumbs = $$('[data-shot]'), all = $$('.shot');
thumbs.forEach((b, i) => b.addEventListener('click', () => all[i].scrollIntoView({ block: 'nearest', inline: 'center' })));
if (thumbs.length) { const io = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) thumbs.forEach((b, i) => b.toggleAttribute('aria-current', all[i] === e.target)); }), { root: shots, threshold: .6 }); all.forEach(s => io.observe(s)); }
/* full-screen zoom: click a point to enlarge around it, then drag or scroll */
const z = $('#zoomer'), box = $('.zbox', z), im = $('img', z);
all.forEach(s => s.addEventListener('click', () => { im.src = s.dataset.zoom; box.classList.remove('on'); z.showModal(); }));
let drag = null, moved = false;
box.addEventListener('pointerdown', e => { moved = false; if (e.pointerType === 'mouse' && box.classList.contains('on')) drag = { x: e.clientX, y: e.clientY, l: box.scrollLeft, t: box.scrollTop }; });
box.addEventListener('pointermove', e => { if (!drag) return; if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) moved = true; box.scrollLeft = drag.l - (e.clientX - drag.x); box.scrollTop = drag.t - (e.clientY - drag.y); });
addEventListener('pointerup', () => { drag = null; }); im.draggable = false;
box.addEventListener('click', e => { if (moved) return; const r = im.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height; if (box.classList.toggle('on')) { box.scrollLeft = fx * im.offsetWidth - innerWidth / 2; box.scrollTop = fy * im.offsetHeight - innerHeight / 2; } });
/* 360-degree video turned by hand */
const sp = $('[data-spin]');
if (sp) {
  const v = $('video', sp); let a = 0, s = null;
  const turn = d => { a = ((d % 360) + 360) % 360; if (v.duration) v.currentTime = a / 360 * v.duration * .999; sp.setAttribute('aria-valuenow', Math.round(a)); };
  sp.addEventListener('pointerdown', e => { s = { x: e.clientX, a }; sp.setPointerCapture(e.pointerId); }); sp.addEventListener('pointermove', e => { if (s) turn(s.a + (e.clientX - s.x) * .8); });
  ['pointerup', 'pointercancel'].forEach(n => sp.addEventListener(n, () => { s = null; }));
  sp.addEventListener('keydown', e => { const k = { ArrowRight: 15, ArrowLeft: -15 }[e.key]; if (k) { e.preventDefault(); turn(a + k); } });
}
