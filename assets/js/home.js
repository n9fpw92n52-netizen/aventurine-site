// Quick filters for the dresses on the homepage.
import { $, $$ } from './site.js';
const grid = $('#shop-grid');
if (grid) {
  const cards = $$('.card', grid), chips = $$('.chip[data-c]'), col = $('#shop-color'), none = $('#shop-none'); let c = '';
  const apply = () => { let n = 0; cards.forEach(k => { const ok = (!c || k.dataset.c.split(' ').includes(c)) && (!col || !col.value || k.dataset.color.split(' ').includes(col.value)); k.hidden = !ok; n += ok; }); none.hidden = n > 0; };
  chips.forEach(b => b.addEventListener('click', () => { c = b.dataset.c; chips.forEach(x => x.setAttribute('aria-pressed', x === b)); apply(); }));
  if (col) col.addEventListener('change', apply);
}
