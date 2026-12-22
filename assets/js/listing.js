import { $, $$, t } from './site.js';
const grid = $('#grid'), cards = $$('.card', grid), q = $('#search'), sels = $$('[data-filter]'), sort = $('[data-sort]'), url = new URLSearchParams(location.search);
// Arabic letters that people type interchangeably count as the same letter.
const norm = s => s.toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();
cards.forEach(c => { c.hay = norm(c.dataset.text); });
q.value = url.get('q') || ''; sels.forEach(s => { s.value = url.get(s.dataset.filter) || ''; if (s.selectedIndex < 0) s.value = ''; }); sort.value = url.get('sort') || 'new'; if (sort.selectedIndex < 0) sort.value = 'new';
function apply() {
  const terms = norm(q.value).split(/\s+/).filter(Boolean), on = sels.filter(s => s.value); let n = 0;
  cards.forEach(c => { const ok = terms.every(w => c.hay.includes(w)) && on.every(s => c.dataset[s.dataset.filter].split(' ').includes(s.value)); c.hidden = !ok; n += ok; });
  const by = { new: (a, b) => b.dataset.new - a.dataset.new || b.dataset.id - a.dataset.id, name: (a, b) => a.dataset.name.localeCompare(b.dataset.name, document.documentElement.lang), ref: (a, b) => a.dataset.ref.localeCompare(b.dataset.ref) }[sort.value];
  grid.append(...cards.toSorted ? cards.toSorted(by) : [...cards].sort(by));
  $('#count').textContent = t.pieces(n); $('#none').hidden = n > 0; $('#count').hidden = n === 0; $('#clear').hidden = !(terms.length || on.length);
  const p = new URLSearchParams(); if (q.value.trim()) p.set('q', q.value.trim()); on.forEach(s => p.set(s.dataset.filter, s.value)); if (sort.value !== 'new') p.set('sort', sort.value);
  history.replaceState(null, '', location.pathname + (p.size ? '?' + p : '') + location.hash);
}
q.addEventListener('input', apply); [...sels, sort].forEach(s => s.addEventListener('change', apply)); $('#filters').addEventListener('submit', e => e.preventDefault());
$('#clear').addEventListener('click', () => { q.value = ''; sels.forEach(s => { s.value = ''; }); apply(); q.focus(); });
if (matchMedia('(max-width:860px)').matches && !sels.some(s => s.value)) $('.fbox').open = false;
if (location.hash === '#search') q.focus(); addEventListener('hashchange', () => { if (location.hash === '#search') q.focus(); });
apply();
