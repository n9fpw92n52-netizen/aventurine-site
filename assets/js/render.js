// Turns the content model into every public page. Pure functions, no DOM:
// the same code runs in Node (tools/build.mjs) and in the dashboard when you publish.
import { T } from './i18n.js';
import { live, inCollection, publicCollections, STYLES, SILHOUETTES, OCCASIONS, AVAILABILITY, FAQ_TOPICS } from './model.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => /^https:\/\//i.test(u || '') ? u : '#';
const json = o => JSON.stringify(o).replace(/</g, '\\u003c');
const paras = s => String(s || '').split(/\n\s*\n/).filter(x => x.trim()).map(p => p.startsWith('## ') ? `<h2>${esc(p.slice(3))}</h2>` : `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');
// Social accounts shown on the links page, in this order. Empty ones stay hidden.
export const SOCIALS = [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['tiktok', 'TikTok'], ['snapchat', 'Snapchat'], ['telegram', 'Telegram']];
export const dressPath = x => `dress/${x.ref.toLowerCase()}/`;

const ICON = {
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.500 15.400 12 20 12 20Z"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.200"/><path d="m16 16 4.200 4.200"/></svg>',
  arrow: '<svg class="arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>'
};
const MONO = '<svg class="mono" viewBox="0 0 30 38" aria-hidden="true"><path d="M2 37V15a13 13 0 0 1 26 0v22Z" fill="#a8d8bd" stroke="#fff" stroke-width="1.6"/><text x="15" y="30" text-anchor="middle" font-family="Gilda Display,serif" font-size="13" fill="#14362b">AV</text></svg>';
const WORDMARK = '<span class="wm" dir="ltr"><b>Av<em>en</em>turine</b><i>Couture</i></span>';

const clock = (hhmm, lang) => {
  let [h, m] = hhmm.split(':').map(Number); const pm = h >= 12; h = h % 12 || 12; const mm = String(m).padStart(2, '0');
  return lang === 'ar' ? `${h}${m ? ':' + mm : ''} ${pm ? 'مساءً' : 'صباحاً'}` : `${h}:${mm} ${pm ? 'PM' : 'AM'}`;
};
// Groups equal neighbouring days, starting the week on Saturday.
export function hoursRows(hours, lang) {
  const t = T[lang], key = d => JSON.stringify(hours[d] || null), out = [];
  for (const d of [6, 0, 1, 2, 3, 4, 5]) { const l = out[out.length - 1]; if (l && l.k === key(d)) l.to = d; else out.push({ k: key(d), from: d, to: d, h: hours[d] }); }
  return out.map(r => [r.from === r.to ? t.days[r.from] : `${t.days[r.from]} – ${t.days[r.to]}`, r.h ? `${clock(r.h[0], lang)} – ${clock(r.h[1], lang)}` : t.closed]);
}

class Page {
  constructor(d, lang, path) {
    this.d = d; this.lang = lang; this.path = path; this.t = T[lang];
    this.file = (lang === 'en' ? 'en/' : '') + path;
    this.root = '../'.repeat(this.file.split('/').length - 1) || './';   // back to the site root
    this.base = this.root + (lang === 'en' ? 'en/' : '');                // root of this language
  }
  b(o) { return (o && (o[this.lang] || o.ar || o.en)) || ''; }
  asset(p) { return this.root + p; }
  link(p) { return (this.base + p) || './'; }
  img(id, { alt = '', sizes = '100vw', eager = false, cls = '', attrs = '' } = {}) {
    const m = this.d.media[id]; if (!m || m.type === 'video') return '';
    const set = (m.set || []).map(([w, s]) => `${esc(this.asset(s))} ${w}w`).join(', ');
    const src = m.set && m.set.length ? m.set[m.set.length - 1][1] : m.src;
    return `<img${cls ? ` class="${cls}"` : ''} src="${esc(this.asset(src))}"${set ? ` srcset="${set}" sizes="${sizes}"` : ''} width="${m.w}" height="${m.h}" alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}${attrs}>`;
  }
  vid(id, attrs = 'controls playsinline preload="metadata"') { const m = this.d.media[id]; return m && m.type === 'video' ? `<video src="${esc(this.asset(m.src))}" ${attrs}></video>` : ''; }
  color(k) { return this.d.colors[k]; }
  tone(x) { const c = this.color(x.colors[0]); return c && /^#[0-9a-f]{6}$/i.test(c.hex) ? c.hex : '#a8d8bd'; }
  wa(text) { return `https://wa.me/${this.d.site.whatsapp}?text=${encodeURIComponent(text)}`; }
  heart(x) { return `<button class="heart" type="button" data-wish="${esc(x.ref)}" aria-pressed="false" aria-label="${esc(this.t.save)}: ${esc(this.b(x.name))}">${ICON.heart}</button>`; }
  more(href, label, cls = 'more') { return `<a class="${cls}" href="${href}">${esc(label)}${ICON.arrow}</a>`; }

  card(x, { sizes = '(max-width:700px) 46vw, 23vw', eager = false } = {}) {
    const cols = x.colors.map(c => this.color(c)).filter(Boolean), t = this.t, sep = this.lang === 'ar' ? '، ' : ', ', names = cols.map(c => c[this.lang]).join(sep);
    const text = [this.b(x.name), x.name.ar, x.name.en, x.ref, ...cols.flatMap(c => [c.ar, c.en])].join(' ').toLowerCase();
    const col = publicCollections(this.d).find(c => !c.rule && x.collections.includes(c.id)), url = this.d.site.baseUrl + (this.lang === 'en' ? 'en/' : '') + dressPath(x);
    return `<article class="card" data-ref="${esc(x.ref)}" data-c="${esc(x.collections.join(' '))}" data-color="${esc(x.colors.join(' '))}" data-size="${esc(x.sizes.join(' '))}" data-style="${esc(x.styles.join(' '))}" data-occasion="${esc(x.occasions.join(' '))}" data-silhouette="${esc(x.silhouette)}" data-text="${esc(text)}" data-name="${esc(this.b(x.name))}" data-new="${x.isNew ? 1 : 0}" data-id="${esc(x.id)}">
<a class="ph" href="${this.link(dressPath(x))}" style="--tone:${this.tone(x)}" tabindex="-1" aria-hidden="true">${this.img(x.images[0], { sizes, eager })}${x.images[1] ? this.img(x.images[1], { sizes, cls: 'alt' }) : ''}${x.availability === 'sold' || x.availability === 'reserved' ? `<span class="state">${esc(this.b(AVAILABILITY[x.availability]))}</span>` : ''}${x.isNew && this.d.dresses.some(y => y.published && !y.isNew) ? `<span class="badge">${esc(t.isNew)}</span>` : ''}</a>
<div class="cap"><h3><a href="${this.link(dressPath(x))}">${esc(this.b(x.name))}</a></h3>${this.b(x.text) ? `<p class="desc">${esc(this.b(x.text))}</p>` : ''}<p class="meta"><span>${esc(col ? this.b(col.name) : '')}</span><span class="por">${esc(t.price)}</span></p>${cols.length ? `<p class="dots">${cols.map(c => `<i style="background:${/^#[0-9a-f]{6}$/i.test(c.hex) ? c.hex : '#ccc'}"></i>`).join('')}<span class="vh">${esc(names)}</span></p>` : ''}</div>${this.heart(x)}
<a class="btn wa" href="${esc(this.wa(t.waDress(this.b(x.name), x.ref, names, '', url)))}" target="_blank" rel="noopener" data-track="whatsapp" data-ref="${esc(x.ref)}">${esc(t.waShort)}</a></article>`;
  }

  nav() {
    const t = this.t, d = this.d, on = p => this.path.startsWith(p) ? ' aria-current="page"' : '';
    const main = [['collections/', t.collections], ...(this.hasLook() ? [['lookbook/', t.lookbook]] : []), ['finder/', t.finder], ['story/', t.story], ...(this.posts().length ? [['journal/', t.journal]] : []), ['contact/', t.contact]];
    const li = main.map(([p, l]) => `<li><a href="${this.link(p)}"${on(p)}>${esc(l)}</a></li>`).join('');
    const other = this.lang === 'ar' ? 'en' : 'ar', alt = this.root + (other === 'en' ? 'en/' : '') + this.path;
    const lang = d.site.english ? `<a class="lang" href="${alt || './'}" lang="${other}" hreflang="${other}" data-lang="${other}">${t.other}</a>` : '';
    const bn = d.home.banner;
    return `<a class="skip" href="#main">${esc(t.skip)}</a>${bn && bn.on && this.b(bn.text) ? `<p class="banner">${/^https:\/\//.test(bn.link) ? `<a href="${esc(bn.link)}">${esc(this.b(bn.text))}</a>` : esc(this.b(bn.text))}</p>` : ''}
<header class="top${this.path === '' ? ' over' : ''}"><div class="bar">
<button class="burger" type="button" aria-expanded="false" aria-controls="menu"><span></span><span></span><b>${esc(t.menu)}</b></button>
<a class="logo" href="${this.link('') || './'}" aria-label="${esc(t.brand)}">${MONO}${WORDMARK}</a>
<div class="tools">${lang}<a class="ico" href="${this.link('collections/')}#search" aria-label="${esc(t.search)}">${ICON.search}</a><a class="ico" href="${this.link('wishlist/')}" aria-label="${esc(t.wishlist)}">${ICON.heart}<span class="n" data-wish-count hidden></span></a></div>
</div><nav class="main" aria-label="${esc(t.menu)}"><ul>${li}<li><a href="${this.link('appointment/')}"${on('appointment/')}>${esc(t.appointment)}</a></li></ul></nav></header>
<dialog class="menu" id="menu" aria-label="${esc(t.menu)}"><button class="x" type="button" data-close aria-label="${esc(t.close)}">×</button><ul>${li}<li><a href="${this.link('faq/')}">${esc(t.faq)}</a></li></ul><a class="btn mint" href="${this.link('appointment/')}">${esc(t.appointment)}</a></dialog>`;
  }

  footer() {
    const t = this.t, s = this.d.site, L = (p, l) => `<li><a href="${this.link(p)}">${esc(l)}</a></li>`;
    return `<footer><div class="wrap foot"><div class="fbrand">${MONO}${WORDMARK}<p>${esc(this.b(s.address))}</p></div>
<div><h2>${esc(t.explore)}</h2><ul>${publicCollections(this.d).map(c => L(`collections/${c.id}/`, this.b(c.name))).join('')}${this.hasLook() ? L('lookbook/', t.lookbook) : ''}${L('finder/', t.finder)}</ul></div>
<div><h2>${esc(t.help)}</h2><ul>${L('appointment/', t.appointment)}${L('faq/', t.faq)}${L('contact/', t.contact)}${L('story/', t.story)}</ul></div>
<div><h2>${esc(t.follow)}</h2><ul>${s.instagram ? `<li><a href="${esc(safeUrl(s.instagram))}" rel="noopener" target="_blank">Instagram</a></li>` : ''}${s.facebook ? `<li><a href="${esc(safeUrl(s.facebook))}" rel="noopener" target="_blank">Facebook</a></li>` : ''}<li><a href="${esc(this.wa(t.waHello))}" rel="noopener" target="_blank" data-track="whatsapp">${esc(t.whatsapp)} <bdi dir="ltr">${esc(s.phoneText)}</bdi></a></li></ul></div></div></footer>`;
  }
  hasLook() { return this.looks().length > 0; }
  looks() { return this.d.lookbook.filter(c => c.published && (c.looks.some(l => this.d.media[l.media]) || this.d.media[c.video])); }
  posts() { return this.d.journal.filter(a => a.published).sort((a, b) => String(b.date).localeCompare(String(a.date))); }

  html({ title, desc, body, og, ld = [], js = [], noindex = false, cls = '', bare = false }) {
    const s = this.d.site, t = this.t, url = p => s.baseUrl + p, seoT = title ? `${title} | ${t.brand}` : this.b(s.seo.title);
    const m = this.d.media[og] || this.d.media[s.seo.image], self = url(this.file);
    const cfg = { lang: this.lang, root: this.root, base: this.base, wa: s.whatsapp, site: s.baseUrl, api: s.backend.url && s.backend.key ? { url: s.backend.url, key: s.backend.key } : null, hours: s.hours, path: this.path };
    const font = this.lang === 'ar' ? ['markazi-ar', 'plex-ar-400'] : ['gilda', 'plex-400'];
    return `<!DOCTYPE html>
<html lang="${this.lang}" dir="${t.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self'; connect-src 'self'${cfg.api ? ' ' + esc(new URL(cfg.api.url).origin) : ''}; frame-src https://maps.google.com https://www.google.com; object-src 'none'; base-uri 'none'; form-action 'none'">
<title>${esc(seoT)}</title>
<meta name="description" content="${esc(desc || this.b(s.seo.description))}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(self)}">${s.english ? `
<link rel="alternate" hreflang="ar" href="${esc(url(this.path))}"><link rel="alternate" hreflang="en" href="${esc(url('en/' + this.path))}"><link rel="alternate" hreflang="x-default" href="${esc(url(this.path))}">` : ''}`}
<meta property="og:type" content="website"><meta property="og:site_name" content="Aventurine Couture"><meta property="og:title" content="${esc(seoT)}"><meta property="og:description" content="${esc(desc || this.b(s.seo.description))}"><meta property="og:url" content="${esc(self)}">${m && m.type !== 'video' ? `<meta property="og:image" content="${esc(url(m.src))}"><meta property="og:image:width" content="${m.w}"><meta property="og:image:height" content="${m.h}">` : ''}<meta property="og:locale" content="${this.lang === 'ar' ? 'ar_SY' : 'en_US'}"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#14362b">
<link rel="icon" type="image/svg+xml" href="${this.asset('assets/img/icon.svg')}"><link rel="apple-touch-icon" href="${this.asset('assets/img/icon-180.png')}">
${font.map(f => `<link rel="preload" as="font" type="font/woff2" crossorigin href="${this.asset(`assets/fonts/${f}.woff2`)}">`).join('')}
<link rel="stylesheet" href="${this.asset('assets/css/site.css')}">
<script src="${this.asset('assets/js/boot.js')}"></script>
<script type="module" src="${this.asset('assets/js/site.js')}"></script>${js.map(j => `
<script type="module" src="${this.asset('assets/js/' + j)}"></script>`).join('')}
<script type="application/json" id="cfg">${json(cfg)}</script>${ld.map(o => `
<script type="application/ld+json">${json({ '@context': 'https://schema.org', ...o })}</script>`).join('')}
</head>
<body${cls ? ` class="${cls}"` : ''}>
${bare ? '' : this.nav()}
<main id="main">
${body}
</main>
${bare ? '' : this.footer()}
</body>
</html>
`;
  }
  crumbs(list) {
    const all = [[this.t.home, ''], ...list], s = this.d.site.baseUrl + (this.lang === 'en' ? 'en/' : '');
    return {
      html: `<nav class="crumbs" aria-label="Breadcrumb"><ol>${all.map(([l, p], i) => i === all.length - 1 ? `<li aria-current="page">${esc(l)}</li>` : `<li><a href="${this.link(p) || './'}">${esc(l)}</a></li>`).join('')}</ol></nav>`,
      ld: { '@type': 'BreadcrumbList', itemListElement: all.map(([l, p], i) => ({ '@type': 'ListItem', position: i + 1, name: l, item: s + p })) }
    };
  }

  /* ---------- shared sections ---------- */
  bookingForm(h = 'h2') {
    const t = this.t, L = live(this.d);
    return `<form class="form" id="booking" novalidate data-form="booking">
<div class="row"><p class="f"><label for="bk-date">${esc(t.date)}</label><input id="bk-date" name="date" type="date" required aria-describedby="bk-date-e"><span class="err" id="bk-date-e"></span></p>
<fieldset class="f times"><legend>${esc(t.time)}</legend><div class="opts" id="bk-times" aria-live="polite"><span class="hint">${esc(t.pickDate)}</span></div><span class="err" id="bk-time-e"></span></fieldset></div>
<div class="row"><p class="f"><label for="bk-name">${esc(t.name)}</label><input id="bk-name" name="name" autocomplete="name" maxlength="80" required aria-describedby="bk-name-e"><span class="err" id="bk-name-e"></span></p>
<p class="f"><label for="bk-phone">${esc(t.phone)}</label><input id="bk-phone" name="phone" type="tel" dir="ltr" autocomplete="tel" maxlength="20" required aria-describedby="bk-phone-e"><span class="err" id="bk-phone-e"></span></p></div>
<fieldset class="f"><legend>${esc(t.interest)} <small>(${esc(t.optional)})</small></legend><div class="picks">${L.map(x => `<label class="pick"><input type="checkbox" name="dress" value="${esc(x.ref)}" data-name="${esc(this.b(x.name))}">${this.img(x.images[0], { sizes: '64px' })}<span>${esc(this.b(x.name))}</span></label>`).join('')}</div></fieldset>
<p class="f"><label for="bk-note">${esc(t.note)} <small>(${esc(t.optional)})</small></label><textarea id="bk-note" name="note" rows="3" maxlength="600"></textarea></p>
<p class="hp" aria-hidden="true"><label>Website <input name="website" tabindex="-1" autocomplete="off"></label></p>
<button class="btn green" type="submit">${esc(t.send)}</button><p class="hint">${esc(t.apIntro)}</p></form>
<div class="done" id="booking-done" tabindex="-1" hidden></div>`;
  }
  visit(h = 'h2') {
    const t = this.t, s = this.d.site;
    return `<section class="visit wrap"><div class="vtext"><${h}>${esc(t.visit)}</${h}><dl><dt>${esc(t.address)}</dt><dd>${esc(this.b(s.address))}</dd>${hoursRows(s.hours, this.lang).map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}<dt>${esc(t.whatsapp)}</dt><dd><a href="${esc(this.wa(t.waHello))}" target="_blank" rel="noopener" data-track="whatsapp"><bdi dir="ltr">${esc(s.phoneText)}</bdi></a></dd></dl>
<a class="btn line" href="${esc(safeUrl(s.mapUrl))}" target="_blank" rel="noopener">${esc(t.directions)}</a></div>
<iframe class="map" title="${esc(t.mapTitle)}" src="https://maps.google.com/maps?q=${+s.lat},${+s.lng}&amp;z=17&amp;hl=${this.lang}&amp;output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></section>`;
  }
  testimonials() { const t = this.t; return this.d.testimonials.filter(x => x.published && this.b(x.text)).map(x => `<figure class="quote">${x.image ? this.img(x.image, { sizes: '80px' }) : ''}<blockquote>${esc(this.b(x.text))}</blockquote><figcaption>${esc(x.name)}</figcaption></figure>`).join(''); }

  /* ---------- pages ---------- */
  home() {
    const d = this.d, t = this.t, h = d.home, S = h.sections, L = live(d), cols = publicCollections(d);
    const words = (h.words[this.lang] || []).filter(Boolean), hero = L.find(x => x.id === h.heroDress);
    const feat = (h.featured || []).map(id => cols.find(c => c.id === id)).filter(Boolean), panels = feat.length ? feat : cols.filter(c => !c.rule).slice(0, 3);
    const sig = inCollection(d, { rule: 'featured' }).slice(0, 5);
    const isCut = id => d.media[id] && d.media[id].cut, quotes = this.testimonials();
    const looks = this.looks().flatMap(c => c.looks).filter(l => isCut(l.media)).slice(0, 5), s = d.site;
    const colOf = x => cols.find(c => !c.rule && x.collections.includes(c.id)), tabs = cols.filter(c => !c.rule), used = [...new Set(L.flatMap(x => x.colors))].filter(k => d.colors[k]);
    const qs = d.faq.filter(q => q.published && this.b(q.q) && this.b(q.a)).slice(0, 6), on = k => S[k] !== false;
    const PHONE = '<svg viewBox="0 0 120 120" aria-hidden="true"><rect x="34" y="8" width="52" height="104" rx="9" fill="#0d261e" stroke="#e3cd96" stroke-width="1.5"/><rect x="40" y="20" width="40" height="80" rx="3" fill="#f3f7f4"/><rect x="44" y="28" width="26" height="10" rx="5" fill="#d7eadf"/><rect x="50" y="44" width="26" height="14" rx="5" fill="#a8d8bd"/><rect x="44" y="64" width="22" height="10" rx="5" fill="#d7eadf"/><rect x="54" y="80" width="22" height="10" rx="5" fill="#a8d8bd"/><circle cx="92" cy="26" r="12" fill="#1f7a4d"/><path d="M87 26l4 4 7-8" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const ARCH = '<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M30 112V52a30 30 0 0 1 60 0v60Z" fill="#a8d8bd" stroke="#e3cd96" stroke-width="1.5"/><path d="M44 112V62a16 16 0 0 1 32 0v50Z" fill="#1b4a3a"/><path d="M60 58v54" stroke="#e3cd96" stroke-width="1.2"/><circle cx="56" cy="88" r="1.800" fill="#e3cd96"/><circle cx="64" cy="88" r="1.800" fill="#e3cd96"/></svg>';
    const stepPic = sig[0] || L[0];
    const body = `<section class="hero${h.gem ? ' stone' : ''}"><div class="copy"><p class="eyebrow"><span dir="ltr">Aventurine Couture</span> · ${esc(t.city)}</p><h1>${esc(this.b(h.headline))} <span class="rot" data-rot="${esc(json(words))}"><b>${esc(words[0] || '')}</b></span></h1><p>${esc(this.b(h.intro))}</p><div class="acts"><a class="btn mint" href="#shop">${esc(t.seeCollection)}</a><a class="btn line" href="${this.link('appointment/')}">${esc(t.appointment)}</a></div></div>
${h.gem ? `<div class="gemfig"><i class="ring"></i><canvas id="gem" role="img" aria-label="${esc(t.gem)}"></canvas><i class="ring front"></i><span class="gemhint">${esc(t.gemHint)}</span></div>` : `<div class="stage${isCut(h.heroImage) ? '' : ' photo'}">${this.img(h.heroImage, { eager: true, sizes: '(max-width:860px) 78vw, 40vw', cls: 'gown', alt: hero ? this.b(hero.name) : t.brand })}${hero ? this.more(this.link(dressPath(hero)), this.b(hero.name), 'tagline') : ''}</div>`}</section>
${S.signature && sig.length ? `<section class="band"><div class="wrap"><div class="head"><h2 class="rv">${esc(t.signature)}</h2><a class="btn line" href="#shop">${esc(t.all)}</a></div><div class="feat n${sig.length}">${sig.map((x, i) => `<a class="fc${i ? '' : ' big'}" href="${this.link(dressPath(x))}">${this.img(x.images[0], { sizes: i ? '(max-width:560px) 80vw, (max-width:900px) 46vw, 23vw' : '(max-width:560px) 80vw, 46vw', eager: !i })}<span class="fcap"><span>${colOf(x) ? `<small>${esc(this.b(colOf(x).name))}</small>` : ''}<strong>${esc(this.b(x.name))}</strong></span><span class="go">${ICON.arrow}</span></span></a>`).join('')}</div></div></section>` : ''}
${S.collections && panels.length ? `<section class="band tight"><div class="wrap"><h2 class="rv">${esc(t.byOccasion)}</h2></div><div class="panels n${panels.length}">${panels.map((c, i) => { const cover = d.media[c.cover] ? c.cover : inCollection(d, c)[0].images[0]; return `<a class="panel p${i % 3}${isCut(cover) ? ' cut' : ''}" href="${this.link(`collections/${c.id}/`)}"><span class="pt"><strong>${esc(this.b(c.name))}</strong><span>${esc(this.b(c.text))}</span><em>${esc(t.pieces(inCollection(d, c).length))}${ICON.arrow}</em></span>${this.img(cover, { sizes: '(max-width:700px) 70vw, 34vw' })}</a>`; }).join('')}</div></section>` : ''}
${S.arrivals && L.length ? `<section class="band tight" id="shop"><div class="wrap"><div class="head"><h2 class="rv">${esc(t.all)}</h2>${this.more(this.link('collections/'), t.moreFilters)}</div><div class="shopbar"><div class="chips" role="group" aria-label="${esc(t.collections)}"><button class="chip" type="button" data-c="" aria-pressed="true">${esc(t.any)}</button>${tabs.map(c => `<button class="chip" type="button" data-c="${esc(c.id)}" aria-pressed="false">${esc(this.b(c.name))}</button>`).join('')}</div>${used.length > 1 ? `<label class="pickc"><span>${esc(t.color)}</span><select id="shop-color"><option value="">${esc(t.any)}</option>${used.map(k => `<option value="${esc(k)}">${esc(d.colors[k][this.lang])}</option>`).join('')}</select></label>` : ''}</div>
<div class="grid five" id="shop-grid">${L.map(x => this.card(x, { sizes: '(max-width:700px) 46vw, 19vw' })).join('')}</div><p class="hint" id="shop-none" role="status" hidden>${esc(t.noneHome)}</p></div></section>` : ''}
${S.lookbook && looks.length > 2 ? `<section class="line-up"><div class="wrap head"><h2 class="rv">${esc(t.lookTeaser)}</h2>${this.more(this.link('lookbook/'), t.openLook)}</div><div class="gowns">${looks.map(l => { const x = L.find(y => y.id === l.dress); return x ? `<a href="${this.link(dressPath(x))}" aria-label="${esc(this.b(x.name))}">${this.img(l.media, { sizes: '(max-width:700px) 52vw, 20vw' })}<span>${esc(this.b(x.name))}</span></a>` : ''; }).join('')}</div></section>` : ''}
${on('order') ? `<section class="band"><div class="wrap"><h2 class="rv">${esc(t.howT)}</h2><div class="steps">${[[stepPic ? this.img(stepPic.images[0], { sizes: '(max-width:860px) 92vw, 30vw' }) : ARCH, t.s1h, t.s1], [PHONE, t.s2h, t.s2], [ARCH, t.s3h, t.s3]].map(([pic, a, b2], i) => `<div class="step"><div class="pic">${pic}<span class="num" aria-hidden="true">0${i + 1}</span></div><div class="tx"><h3>${esc(a)}</h3><p>${esc(b2)}</p></div></div>`).join('')}</div></div></section>` : ''}
${S.story ? `<section class="tale"><div class="wrap"><div class="ttext"><h2 class="rv">${esc(this.b(d.story.title))}</h2><p>${esc(this.b(d.story.lead))}</p>${this.more(this.link('story/'), t.readStory)}</div>${this.img(d.story.image, { sizes: '(max-width:860px) 92vw, 42vw' })}</div></section>` : ''}
${on('faq') && qs.length ? `<section class="band"><div class="wrap"><h2 class="rv center">${esc(t.faqHome)}</h2><div class="qas">${qs.map(q => `<details class="qa"><summary>${esc(this.b(q.q))}</summary><p>${esc(this.b(q.a))}</p></details>`).join('')}</div><p class="center">${this.more(this.link('faq/'), t.allFaq)}</p></div></section>` : ''}
${S.appointment ? `<section class="book"><div class="wrap"><div class="btext"><h2 class="rv">${esc(t.bookTitle)}</h2><p>${esc(t.bookText)}</p></div><div>${this.bookingForm()}</div></div></section>` : ''}
${S.testimonials && quotes ? `<section class="band"><div class="wrap"><h2 class="rv">${esc(t.words)}</h2><div class="quotes">${quotes}</div></div></section>` : ''}
${S.visit ? this.visit() : ''}`;
    const open = Object.entries(s.hours).filter(([, v]) => v), en = T.en.days;
    const ld = [{
      '@type': 'ClothingStore', name: 'Aventurine Couture', alternateName: 'أفنتورين كوتور', url: s.baseUrl, telephone: '+' + s.whatsapp, image: d.media[s.seo.image] ? s.baseUrl + d.media[s.seo.image].src : undefined,
      address: { '@type': 'PostalAddress', addressLocality: 'Damascus', addressCountry: 'SY' }, geo: { '@type': 'GeoCoordinates', latitude: s.lat, longitude: s.lng }, hasMap: s.mapUrl,
      openingHoursSpecification: open.map(([k, v]) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: en[k], opens: v[0], closes: v[1] })), sameAs: [s.instagram, s.facebook].filter(Boolean)
    }, { '@type': 'WebSite', name: 'Aventurine Couture', url: s.baseUrl, inLanguage: s.english ? ['ar', 'en'] : ['ar'] }];
    return this.html({ body, ld, js: ['booking.js', 'home.js'], cls: 'home' });
  }

  listing(c) {
    const d = this.d, t = this.t, L = c ? inCollection(d, c) : live(d), cols = publicCollections(d), name = c ? this.b(c.name) : t.all;
    const cr = this.crumbs(c ? [[t.collections, 'collections/'], [name, `collections/${c.id}/`]] : [[t.collections, 'collections/']]);
    const uniq = k => [...new Set(L.flatMap(x => Array.isArray(x[k]) ? x[k] : [x[k]]))].filter(Boolean);
    const sel = (id, label, opts) => opts.length > 1 ? `<label class="sel"><span>${esc(label)}</span><select data-filter="${id}"><option value="">${esc(t.any)}</option>${opts.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('')}</select></label>` : '';
    const lab = (m, ks) => ks.filter(k => m[k]).map(k => [k, m[k][this.lang]]);
    const body = `<div class="wrap page">${cr.html}<div class="lhead"><h1>${esc(name)}</h1>${c && this.b(c.text) ? `<p>${esc(this.b(c.text))}</p>` : ''}</div>
<nav class="tabs" aria-label="${esc(t.collections)}"><a href="${this.link('collections/')}"${c ? '' : ' aria-current="page"'}>${esc(t.all)}</a>${cols.map(k => `<a href="${this.link(`collections/${k.id}/`)}"${c && c.id === k.id ? ' aria-current="page"' : ''}>${esc(this.b(k.name))}</a>`).join('')}</nav>
<form class="tools-row" id="filters" role="search"><p class="find"><label class="vh" for="search">${esc(t.search)}</label>${ICON.search}<input id="search" type="search" placeholder="${esc(t.searchPh)}" autocomplete="off"></p><details class="fbox" open><summary>${esc(t.filter)}</summary><div>
${sel('color', t.color, lab(d.colors, uniq('colors')))}${sel('size', t.size, uniq('sizes').map(z => [z, z]))}${sel('style', t.style, lab(STYLES, uniq('styles')))}${sel('silhouette', t.silhouette, lab(SILHOUETTES, uniq('silhouette')))}${sel('occasion', t.occasion, lab(OCCASIONS, uniq('occasions')))}
<label class="sel"><span>${esc(t.sort)}</span><select data-sort><option value="new">${esc(t.sNew)}</option><option value="name">${esc(t.sName)}</option><option value="ref">${esc(t.sRef)}</option></select></label></div></details></form>
<p class="count"><span id="count" role="status">${esc(t.pieces(L.length))}</span> <button type="button" id="clear" class="textbtn" hidden>${esc(t.clear)}</button></p>
<div class="grid" id="grid">${L.map((x, i) => this.card(x, { eager: i < 2 })).join('')}</div>
<div class="empty" id="none" hidden><h2>${esc(t.none)}</h2><p>${esc(t.noneHelp)}</p><a class="btn line" href="${esc(this.wa(t.waHello))}" target="_blank" rel="noopener" data-track="whatsapp">${esc(t.whatsapp)}</a></div></div>`;
    return this.html({ title: c ? name : t.collections, desc: c ? [name, this.b(c.text)].filter(Boolean).join('. ') + '. ' + this.b(d.site.seo.description) : '', body, og: L[0] && L[0].images[0], ld: [cr.ld, { '@type': 'ItemList', name, itemListElement: L.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: this.b(x.name), url: d.site.baseUrl + (this.lang === 'en' ? 'en/' : '') + dressPath(x) })) }], js: ['listing.js'] });
  }

  dress(x) {
    const d = this.d, t = this.t, name = this.b(x.name), url = d.site.baseUrl + this.file, imgs = x.images.filter(i => d.media[i]);
    const c0 = publicCollections(d).find(c => !c.rule && x.collections.includes(c.id));
    const cr = this.crumbs([[t.collections, 'collections/'], ...(c0 ? [[this.b(c0.name), `collections/${c0.id}/`]] : []), [name, dressPath(x)]]);
    const cols = x.colors.map(k => [k, this.color(k)]).filter(c => c[1]);
    const score = y => 3 * y.collections.filter(c => x.collections.includes(c)).length + 2 * (y.silhouette && y.silhouette === x.silhouette) + y.styles.filter(s => x.styles.includes(s)).length + y.colors.filter(s => x.colors.includes(s)).length;
    const rel = live(d).filter(y => y.id !== x.id).map(y => [score(y), y]).sort((a, b) => b[0] - a[0]).slice(0, 4).map(a => a[1]);
    const facts = [[t.ref, `<bdi dir="ltr">${esc(x.ref)}</bdi>`], [t.silhouette, esc(this.b(SILHOUETTES[x.silhouette]))], [t.style, esc(x.styles.map(k => this.b(STYLES[k])).filter(Boolean).join(this.lang === 'ar' ? '، ' : ', '))], [t.occasion, esc(x.occasions.map(k => this.b(OCCASIONS[k])).filter(Boolean).join(this.lang === 'ar' ? '، ' : ', '))], [t.availability, esc(this.b(AVAILABILITY[x.availability] || AVAILABILITY.ask))]].filter(f => f[1]);
    const spin = d.media[x.spin] && d.media[x.spin].type === 'video', video = d.media[x.video] && d.media[x.video].type === 'video';
    const body = `<div class="wrap page">${cr.html}<article class="pd" data-dress="${esc(x.ref)}"><div class="gal" style="--tone:${this.tone(x)}"><div class="shots" id="shots">${imgs.map((i, n) => `<button class="shot" type="button" data-zoom="${esc(this.asset(d.media[i].src))}" aria-label="${esc(t.zoom)}: ${esc(t.photo(n + 1, imgs.length))}">${this.img(i, { eager: n === 0, sizes: '(max-width:860px) 100vw, 46vw', alt: name })}</button>`).join('')}</div>
${imgs.length > 1 ? `<div class="thumbs">${imgs.map((i, n) => `<button type="button" data-shot="${n}" aria-label="${esc(t.photo(n + 1, imgs.length))}"${n ? '' : ' aria-current="true"'}>${this.img(i, { sizes: '72px' })}</button>`).join('')}</div>` : ''}
${spin ? `<div class="spin" data-spin tabindex="0" role="slider" aria-label="${esc(t.spin)}" aria-valuemin="0" aria-valuemax="360" aria-valuenow="0">${this.vid(x.spin, 'muted playsinline preload="auto"')}<span>${esc(t.spinHint)}</span></div>` : ''}${video ? `<div class="film">${this.vid(x.video)}</div>` : ''}</div>
<div class="info"><h1>${esc(name)}</h1><p class="price">${esc(t.price)}</p>${this.b(x.text) ? `<div class="txt">${paras(this.b(x.text))}</div>` : ''}
${cols.length ? `<fieldset class="choice"><legend>${esc(t.color)}</legend>${cols.map(([k, c], i) => `<label class="swatch"><input type="radio" name="color" value="${esc(c[this.lang])}"${i ? '' : ' checked'}><i style="background:${/^#[0-9a-f]{6}$/i.test(c.hex) ? c.hex : '#ccc'}"></i>${esc(c[this.lang])}</label>`).join('')}</fieldset>` : ''}
${x.sizes.length ? `<fieldset class="choice"><legend>${esc(t.size)}</legend>${x.sizes.map(z => `<label class="size"><input type="radio" name="size" value="${esc(z)}"><span>${esc(z)}</span></label>`).join('')}</fieldset>` : `<p class="hint">${esc(t.pickSize)}</p>`}
<div class="acts"><a class="btn green" id="ask" href="${esc(this.wa(t.waDress(name, x.ref, cols[0] ? cols[0][1][this.lang] : '', '', url)))}" target="_blank" rel="noopener" data-track="whatsapp" data-name="${esc(name)}" data-ref="${esc(x.ref)}" data-url="${esc(url)}">${esc(t.askWa)}</a><a class="btn line" href="${this.link('appointment/')}?dress=${encodeURIComponent(x.ref)}">${esc(t.bookThis)}</a><button class="btn wish" type="button" data-wish="${esc(x.ref)}" aria-pressed="false">${ICON.heart}<span>${esc(t.save)}</span></button></div>
<dl class="facts">${facts.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${b}</dd>`).join('')}</dl>
${x.fabricConfirmed && this.b(x.fabric) ? `<details><summary>${esc(t.fabric)}</summary>${paras(this.b(x.fabric))}</details>` : ''}${this.b(x.custom) ? `<details><summary>${esc(t.custom)}</summary>${paras(this.b(x.custom))}</details>` : ''}</div></article>
${rel.length ? `<section class="related"><h2>${esc(t.related)}</h2><div class="grid">${rel.map(y => this.card(y)).join('')}</div></section>` : ''}</div>
<dialog class="zoomer" id="zoomer" aria-label="${esc(t.zoom)}"><button class="x" type="button" data-close aria-label="${esc(t.close)}">×</button><div class="zbox"><img alt="${esc(name)}"></div></dialog>`;
    const ld = { '@type': 'Product', name, sku: x.ref, url, description: this.b(x.text) || undefined, image: imgs.map(i => d.site.baseUrl + d.media[i].src), color: cols.map(c => c[1][this.lang]).join(', ') || undefined, brand: { '@type': 'Brand', name: 'Aventurine Couture' } };
    return this.html({ title: name, desc: this.b(x.text).slice(0, 155), body, og: imgs[0], ld: [cr.ld, ld], js: ['dress.js'] });
  }

  lookbookPage() {
    const d = this.d, t = this.t, L = live(d);
    const body = `<h1 class="vh">${esc(t.lookbook)}</h1><div class="looks">${this.looks().map(c => {
      const vis = c.looks.filter(l => d.media[l.media]);
      return `<section class="chapter"><div class="ctitle"><h2>${esc(this.b(c.title))}</h2>${this.b(c.text) ? `<p>${esc(this.b(c.text))}</p>` : ''}</div></section>${d.media[c.video] ? `<section class="look film">${this.vid(c.video)}</section>` : ''}${vis.map((l, i) => {
        const x = L.find(y => y.id === l.dress), m = d.media[l.media];
        return `<section class="look${m.cut ? ' cut' : ''} s${i % 2}" style="--tone:${x ? this.tone(x) : '#a8d8bd'}">${this.img(l.media, { sizes: '(max-width:700px) 92vw, 48vw', alt: x ? this.b(x.name) : '' })}${x ? `<div class="lt"><h3>${esc(this.b(x.name))}</h3>${this.more(this.link(dressPath(x)), t.viewDress)}</div>` : ''}</section>`;
      }).join('')}`;
    }).join('')}</div>`;
    return this.html({ title: t.lookbook, body, cls: 'dark' });
  }

  storyPage() {
    const s = this.d.story, t = this.t;
    return this.html({
      title: t.story, desc: this.b(s.lead), og: s.image,
      body: `<article class="story"><header class="wrap"><h1>${esc(this.b(s.title))}</h1><p class="lead">${esc(this.b(s.lead))}</p></header><div class="wrap sgrid">${this.img(s.image, { sizes: '(max-width:860px) 92vw, 44vw', eager: true })}<div class="sbody">${paras(this.b(s.body))}<div class="acts"><a class="btn green" href="${this.link('collections/')}">${esc(t.seeCollection)}</a><a class="btn line" href="${this.link('appointment/')}">${esc(t.appointment)}</a></div></div>${s.image2 ? this.img(s.image2, { sizes: '(max-width:860px) 60vw, 26vw' }) : ''}</div></article>`
    });
  }

  journalPage() {
    const t = this.t, P = this.posts();
    return this.html({ title: t.journal, desc: t.journalIntro, body: `<div class="wrap page"><div class="lhead"><h1>${esc(t.journal)}</h1><p>${esc(t.journalIntro)}</p></div><div class="posts">${P.map(a => `<article class="post"><a href="${this.link(`journal/${a.id}/`)}">${this.img(a.image, { sizes: '(max-width:700px) 92vw, 44vw' })}<h2>${esc(this.b(a.title))}</h2></a>${this.date(a.date)}<p>${esc(this.b(a.summary))}</p></article>`).join('')}</div></div>` });
  }
  date(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || '') ? `<time datetime="${s}">${esc(new Intl.DateTimeFormat(this.lang === 'ar' ? 'ar-SY-u-nu-latn' : 'en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(s + 'T00:00:00Z')))}</time>` : ''; }
  article(a) {
    const t = this.t, cr = this.crumbs([[t.journal, 'journal/'], [this.b(a.title), `journal/${a.id}/`]]);
    return this.html({
      title: this.b(a.title), desc: this.b(a.summary), og: a.image, ld: [cr.ld, { '@type': 'Article', headline: this.b(a.title), datePublished: a.date || undefined, inLanguage: this.lang, publisher: { '@type': 'Organization', name: 'Aventurine Couture' } }],
      body: `<article class="wrap page read">${cr.html}<h1>${esc(this.b(a.title))}</h1>${this.date(a.date)}${this.img(a.image, { sizes: '(max-width:860px) 92vw, 60vw', eager: true })}<div class="txt">${paras(this.b(a.body))}</div></article>`
    });
  }

  faqPage() {
    const t = this.t, Q = this.d.faq.filter(q => q.published && this.b(q.q) && this.b(q.a)), topics = Object.keys(FAQ_TOPICS).filter(k => Q.some(q => q.topic === k));
    return this.html({
      title: t.faq, ld: Q.length ? [{ '@type': 'FAQPage', mainEntity: Q.map(q => ({ '@type': 'Question', name: this.b(q.q), acceptedAnswer: { '@type': 'Answer', text: this.b(q.a) } })) }] : [],
      body: `<div class="wrap page faq"><div class="lhead"><h1>${esc(t.faq)}</h1><p>${esc(t.faqIntro)}</p><a class="btn line" href="${esc(this.wa(t.waHello))}" target="_blank" rel="noopener" data-track="whatsapp">${esc(t.whatsapp)}</a></div><div>${topics.map(k => `<section><h2>${esc(FAQ_TOPICS[k][this.lang])}</h2>${Q.filter(q => q.topic === k).map(q => `<details><summary>${esc(this.b(q.q))}</summary>${paras(this.b(q.a))}</details>`).join('')}</section>`).join('')}</div></div>`
    });
  }

  contactPage() {
    const t = this.t;
    return this.html({
      title: t.contact, js: ['booking.js'], body: `<div class="wrap page" style="padding-bottom:0"><h1 class="big">${esc(t.contact)}</h1></div>${this.visit()}<section class="book"><div class="wrap"><div class="btext"><h2>${esc(t.msgTitle)}</h2><p>${esc(t.msgDoneText)}</p></div><div><form class="form" id="message" novalidate data-form="message">
<div class="row"><p class="f"><label for="ms-name">${esc(t.name)}</label><input id="ms-name" name="name" autocomplete="name" maxlength="80" required aria-describedby="ms-name-e"><span class="err" id="ms-name-e"></span></p><p class="f"><label for="ms-phone">${esc(t.phone)}</label><input id="ms-phone" name="phone" type="tel" dir="ltr" autocomplete="tel" maxlength="20" required aria-describedby="ms-phone-e"><span class="err" id="ms-phone-e"></span></p></div>
<p class="f"><label for="ms-text">${esc(t.message)}</label><textarea id="ms-text" name="message" rows="5" maxlength="1500" required aria-describedby="ms-text-e"></textarea><span class="err" id="ms-text-e"></span></p><p class="hp" aria-hidden="true"><label>Website <input name="website" tabindex="-1" autocomplete="off"></label></p><button class="btn green" type="submit">${esc(t.msgSend)}</button></form><div class="done" id="message-done" tabindex="-1" hidden></div></div></div></section>
${this.d.site.backend.url && this.d.site.backend.key ? `<section class="band"><div class="wrap two"><div><h2>${esc(t.reviewTitle)}</h2><p>${esc(t.reviewText)}</p></div><div><form class="form" id="review" novalidate data-form="review"><p class="f"><label for="rv-name">${esc(t.name)}</label><input id="rv-name" name="name" autocomplete="name" maxlength="80" required aria-describedby="rv-name-e"><span class="err" id="rv-name-e"></span></p><p class="f"><label for="rv-text">${esc(t.review)}</label><textarea id="rv-text" name="message" rows="4" maxlength="800" required aria-describedby="rv-text-e"></textarea><span class="err" id="rv-text-e"></span></p><p class="hp" aria-hidden="true"><label>Website <input name="website" tabindex="-1" autocomplete="off"></label></p><button class="btn line" type="submit">${esc(t.reviewSend)}</button></form><div class="done" id="review-done" tabindex="-1" hidden></div></div></div></section>` : ''}`
    });
  }
  // The page behind the printed QR code. Its address, links/, must never change.
  linksPage() {
    const t = this.t, s = this.d.site, other = this.lang === 'ar' ? 'en/' : '';
    const L = [
      [this.link(''), t.linkSite, t.linkSiteText], [this.link('collections/'), t.linkDresses], [this.wa(t.waHello), t.whatsapp, s.phoneText, 'whatsapp'],
      ...SOCIALS.filter(([k]) => /^https:\/\//i.test(s[k] || '')).map(([k, n]) => [s[k], n]),
      [this.link('appointment/'), t.appointment], [safeUrl(s.mapUrl), t.linkMap, this.b(s.address)]
    ];
    return this.html({
      title: t.linksTitle, desc: t.linksText, cls: 'dark hub', bare: true,
      body: `<div class="hubin"><header><img src="${this.asset('assets/img/logo-dark.svg')}" width="1612" height="1078" alt="Aventurine Couture"><h1>${esc(t.linksHead)}</h1></header><ul>${L.map(([u, a, b, k]) => `<li><a href="${esc(u)}"${/^https:/.test(u) ? ' target="_blank" rel="noopener"' : ''}${k ? ` data-track="${k}"` : ''}><span><strong>${esc(a)}</strong>${b ? `<small><bdi${/^\+/.test(b) ? ' dir="ltr"' : ''}>${esc(b)}</bdi></small>` : ''}</span>${ICON.arrow}</a></li>`).join('')}</ul>${s.english ? `<p><a class="lang" href="${this.root}${other}links/" data-lang="${this.lang === 'ar' ? 'en' : 'ar'}" lang="${this.lang === 'ar' ? 'en' : 'ar'}">${this.lang === 'ar' ? 'English' : 'العربية'}</a></p>` : ''}</div>`
    });
  }
  appointmentPage() { const t = this.t; return this.html({ title: t.apTitle, desc: t.bookText, js: ['booking.js'], body: `<section class="book solo"><div class="wrap"><div class="btext"><h1>${esc(t.apTitle)}</h1><p>${esc(t.bookText)}</p><dl class="mini">${hoursRows(this.d.site.hours, this.lang).map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl></div><div>${this.bookingForm()}</div></div></section>` }); }
  wishlistPage() {
    const t = this.t;
    return this.html({ title: t.wishTitle, noindex: true, js: ['wishlist.js'], body: `<div class="wrap page"><div class="lhead"><h1>${esc(t.wishTitle)}</h1><p id="wish-intro">${esc(t.wishIntro)}</p></div><p class="notice" id="wish-note" role="status" hidden></p><div class="acts" id="wish-acts" hidden></div><div class="grid" id="wish-grid"></div><div class="empty" id="wish-empty" hidden><h2>${esc(t.wishEmpty)}</h2><p>${esc(t.wishEmptyHelp)}</p><a class="btn green" href="${this.link('collections/')}">${esc(t.seeCollection)}</a></div></div>` });
  }
  finderPage() {
    const t = this.t, d = this.d, L = live(d), uniq = k => [...new Set(L.flatMap(x => Array.isArray(x[k]) ? x[k] : [x[k]]))].filter(Boolean);
    const q = (id, label, opts, dot) => opts.length > 1 ? `<fieldset class="q"><legend>${esc(label)}</legend><div class="opts">${opts.map(([v, l, hex]) => `<label class="opt"><input type="radio" name="${id}" value="${esc(v)}">${dot ? `<i style="background:${/^#[0-9a-f]{6}$/i.test(hex) ? hex : '#ccc'}"></i>` : ''}<span>${esc(l)}</span></label>`).join('')}</div></fieldset>` : '';
    const lab = (m, ks) => Object.keys(m).filter(k => ks.includes(k)).map(k => [k, m[k][this.lang], m[k].hex]);
    return this.html({
      title: t.finderTitle, desc: t.finderIntro, js: ['finder.js'], body: `<div class="wrap page"><div class="lhead"><h1>${esc(t.finderTitle)}</h1><p>${esc(t.finderIntro)}</p></div><form class="finder" id="finder">
${q('occasions', t.qOccasion, lab(OCCASIONS, uniq('occasions')))}${q('styles', t.qStyle, lab(STYLES, uniq('styles')))}${q('silhouette', t.qSil, lab(SILHOUETTES, uniq('silhouette')))}${q('colors', t.qColor, lab(d.colors, uniq('colors')), true)}${q('sizes', t.qSize, uniq('sizes').map(z => [z, z]))}
<div class="acts"><button class="btn green" type="submit">${esc(t.show)}</button><button class="btn line" type="reset">${esc(t.reset)}</button></div><p class="err" id="finder-e" role="alert"></p></form><section id="results" tabindex="-1" hidden aria-live="polite"></section></div>`
    });
  }
}

// One small file with every visible dress, for the wishlist and the dress finder.
function catalog(d) {
  const out = {};
  for (const lang of d.site.english ? ['ar', 'en'] : ['ar']) for (const x of live(d)) {
    const p = new Page(d, lang, ''); p.root = '%R%'; p.base = '%B%';
    (out[x.ref] = out[x.ref] || { occasions: x.occasions, styles: x.styles, silhouette: [x.silhouette], colors: x.colors, sizes: x.sizes, name: x.name, card: {} }).card[lang] = p.card(x);
  }
  return JSON.stringify(out);
}

// Folders this generator owns. Anything inside them that is not produced again gets removed on publish.
export const OWNED = /^(en\/)?((collections|dress|lookbook|story|journal|finder|wishlist|appointment|contact|faq|links)\/([a-z0-9-]+\/)?)?index\.html$/;

export function renderSite(d) {
  const files = {}, urls = [];
  const put = (path, fn, index = true) => { for (const lang of d.site.english ? ['ar', 'en'] : ['ar']) { const p = new Page(d, lang, path); files[p.file + 'index.html'] = fn(p); } if (index) urls.push(path); };
  put('', p => p.home()); put('collections/', p => p.listing());
  publicCollections(d).forEach(c => put(`collections/${c.id}/`, p => p.listing(c)));
  live(d).forEach(x => put(dressPath(x), p => p.dress(x)));
  const probe = new Page(d, 'ar', '');
  if (probe.hasLook()) put('lookbook/', p => p.lookbookPage());
  put('story/', p => p.storyPage()); put('finder/', p => p.finderPage()); put('appointment/', p => p.appointmentPage()); put('contact/', p => p.contactPage()); put('faq/', p => p.faqPage()); put('links/', p => p.linksPage());
  put('wishlist/', p => p.wishlistPage(), false);
  if (probe.posts().length) { put('journal/', p => p.journalPage()); probe.posts().forEach(a => put(`journal/${a.id}/`, p => p.article(a))); }
  files['catalog.json'] = catalog(d);
  const b = d.site.baseUrl, alt = p => d.site.english ? `<xhtml:link rel="alternate" hreflang="ar" href="${esc(b + p)}"/><xhtml:link rel="alternate" hreflang="en" href="${esc(b + 'en/' + p)}"/>` : '';
  files['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.flatMap(p => (d.site.english ? ['', 'en/'] : ['']).map(l => `<url><loc>${esc(b + l + p)}</loc>${alt(p)}</url>`)).join('\n')}\n</urlset>\n`;
  files['robots.txt'] = `User-agent: *\nAllow: /\nSitemap: ${b}sitemap.xml\n`;
  // GitHub Pages serves 404.html from any depth, so its links must be absolute.
  const nf = new Page(d, 'ar', ''); nf.root = b; nf.base = b; const e = T.en;
  files['404.html'] = nf.html({ title: nf.t.nfTitle, noindex: true, body: `<div class="wrap page nf"><h1>${esc(nf.t.nfTitle)}</h1><p>${esc(nf.t.nfText)}</p><a class="btn green" href="${esc(b)}collections/">${esc(nf.t.seeCollection)}</a>${d.site.english ? `<div lang="en" dir="ltr"><h2>${esc(e.nfTitle)}</h2><p>${esc(e.nfText)}</p><a class="btn line" href="${esc(b)}en/collections/">${esc(e.seeCollection)}</a></div>` : ''}</div>` }).replace(' over"', '"');
  return files;
}
