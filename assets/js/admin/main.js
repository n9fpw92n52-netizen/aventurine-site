import * as M from '../model.js';
import { esc, hoursRows } from '../render.js';
import * as gh from './gh.js';
import * as db from './db.js';
import { prepare } from './media.js';
import { dynamicViews, dynamicActions, resetCache } from './live.js';

export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export { esc };
export const S = { D: null, dirty: false, uploads: new Map(), previews: new Map(), route: ['overview'], q: '', busy: false };
const app = $('#app'), dlg = $('#dlg');

/* ---------- small helpers ---------- */
export function toast(m, bad) { const t = $('#toast'); t.textContent = m; t.className = 'on' + (bad ? ' bad' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => { t.className = ''; }, bad ? 9000 : 4000); }
export function mark() { S.dirty = true; bar(); }
export const go = r => { location.hash = '#/' + r; };
const at = (path, o = S.D) => path.split('.').reduce((a, k) => a == null ? a : a[k], o);
function put(path, v) { const k = path.split('.'), l = k.pop(); at(k.join('.'))[l] = v; mark(); }
const src = p => S.previews.get(p) || p;
export const thumb = (id, cls = '') => { const m = S.D.media[id]; if (!m) return `<span class="ph ${cls}"></span>`; if (m.type === 'video') return `<video class="${cls}" src="${esc(src(m.src))}#t=0.1" muted preload="metadata"></video>`; return `<img class="${cls}" src="${esc(src(m.set && m.set[0] ? m.set[0][1] : m.src))}" alt="" loading="lazy">`; };
export function ask(title, text, yes, danger = true) {
  return new Promise(ok => { dlg.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="row end"><button class="b" value="">Cancel</button><button class="b ${danger ? 'danger' : 'main'}" value="1">${esc(yes)}</button></div></form>`; dlg.returnValue = ''; dlg.onclose = () => ok(dlg.returnValue === '1'); dlg.showModal(); });
}

/* ---------- fields: every input knows the exact piece of content it edits ---------- */
export const F = {
  text: (p, l, o = {}) => `<label class="f ${o.cls || ''}"><span>${esc(l)}</span><input data-p="${p}" value="${esc(at(p))}" ${o.dir ? `dir="${o.dir}"` : ''} ${o.ph ? `placeholder="${esc(o.ph)}"` : ''} type="${o.type || 'text'}" ${o.max ? `maxlength="${o.max}"` : ''}>${o.help ? `<small>${esc(o.help)}</small>` : ''}</label>`,
  num: (p, l, o = {}) => `<label class="f"><span>${esc(l)}</span><input data-p="${p}" data-k="num" type="number" step="any" value="${esc(at(p))}">${o.help ? `<small>${esc(o.help)}</small>` : ''}</label>`,
  bi: (p, l, o = {}) => `<div class="bi">${['ar', 'en'].map(g => `<label class="f"><span>${esc(l)} <em>${g === 'ar' ? 'Arabic' : 'English'}</em></span>${o.area ? `<textarea data-p="${p}.${g}" dir="${g === 'ar' ? 'rtl' : 'ltr'}" rows="${o.area}">${esc(at(p + '.' + g))}</textarea>` : `<input data-p="${p}.${g}" dir="${g === 'ar' ? 'rtl' : 'ltr'}" value="${esc(at(p + '.' + g))}">`}</label>`).join('')}${o.help ? `<small>${esc(o.help)}</small>` : ''}</div>`,
  lines: (p, l) => `<label class="f"><span>${esc(l)}</span><textarea data-p="${p}" data-k="lines" rows="4" dir="auto">${esc((at(p) || []).join('\n'))}</textarea><small>One per line</small></label>`,
  check: (p, l, help) => `<label class="ck"><input type="checkbox" data-p="${p}" data-k="bool" ${at(p) ? 'checked' : ''}><span>${esc(l)}${help ? `<small>${esc(help)}</small>` : ''}</span></label>`,
  sel: (p, l, opts) => `<label class="f"><span>${esc(l)}</span><select data-p="${p}">${opts.map(([v, t]) => `<option value="${esc(v)}" ${String(at(p) ?? '') === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`,
  many: (p, l, opts) => `<fieldset class="f"><legend>${esc(l)}</legend><div class="chips">${opts.map(([v, t, hex]) => `<label class="chip"><input type="checkbox" data-p="${p}" data-k="set" value="${esc(v)}" ${(at(p) || []).includes(v) ? 'checked' : ''}><span>${hex ? `<i style="background:${esc(hex)}"></i>` : ''}${esc(t)}</span></label>`).join('')}</div></fieldset>`,
  media: (p, l, o = {}) => `<div class="f"><span>${esc(l)}</span><div class="mpick">${at(p) ? thumb(at(p)) : ''}<button class="b" type="button" data-a="pick" data-to="${p}" data-kind="${o.kind || 'image'}">${at(p) ? 'Change' : 'Choose'}</button>${at(p) ? `<button class="b quiet" type="button" data-a="unset" data-to="${p}">Remove</button>` : ''}</div>${o.help ? `<small>${esc(o.help)}</small>` : ''}</div>`
};
const opts = m => Object.entries(m).map(([k, v]) => [k, v.en, v.hex]);
const move = (p, i, n) => `<button class="b icon" data-a="move" data-list="${p}" data-i="${i}" data-by="-1" aria-label="Move up" ${i ? '' : 'disabled'}>↑</button><button class="b icon" data-a="move" data-list="${p}" data-i="${i}" data-by="1" aria-label="Move down" ${i < n - 1 ? '' : 'disabled'}>↓</button>`;
const uid = (l, b) => { let i = l.length + 1; while (l.some(x => x.id === `${b}-${i}`)) i++; return `${b}-${i}`; };

/* ---------- views ---------- */
const V = {};
V.overview = () => {
  const D = S.D, L = M.live(D), rev = D.dresses.filter(x => x.review), tiles = [[L.length, 'Dresses on the website', 'dresses'], [D.dresses.length - L.length, 'Hidden dresses', 'dresses'], [M.publicCollections(D).length, 'Collections showing', 'collections']];
  const todo = [
    rev.length && [`${rev.length} dress ${rev.length === 1 ? 'page was' : 'pages were'} written by Claude from the photos. Check the names, descriptions and fabrics, then tick “I have checked this dress”.`, 'dresses'],
    D.faq.some(q => q.review) && ['Some answers about sizes, alterations and delivery are hidden until you confirm they are true.', 'content/faq'],
    !D.dresses.some(x => x.sizes.length) && ['No dress has sizes yet, so customers cannot filter by size.', 'dresses'],
    !db.configured() && ['Appointments, inquiries and statistics need the free private database. Until then, requests arrive on WhatsApp only.', 'settings/database'],
    D.site.address.en === 'Damascus, Syria' && ['The street address is still only “Damascus, Syria”.', 'settings']
  ].filter(Boolean);
  return `<h1>Overview</h1><div class="tiles">${tiles.map(([n, l, r]) => `<a class="tile" href="#/${r}"><b>${n}</b>${esc(l)}</a>`).join('')}<span id="live-tiles" class="contents"></span></div>
${todo.length ? `<h2>Needs your attention</h2><ul class="todo">${todo.map(([t, r]) => `<li><a href="#/${r}">${esc(t)}</a></li>`).join('')}</ul>` : ''}<div id="live-overview"></div><h2>Recent website changes</h2><div id="hist"><p class="mut">Loading…</p></div>`;
};
V.dresses = (_, id) => {
  const D = S.D; if (id) return dress(+id); const q = S.q.toLowerCase(), L = D.dresses.filter(x => !q || [x.ref, x.name.ar, x.name.en, ...x.colors, ...x.collections].join(' ').toLowerCase().includes(q)).sort((a, b) => b.id - a.id);
  return `<div class="top"><h1>Dresses</h1><button class="b main" data-a="new-dress">Add a dress</button></div><input class="search" type="search" placeholder="Search by name, reference, colour" value="${esc(S.q)}" data-search>
<div class="cards">${L.map(x => `<a class="dc" href="#/dresses/${x.id}">${thumb(x.images[0])}<span><b>${esc(x.name.en || x.name.ar || 'Untitled')}</b><i>${esc(x.ref)}</i><span class="tags">${x.published ? '' : '<em class="off">Hidden</em>'}${D.featured.includes(x.id) ? '<em>Featured</em>' : ''}${x.review ? '<em class="warn">To check</em>' : ''}${x.availability !== 'ask' ? `<em>${esc(M.AVAILABILITY[x.availability].en)}</em>` : ''}</span></span></a>`).join('') || '<p class="mut">Nothing found.</p>'}</div>`;
};
function dress(id) {
  const D = S.D, i = D.dresses.findIndex(x => x.id === id); if (i < 0) return '<h1>This dress was deleted</h1><a class="b" href="#/dresses">Back to dresses</a>'; const x = D.dresses[i], p = 'dresses.' + i;
  return `<a class="back" href="#/dresses">All dresses</a><div class="top"><h1>${esc(x.name.en || x.name.ar || 'New dress')}</h1><button class="b danger" data-a="del-dress" data-id="${id}">Delete</button></div>
${x.review ? `<div class="note warn">Claude wrote this page from the photo. Check it, then confirm. <button class="b" data-a="checked" data-i="${i}">I have checked this dress</button></div>` : ''}
<section class="box"><h2>Photos</h2><div class="shots">${x.images.map((m, n) => `<figure>${thumb(m)}<figcaption>${n ? '' : 'Main photo'}<span class="row">${move(p + '.images', n, x.images.length)}<button class="b icon" data-a="drop" data-list="${p}.images" data-i="${n}" aria-label="Remove photo">×</button></span></figcaption></figure>`).join('')}<button class="add" data-a="pick" data-to="${p}.images" data-kind="image" data-many="1">Add photos</button></div></section>
<section class="box"><h2>Name and description</h2>${F.bi(p + '.name', 'Name')}${F.bi(p + '.text', 'Description', { area: 4 })}${F.text(p + '.ref', 'Reference number', { dir: 'ltr', help: 'Also used in the web address of the page. Changing it breaks links people already shared.' })}</section>
<section class="box"><h2>Where it appears</h2>${F.check(p + '.published', 'Show this dress on the website')}<label class="ck"><input type="checkbox" data-a="feature" data-id="${id}" ${D.featured.includes(id) ? 'checked' : ''}><span>Featured<small>Shown on the homepage and in Signature</small></span></label>${F.check(p + '.isNew', 'New arrival')}${F.many(p + '.collections', 'Collections', D.collections.filter(c => !c.rule).map(c => [c.id, c.name.en]))}${F.sel(p + '.availability', 'Availability', opts(M.AVAILABILITY))}</section>
<section class="box"><h2>Details customers filter by</h2>${F.many(p + '.colors', 'Colours', opts(D.colors))}${F.many(p + '.sizes', 'Sizes in the boutique', M.SIZES.map(s => [s, s]))}${F.sel(p + '.silhouette', 'Silhouette', [['', 'Not set'], ...opts(M.SILHOUETTES)])}${F.many(p + '.styles', 'Style', opts(M.STYLES))}${F.many(p + '.occasions', 'Occasions', opts(M.OCCASIONS))}</section>
<section class="box"><h2>Fabric and customisation</h2>${F.bi(p + '.fabric', 'Fabric and care', { area: 2 })}${F.check(p + '.fabricConfirmed', 'This fabric information is correct', 'It stays hidden from customers until you tick this')}${F.bi(p + '.custom', 'Customisation', { area: 2, help: 'Leave empty if you do not offer changes for this dress.' })}</section>
<section class="box"><h2>Video</h2>${F.media(p + '.video', 'Video', { kind: 'video' })}${F.media(p + '.spin', '360° view', { kind: 'video', help: 'A video of the dress turning one slow full circle. Customers turn it with a finger.' })}</section>`;
}
V.collections = () => {
  const D = S.D;
  return `<div class="top"><h1>Collections</h1><button class="b main" data-a="new-col">Add a collection</button></div><p class="mut">A collection appears on the website once it has at least one visible dress. The order here is the order customers see.</p>${D.collections.map((c, i) => {
    const p = 'collections.' + i, n = M.inCollection(D, c).length;
    return `<div class="ord"><details class="box" ${S.open === c.id ? 'open' : ''}><summary><b>${esc(c.name.en || c.name.ar)}</b><i>${n} ${n === 1 ? 'dress' : 'dresses'}${c.visible && n ? '' : ', not showing'}</i></summary>${F.bi(p + '.name', 'Name')}${F.bi(p + '.text', 'Short description')}${F.media(p + '.cover', 'Cover photo', { help: 'Without one, the first dress is used.' })}${F.check(p + '.visible', 'Allow this collection on the website')}${c.rule ? `<p class="mut">Filled automatically with every dress marked “${c.rule === 'new' ? 'New arrival' : 'Featured'}”.</p>` : `${`<fieldset class="f"><legend>Dresses in this collection</legend><div class="pickd">${D.dresses.map(x => `<label><input type="checkbox" data-a="assign" data-c="${esc(c.id)}" data-id="${x.id}" ${x.collections.includes(c.id) ? 'checked' : ''}>${thumb(x.images[0])}<span>${esc(x.name.en || x.ref)}</span></label>`).join('')}</div></fieldset>`}<button class="b danger" data-a="del-col" data-i="${i}">Delete collection</button>`}</details><span class="row">${move('collections', i, D.collections.length)}</span></div>`;
  }).join('')}`;
};
const TABS = [['home', 'Homepage'], ['story', 'Our story'], ['lookbook', 'Lookbook'], ['journal', 'Journal'], ['faq', 'Questions'], ['testimonials', 'Testimonials']];
V.content = (_, tab = 'home') => {
  const D = S.D, sub = {
    home: () => `<section class="box"><h2>Top of the page</h2>${F.bi('home.headline', 'Headline')}<div class="bi">${F.lines('home.words.ar', 'Changing words, Arabic')}${F.lines('home.words.en', 'Changing words, English')}</div>${F.bi('home.intro', 'Introduction', { area: 3 })}${F.media('home.heroImage', 'Main picture', { help: 'Shown in place of the 3D stone when the stone is switched off.' })}${F.sel('home.heroDress', 'Links to dress', [['', 'None'], ...D.dresses.map(x => [x.id, `${x.ref} ${x.name.en}`])])}${F.check('home.gem', 'Show the 3D aventurine stone')}</section>
<section class="box"><h2>Announcement banner</h2>${F.check('home.banner.on', 'Show a banner above the menu')}${F.bi('home.banner.text', 'Text')}${F.text('home.banner.link', 'Link (optional)', { dir: 'ltr', ph: 'https://' })}</section>
<section class="box"><h2>Featured collections</h2>${F.many('home.featured', 'Large panels on the homepage', D.collections.map(c => [c.id, c.name.en]))}<p class="mut">Two or three look best. Empty collections are skipped.</p></section>
<section class="box"><h2>Sections</h2>${Object.entries({ signature: 'Featured dresses', collections: 'Collections by occasion', arrivals: 'All dresses with quick filters', lookbook: 'Lookbook', order: 'How to order', story: 'Our story', faq: 'Common questions', appointment: 'Appointment booking', testimonials: 'Customer testimonials', visit: 'Visit us' }).map(([k, l]) => F.check('home.sections.' + k, l)).join('')}</section>`,
    story: () => `<section class="box">${F.bi('story.title', 'Title')}${F.bi('story.lead', 'Opening line', { area: 3 })}${F.bi('story.body', 'Text', { area: 8, help: 'Leave an empty line between paragraphs.' })}${F.media('story.image', 'Large photo')}${F.media('story.image2', 'Small photo')}</section>`,
    lookbook: () => `<button class="b main" data-a="new-ch">Add a chapter</button>${D.lookbook.map((c, i) => { const p = 'lookbook.' + i; return `<section class="box"><div class="top"><h2>${esc(c.title.en || 'New chapter')}</h2><span class="row">${move('lookbook', i, D.lookbook.length)}<button class="b danger" data-a="drop" data-list="lookbook" data-i="${i}" data-sure="Delete this chapter?">Delete</button></span></div>${F.check(p + '.published', 'Show on the website')}${F.bi(p + '.title', 'Title')}${F.bi(p + '.text', 'Short text', { area: 2 })}<div class="shots">${c.looks.map((l, n) => `<figure>${thumb(l.media)}<figcaption>${F.sel(`${p}.looks.${n}.dress`, 'Dress', [['', 'None'], ...D.dresses.map(x => [x.id, x.name.en || x.ref])])}<span class="row">${move(p + '.looks', n, c.looks.length)}<button class="b icon" data-a="drop" data-list="${p}.looks" data-i="${n}" aria-label="Remove">×</button></span></figcaption></figure>`).join('')}<button class="add" data-a="pick" data-to="${p}.looks" data-kind="image" data-many="look">Add photos</button></div>${F.media(p + '.video', 'Video (optional)', { kind: 'video' })}</section>`; }).join('')}`,
    journal: () => `<button class="b main" data-a="new-post">Write an article</button>${D.journal.length ? '' : '<p class="mut">No articles yet. The Journal appears in the menu once you publish the first one.</p>'}${D.journal.map((a, i) => { const p = 'journal.' + i; return `<details class="box" ${S.open === a.id ? 'open' : ''}><summary><b>${esc(a.title.en || a.title.ar || 'New article')}</b><i>${a.published ? 'Showing' : 'Hidden'}</i></summary>${F.check(p + '.published', 'Show on the website')}${F.bi(p + '.title', 'Title')}${F.bi(p + '.summary', 'Summary', { area: 2 })}${F.bi(p + '.body', 'Article', { area: 10, help: 'Empty line between paragraphs. Start a line with ## for a subheading.' })}${F.media(p + '.image', 'Photo')}<div class="bi">${F.text(p + '.date', 'Date', { type: 'date' })}${F.text(p + '.id', 'Web address', { dir: 'ltr' })}</div><button class="b danger" data-a="drop" data-list="journal" data-i="${i}" data-sure="Delete this article?">Delete</button></details>`; }).join('')}`,
    faq: () => `<button class="b main" data-a="new-q">Add a question</button>${D.faq.map((q, i) => { const p = 'faq.' + i; return `<div class="ord"><details class="box" ${S.open === q.id ? 'open' : ''}><summary><b>${esc(q.q.en || q.q.ar || 'New question')}</b><i>${q.published ? 'Showing' : 'Hidden'}</i></summary>${q.review ? '<p class="note warn">Claude drafted this answer and it promises something about your services. Correct it if needed, then show it.</p>' : ''}${F.check(p + '.published', 'Show on the website')}${F.sel(p + '.topic', 'Topic', opts(M.FAQ_TOPICS))}${F.bi(p + '.q', 'Question')}${F.bi(p + '.a', 'Answer', { area: 3 })}<button class="b danger" data-a="drop" data-list="faq" data-i="${i}" data-sure="Delete this question?">Delete</button></details><span class="row">${move('faq', i, D.faq.length)}</span></div>`; }).join('')}`,
    testimonials: () => `<p class="mut">Only add words a real customer gave you permission to publish. The section stays hidden until one is showing.</p><button class="b main" data-a="new-t">Add a testimonial</button><div id="live-reviews"></div>${D.testimonials.map((x, i) => { const p = 'testimonials.' + i; return `<section class="box">${F.check(p + '.published', 'Show on the website')}${F.text(p + '.name', 'Customer name', { dir: 'auto' })}${F.bi(p + '.text', 'Their words', { area: 3, help: 'If one language is empty, the other is shown.' })}${F.media(p + '.image', 'Photo (only with permission)')}<button class="b danger" data-a="drop" data-list="testimonials" data-i="${i}" data-sure="Delete this testimonial?">Delete</button></section>`; }).join('')}`
  };
  return `<h1>Website content</h1><nav class="tabs">${TABS.map(([k, l]) => `<a href="#/content/${k}" ${k === tab ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>${(sub[tab] || sub.home)()}`;
};
V.media = () => {
  const D = S.D, use = M.mediaUse(D), all = Object.entries(D.media), folders = [...new Set(all.map(([, m]) => m.folder).filter(Boolean))].sort(), f = S.folder || '';
  return `<div class="top"><h1>Media library</h1><label class="b main">Upload<input type="file" accept="image/*,video/mp4,video/webm" multiple hidden data-upload></label></div><p class="mut">Photos are resized and compressed for phones automatically. Videos can be up to 20 MB.</p>${folders.length ? `<div class="chips">${['', ...folders].map(x => `<button class="b ${x === f ? 'main' : ''}" data-a="folder" data-f="${esc(x)}">${esc(x || 'All')}</button>`).join('')}</div>` : ''}<div class="lib">${all.filter(([, m]) => !f || m.folder === f).reverse().map(([id, m]) => `<figure>${thumb(id)}<figcaption><b>${esc(m.name || id)}</b><i>${m.type === 'video' ? 'Video' : `${m.w} × ${m.h}${m.cut ? ', cut-out' : ''}`}</i><i>${use[id] ? 'Used in ' + esc([...new Set(use[id])].join(', ')) : 'Not used'}</i><label class="f"><input data-p="media.${esc(id)}.folder" value="${esc(m.folder || '')}" placeholder="Folder" aria-label="Folder"></label><span class="row"><a class="b" href="${esc(src(m.src))}" target="_blank" rel="noopener">Open</a><label class="b">Replace<input type="file" hidden accept="${m.type === 'video' ? 'video/mp4,video/webm' : 'image/*'}" data-replace="${esc(id)}"></label>${use[id] ? '' : `<button class="b danger" data-a="del-media" data-id="${esc(id)}">Remove</button>`}</span></figcaption></figure>`).join('')}</div>`;
};
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
V.settings = (_, tab = 'business') => {
  const D = S.D, H = D.site.hours, T = [['business', 'Business'], ['search', 'Search and sharing'], ['colours', 'Colours'], ['database', 'Private database'], ['backup', 'Backup and history'], ['account', 'Sign-in']];
  const sub = {
    business: () => `<section class="box"><h2>Contact</h2><div class="bi">${F.text('site.whatsapp', 'WhatsApp number', { dir: 'ltr', help: 'Digits only, with the country code' })}${F.text('site.phoneText', 'Number as customers see it', { dir: 'ltr' })}</div>${F.bi('site.address', 'Address')}${F.text('site.mapUrl', 'Google Maps link', { dir: 'ltr' })}<div class="bi">${F.num('site.lat', 'Map latitude')}${F.num('site.lng', 'Map longitude')}</div></section><section class="box"><h2>Social media</h2>${F.text('site.instagram', 'Instagram', { dir: 'ltr' })}${F.text('site.facebook', 'Facebook', { dir: 'ltr' })}${F.text('site.tiktok', 'TikTok', { dir: 'ltr', help: 'Paste the full link. It appears on the links page that the printed code opens.' })}${F.text('site.snapchat', 'Snapchat', { dir: 'ltr' })}${F.text('site.telegram', 'Telegram', { dir: 'ltr' })}</section>
<section class="box"><h2>Opening hours</h2><div class="hours">${[6, 0, 1, 2, 3, 4, 5].map(d => `<div><b>${DAYS[d]}</b><label class="ck"><input type="checkbox" data-a="day" data-d="${d}" ${H[d] ? 'checked' : ''}><span>Open</span></label>${H[d] ? `<input type="time" data-p="site.hours.${d}.0" value="${H[d][0]}" aria-label="${DAYS[d]} opens"><input type="time" data-p="site.hours.${d}.1" value="${H[d][1]}" aria-label="${DAYS[d]} closes">` : ''}</div>`).join('')}</div><p class="mut">Customers see: ${esc(hoursRows(H, 'en').map(r => r.join(' ')).join('; '))}</p></section><section class="box"><h2>Languages</h2><p class="mut">Arabic is always the main language.</p>${F.check('site.english', 'Offer the website in English too')}</section>`,
    search: () => `<section class="box"><h2>Google and link previews</h2>${F.bi('site.seo.title', 'Homepage title')}${F.bi('site.seo.description', 'Description', { area: 3, help: 'About 150 characters. Google often shows this under the title.' })}${F.media('site.seo.image', 'Picture when a link is shared')}${F.text('site.baseUrl', 'Website address', { dir: 'ltr', help: 'Change this only if you connect your own domain.' })}</section>`,
    colours: () => `<section class="box"><h2>Dress colours</h2><p class="mut">Used for filters and for the soft background behind each photo.</p>${Object.keys(D.colors).map(k => `<div class="colr"><input type="color" data-p="colors.${esc(k)}.hex" value="${esc(D.colors[k].hex)}" aria-label="Colour"><input data-p="colors.${esc(k)}.ar" dir="rtl" value="${esc(D.colors[k].ar)}" aria-label="Arabic name"><input data-p="colors.${esc(k)}.en" value="${esc(D.colors[k].en)}" aria-label="English name">${D.dresses.some(x => x.colors.includes(k)) ? '<i class="mut">In use</i>' : `<button class="b icon" data-a="del-color" data-k="${esc(k)}" aria-label="Remove">×</button>`}</div>`).join('')}<button class="b" data-a="new-color">Add a colour</button></section>`,
    database: () => `<section class="box"><h2>Private database</h2><p>Customer names and phone numbers must never be stored in the website’s public files. They go into a private database that only you can open. The free Supabase plan is enough.</p><ol class="steps"><li>Create a free account and a new project at <a href="https://supabase.com/dashboard" target="_blank" rel="noopener">supabase.com</a>.</li><li>Open <b>SQL Editor</b>, paste the setup file and press Run. <button class="b" data-a="copy-sql">Copy the setup file</button></li><li>Under <b>Authentication</b>, add a user with your email and a strong password. Turn off “Allow new users to sign up”.</li><li>Run the last line of the setup file with your email, so the database knows you are staff.</li><li>Copy the project URL and the <b>publishable</b> key into the boxes below, test, then press Publish.</li></ol>${F.text('site.backend.url', 'Project URL', { dir: 'ltr', ph: 'https://yourproject.supabase.co' })}${F.text('site.backend.key', 'Publishable key', { dir: 'ltr', ph: 'sb_publishable_…', help: 'This key is made to be public. Never paste a secret or service_role key.' })}<div class="row"><button class="b main" data-a="db-test">Test the connection</button></div></section>`,
    backup: () => `<section class="box"><h2>Backup</h2><p>A backup holds every dress, text and setting. Photos stay safe in the website’s storage.</p><div class="row"><button class="b main" data-a="export">Download a backup</button><label class="b">Restore from a file<input type="file" accept="application/json,.json" hidden data-import></label></div></section><section class="box"><h2>Earlier versions</h2><p class="mut">Every time you publish, the previous version is kept. Restoring loads it here first; nothing changes on the website until you press Publish.</p><div id="hist" data-restore="1"><p class="mut">Loading…</p></div></section>`,
    account: () => `<section class="box"><h2>Website key</h2><p>This browser holds a GitHub key that can change the website. Sign out on any device you share.</p><button class="b danger" data-a="signout">Sign out of the dashboard</button></section>${db.signedIn() ? `<section class="box"><h2>Private database</h2><p>Signed in as ${esc(db.email())}.</p><button class="b" data-a="db-out">Sign out of the database</button></section>` : ''}`
  };
  return `<h1>Settings</h1><nav class="tabs">${T.map(([k, l]) => `<a href="#/settings/${k}" ${k === tab ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>${(sub[tab] || sub.business)()}`;
};
Object.assign(V, dynamicViews);

/* ---------- frame ---------- */
const NAV = [['overview', 'Overview'], ['dresses', 'Dresses'], ['collections', 'Collections'], ['appointments', 'Appointments'], ['inquiries', 'Inquiries'], ['content', 'Website content'], ['media', 'Media library'], ['analytics', 'Analytics'], ['settings', 'Settings']];
function bar(msg) { const b = $('#bar'); if (!b) return; b.classList.toggle('on', S.dirty || S.busy); $('#state').textContent = msg || 'You have changes that are not on the website yet.'; $$('button', b).forEach(x => { x.disabled = S.busy; }); }
export function draw(keep) {
  if (!S.D) return; const y = scrollY, r = NAV.some(n => n[0] === S.route[0]) ? S.route : ['overview'];
  if (!$('#view')) app.innerHTML = `<aside><a class="brand" href="#/overview">Aventurine<small>Dashboard</small></a><nav id="nav"></nav><a class="site" href="./" target="_blank" rel="noopener">Open the website</a></aside><main id="view" tabindex="-1"></main><div id="bar"><span id="state"></span><button class="b" data-a="discard">Discard</button><button class="b main" data-a="publish">Publish</button></div>`;
  $('#nav').innerHTML = NAV.map(([k, l]) => `<a href="#/${k}" ${k === r[0] ? 'aria-current="page"' : ''}>${l}</a>`).join('');
  $('#view').innerHTML = V[r[0]](...r); $('#view').className = 'v-' + r[0]; bar(); if (keep) scrollTo(0, y); else scrollTo(0, 0);
  if ($('#hist')) showHistory(); if (V.after) V.after(r);
}
async function showHistory() {
  const h = $('#hist'); try { const l = await gh.history(); if (!h.isConnected) return; h.innerHTML = `<ul class="hist">${l.slice(0, h.dataset.restore ? 20 : 5).map((c, i) => `<li><span>${esc(c.text)}<i>${esc(new Date(c.when).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }))}</i></span>${h.dataset.restore ? i ? `<button class="b" data-a="restore" data-sha="${esc(c.sha)}">Load this version</button>` : '<i>Current</i>' : ''}</li>`).join('')}</ul>`; } catch (e) { h.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
}
function login(msg) {
  app.innerHTML = `<div class="login"><img src="assets/img/icon.svg" alt="" width="64" height="64"><h1>Aventurine dashboard</h1><p>Sign in with your GitHub key. It stays in this browser and is checked by GitHub each time.</p>${msg ? `<p class="err" role="alert">${esc(msg)}</p>` : ''}<form id="login"><label class="f"><span>GitHub key</span><input id="tok" type="password" autocomplete="current-password" required></label><label class="ck"><input id="keep" type="checkbox" checked><span>Stay signed in on this device</span></label><button class="b main">Sign in</button></form><details><summary>How do I get a key?</summary><ol class="steps"><li>Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub, new fine-grained token</a>.</li><li>Under Repository access choose <b>Only select repositories</b>, then <b>aventurine-site</b>.</li><li>Under Permissions, Repository, set <b>Contents</b> to <b>Read and write</b>. Leave everything else alone.</li><li>Create the token and paste it above.</li></ol></details></div>`;
  $('#login').onsubmit = e => { e.preventDefault(); gh.setToken($('#tok').value.trim(), $('#keep').checked); start(); };
}
async function start() {
  if (!gh.signedIn()) return login(); app.innerHTML = '<p class="loading">Opening your website…</p>';
  try { S.D = await gh.load(); S.dirty = false; S.uploads.clear(); db.setup(S.D.site.backend); resetCache(); draw(); } catch (e) { if (e.status === 401) gh.signOut(); login(e.message); }
}
const route = () => { S.route = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean); if (!S.route.length) S.route = ['overview']; draw(); };
addEventListener('hashchange', route); addEventListener('beforeunload', e => { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });

/* ---------- media: choose and upload ---------- */
async function addFiles(files, into) {
  const ids = [];
  for (const f of files) { toast(`Preparing ${f.name}…`); try { const r = await prepare(f); for (const [p, b] of r.files) { S.uploads.set(p, b); S.previews.set(p, URL.createObjectURL(new Blob([b], { type: { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', mp4: 'video/mp4', webm: 'video/webm' }[p.split('.').pop()] }))); } const id = into || r.id; if (into) r.media = { ...r.media, name: S.D.media[into].name, folder: S.D.media[into].folder }; S.D.media[id] = r.media; ids.push(id); mark(); } catch (e) { toast(e.message, true); return ids; } }
  if (ids.length) toast(ids.length === 1 ? 'Added. Press Publish when you are ready.' : `${ids.length} files added.`); return ids;
}
function picker(kind, many) {
  return new Promise(ok => {
    const chosen = []; const list = () => Object.entries(S.D.media).filter(([, m]) => (m.type === 'video') === (kind === 'video')).reverse();
    const paintD = () => { dlg.innerHTML = `<div class="top"><h2>${kind === 'video' ? 'Choose a video' : many ? 'Choose photos' : 'Choose a photo'}</h2><label class="b main">Upload<input type="file" hidden ${many ? 'multiple' : ''} accept="${kind === 'video' ? 'video/mp4,video/webm' : 'image/*'}"></label></div><div class="lib small">${list().map(([id, m]) => `<button type="button" data-id="${esc(id)}" aria-pressed="${chosen.includes(id)}">${thumb(id)}<span>${esc(m.name || id)}</span></button>`).join('') || '<p class="mut">Nothing here yet. Upload the first one.</p>'}</div><div class="row end"><button class="b" type="button" data-no>Cancel</button>${many ? '<button class="b main" type="button" data-yes>Add selected</button>' : ''}</div>`; };
    paintD(); let res = []; dlg.onclose = () => { dlg.onclick = dlg.onchange = null; ok(res); };
    dlg.onchange = async e => { if (e.target.type !== 'file') return; const ids = await addFiles([...e.target.files]); if (!ids.length) return; if (many) { chosen.push(...ids); paintD(); } else { res = ids; dlg.close(); } };
    dlg.onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('no' in b.dataset) dlg.close(); else if ('yes' in b.dataset) { res = chosen; dlg.close(); } else if (b.dataset.id) { if (!many) { res = [b.dataset.id]; dlg.close(); } else { const i = chosen.indexOf(b.dataset.id); i < 0 ? chosen.push(b.dataset.id) : chosen.splice(i, 1); b.setAttribute('aria-pressed', i < 0); } } };
    dlg.showModal();
  });
}

/* ---------- actions ---------- */
const A = {
  async publish() {
    S.busy = true; bar('Checking…'); try { const n = await gh.publish(S.D, S.uploads, 'Update website from the dashboard', m => bar(m)); S.dirty = false; S.uploads.clear(); db.setup(S.D.site.backend); S.busy = false; bar(); toast(n ? 'Published. The website updates in about a minute.' : 'Nothing had changed.'); draw(true); }
    catch (e) { S.busy = false; bar(); if (e.conflict) { if (await ask('The website changed somewhere else', e.message, 'Reload now')) { S.dirty = false; location.reload(); } } else toast(e.message, true); }
  },
  async discard() { if (await ask('Discard your changes?', 'Everything since the last time you published will be lost.', 'Discard')) start(); },
  async signout() { if (S.dirty && !await ask('Sign out?', 'Your unpublished changes will be lost.', 'Sign out')) return; S.dirty = false; if (db.signedIn()) await db.signOut(); gh.signOut(); S.D = null; login(); },
  async pick(b) {
    const { to, kind, many } = b.dataset, r = await picker(kind, many); if (!r.length) return;
    if (many === 'look') at(to).push(...r.map(m => ({ media: m, dress: '' }))); else if (many) at(to).push(...r.filter(x => !at(to).includes(x))); else put(to, r[0]); mark(); draw(true);
  },
  unset(b) { put(b.dataset.to, ''); draw(true); },
  move(b) { const l = at(b.dataset.list), i = +b.dataset.i, j = i + +b.dataset.by; if (l[j] === undefined) return; [l[i], l[j]] = [l[j], l[i]]; mark(); draw(true); },
  async drop(b) { if (b.dataset.sure && !await ask(b.dataset.sure, 'It disappears from the website the next time you publish.', 'Delete')) return; at(b.dataset.list).splice(+b.dataset.i, 1); mark(); draw(true); },
  'new-dress'() { const id = Math.max(0, ...S.D.dresses.map(x => x.id)) + 1, x = M.newDress(id); let n = id; while (S.D.dresses.some(y => y.ref === x.ref)) x.ref = M.refOf(++n); S.D.dresses.push(x); mark(); go('dresses/' + id); },
  async 'del-dress'(b) {
    const D = S.D, id = +b.dataset.id, x = D.dresses.find(y => y.id === id); if (!await ask(`Delete ${x.name.en || x.ref}?`, 'Its page, and every place it appears, is removed when you publish. To hide it for a while, untick “Show this dress on the website” instead.', 'Delete')) return;
    D.dresses = D.dresses.filter(y => y.id !== id); D.featured = D.featured.filter(y => y !== id); D.lookbook.forEach(c => { c.looks = c.looks.filter(l => +l.dress !== id); }); if (+D.home.heroDress === id) D.home.heroDress = ''; mark(); go('dresses');
  },
  checked(b) { S.D.dresses[+b.dataset.i].review = false; mark(); draw(true); },
  feature(b) { const f = S.D.featured, id = +b.dataset.id, i = f.indexOf(id); i < 0 ? f.push(id) : f.splice(i, 1); mark(); },
  assign(b) { const x = S.D.dresses.find(y => y.id === +b.dataset.id), i = x.collections.indexOf(b.dataset.c); i < 0 ? x.collections.push(b.dataset.c) : x.collections.splice(i, 1); mark(); },
  'new-col'() { const id = uid(S.D.collections, 'collection'); S.D.collections.push({ id, name: { ar: '', en: '' }, text: { ar: '', en: '' }, cover: '', visible: true }); S.open = id; mark(); draw(true); $$('details.box').at(-1).scrollIntoView(); },
  async 'del-col'(b) { const c = S.D.collections[+b.dataset.i]; if (!await ask(`Delete ${c.name.en || 'this collection'}?`, 'The dresses in it are kept.', 'Delete')) return; S.D.collections.splice(+b.dataset.i, 1); S.D.dresses.forEach(x => { x.collections = x.collections.filter(k => k !== c.id); }); S.D.home.featured = S.D.home.featured.filter(k => k !== c.id); mark(); draw(true); },
  'new-ch'() { S.D.lookbook.unshift({ id: uid(S.D.lookbook, 'chapter'), published: false, video: '', title: { ar: '', en: '' }, text: { ar: '', en: '' }, looks: [] }); mark(); draw(); },
  'new-post'() { const id = uid(S.D.journal, 'article'); S.D.journal.unshift({ id, published: false, date: new Date().toISOString().slice(0, 10), image: '', title: { ar: '', en: '' }, summary: { ar: '', en: '' }, body: { ar: '', en: '' } }); S.open = id; mark(); draw(); },
  'new-q'() { const id = uid(S.D.faq, 'q'); S.D.faq.unshift({ id, topic: 'general', q: { ar: '', en: '' }, a: { ar: '', en: '' }, published: true, review: false }); S.open = id; mark(); draw(); },
  'new-t'() { S.D.testimonials.unshift({ id: uid(S.D.testimonials, 't'), name: '', text: { ar: '', en: '' }, image: '', published: false }); mark(); draw(); },
  'new-color'() { let i = 1; while (S.D.colors['c' + i]) i++; S.D.colors['c' + i] = { hex: '#cccccc', ar: 'لون جديد', en: 'New colour' }; mark(); draw(true); },
  'del-color'(b) { delete S.D.colors[b.dataset.k]; mark(); draw(true); },
  day(b) { S.D.site.hours[b.dataset.d] = b.checked ? ['11:00', '20:00'] : null; mark(); draw(true); },
  folder(b) { S.folder = b.dataset.f; draw(true); },
  async 'del-media'(b) { if (!await ask('Remove this file from the library?', 'It is not used anywhere on the website.', 'Remove')) return; const m = S.D.media[b.dataset.id]; [m.src, ...(m.set || []).map(s => s[1])].forEach(p => S.uploads.delete(p)); delete S.D.media[b.dataset.id]; mark(); draw(true); },
  export() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S.D, null, 1)], { type: 'application/json' })); a.download = `aventurine-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); },
  async restore(b) { b.disabled = true; try { const v = await gh.version(b.dataset.sha); v.site.backend = S.D.site.backend; S.D = v; S.uploads.clear(); mark(); toast('Loaded. Look around, then press Publish to use it.'); go('overview'); } catch (e) { b.disabled = false; toast(e.message, true); } },
  async 'copy-sql'() { try { const r = await fetch('backend/schema.sql'); if (!r.ok) throw 0; await navigator.clipboard.writeText(await r.text()); toast('Copied. Paste it into the SQL Editor.'); } catch { window.open('backend/schema.sql', '_blank', 'noopener'); } },
  async 'db-test'(b) { const { url, key } = S.D.site.backend; if (!M.publicKey(key)) return toast('That is not the publishable key. Never use a secret key here.', true); if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url)) return toast('The project URL should look like https://yourproject.supabase.co', true); b.disabled = true; db.setup({ url, key }); try { await db.test(); toast('Connected. Press Publish so the website uses it too.'); } catch (e) { toast('Not connected yet: ' + e.message, true); } b.disabled = false; },
  async 'db-out'() { await db.signOut(); resetCache(); draw(); },
  ...dynamicActions
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.type === 'checkbox') return; if (b.closest('summary')) e.preventDefault(); const f = A[b.dataset.a]; if (f) Promise.resolve(f(b)).catch(x => toast(x.message, true)); });
document.addEventListener('change', async e => {
  const t = e.target; if (t.type === 'checkbox' && t.dataset.a) return Promise.resolve(A[t.dataset.a](t)).catch(x => toast(x.message, true));
  if ('upload' in t.dataset) { await addFiles([...t.files]); draw(true); } else if (t.dataset.replace) { if ((await addFiles([...t.files].slice(0, 1), t.dataset.replace)).length) draw(true); }
  else if ('import' in t.dataset) { try { const o = JSON.parse(await t.files[0].text()); if (!Array.isArray(o.dresses)) throw 0; const d = M.migrate(o, S.D.media), bad = M.validate(d); if (bad.length) throw new Error(bad[0]); if (await ask('Restore this backup?', `It has ${d.dresses.length} dresses. It replaces what you see here, but the website only changes when you press Publish.`, 'Load backup', false)) { S.D = d; mark(); go('overview'); draw(); } } catch (x) { toast(x.message || 'That file is not an Aventurine backup.', true); } t.value = ''; }
});
document.addEventListener('input', e => {
  const t = e.target; if ('search' in t.dataset) { S.q = t.value; draw(true); const n = $('[data-search]'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); return; } if (!t.dataset.p) return; const p = t.dataset.p;
  switch (t.dataset.k) { case 'bool': put(p, t.checked); break; case 'num': if (t.value !== '' && isFinite(t.value)) put(p, +t.value); break; case 'lines': put(p, t.value.split('\n').map(s => s.trim()).filter(Boolean)); break; case 'set': { const a = at(p).filter(v => v !== t.value); if (t.checked) a.push(t.value); put(p, a); break; } default: put(p, /(heroDress|\.dress)$/.test(p) && t.value ? +t.value : t.value); }
});
location.hash ? route() : (S.route = ['overview']); start();
