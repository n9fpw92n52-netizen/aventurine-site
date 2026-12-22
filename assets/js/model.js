// The content model. data.json is the single source of truth for everything on the public site.
// migrate() accepts any older data.json (including the first dashboard's format) and never drops content.
export const VERSION = 2;
export const clone = o => JSON.parse(JSON.stringify(o));
const bi = (ar = '', en = '') => ({ ar, en });

export const COLORS = {
  red: { hex: '#c8102e', ar: 'أحمر', en: 'Red' }, wine: { hex: '#9b2f45', ar: 'نبيذي', en: 'Wine' },
  blush: { hex: '#e6b8b3', ar: 'وردي', en: 'Blush' }, gold: { hex: '#c9a24a', ar: 'ذهبي', en: 'Gold' },
  ivory: { hex: '#f1ece2', ar: 'عاجي', en: 'Ivory' }, white: { hex: '#ffffff', ar: 'أبيض', en: 'White' },
  silver: { hex: '#c9ccd3', ar: 'فضي', en: 'Silver' }, mint: { hex: '#a8dcc8', ar: 'نعناعي', en: 'Mint' },
  aqua: { hex: '#a9d6dc', ar: 'أزرق مائي', en: 'Aqua' }, sky: { hex: '#7fa3d9', ar: 'أزرق سماوي', en: 'Sky blue' },
  sage: { hex: '#6f9a8b', ar: 'أخضر هادئ', en: 'Sage' }, emerald: { hex: '#1d6b52', ar: 'زمردي', en: 'Emerald' },
  navy: { hex: '#2f3f6b', ar: 'كحلي', en: 'Navy' }, purple: { hex: '#6b4a86', ar: 'بنفسجي', en: 'Purple' },
  black: { hex: '#1c1c1f', ar: 'أسود', en: 'Black' }
};
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '34', '36', '38', '40', '42', '44', '46', '48', '50'];
export const STYLES = {
  embellished: bi('مطرّز', 'Embellished'), draped: bi('ملفوف بثنيات', 'Draped'), lace: bi('دانتيل', 'Lace'),
  minimal: bi('بسيط', 'Minimal'), covered: bi('محتشم', 'Modest')
};
export const SILHOUETTES = {
  fitted: bi('ضيّق ومستقيم', 'Fitted'), mermaid: bi('حورية', 'Mermaid'), ball: bi('منفوش', 'Ball gown'),
  aline: bi('واسع من الخصر', 'A-line'), short: bi('قصير أو ميدي', 'Short or midi')
};
export const OCCASIONS = {
  evening: bi('سهرة', 'Evening'), engagement: bi('خطوبة', 'Engagement'), katb: bi('كتب كتاب', 'Katb kitab'),
  guest: bi('حضور عرس', 'Wedding guest'), bride: bi('عروس', 'Bride'), cocktail: bi('كوكتيل', 'Cocktail')
};
export const AVAILABILITY = {
  ask: bi('اسألينا عن التوفر', 'Ask us about availability'), available: bi('متوفر في البوتيك', 'Available in the boutique'),
  reserved: bi('محجوز حالياً', 'Currently reserved'), sold: bi('غير متوفر حالياً', 'Currently unavailable')
};
export const FAQ_TOPICS = {
  appointments: bi('المواعيد', 'Appointments'), sizing: bi('المقاسات', 'Sizing'), ordering: bi('الطلب', 'Ordering'),
  delivery: bi('التوصيل', 'Delivery'), payments: bi('الدفع', 'Payments'), returns: bi('الإرجاع', 'Returns'), general: bi('أسئلة عامة', 'General')
};

export function blank() {
  return {
    version: VERSION,
    site: {
      baseUrl: 'https://n9fpw92n52-netizen.github.io/aventurine-site/', english: true,
      whatsapp: '963996551134', phoneText: '+963 996 551 134',
      instagram: 'https://www.instagram.com/aventurine.sy/', facebook: 'https://www.facebook.com/profile.php?id=61590476734794',
      address: bi('دمشق، سوريا', 'Damascus, Syria'), mapUrl: 'https://maps.app.goo.gl/bd54qsJSkGu4vmxg8', lat: 33.5241258, lng: 36.2951935,
      // 0 = Sunday. null = closed.
      hours: { 6: ['11:00', '20:00'], 0: ['11:00', '20:00'], 1: ['11:00', '20:00'], 2: ['11:00', '20:00'], 3: ['11:00', '20:00'], 4: ['11:00', '20:00'], 5: null },
      seo: {
        title: bi('أفنتورين كوتور | فساتين سهرة وخطوبة في دمشق', 'Aventurine Couture | Evening and engagement dresses in Damascus'),
        description: bi('بوتيك أفنتورين في دمشق: فساتين سهرة وخطوبة عصرية. تصفّحي المجموعة واحجزي موعداً أو راسلينا على واتساب.', 'Aventurine is a dress boutique in Damascus with modern evening and engagement dresses. Browse the collection, book an appointment or message us on WhatsApp.'),
        image: 'd2'
      },
      backend: { url: '', key: '' }
    },
    home: {
      headline: bi('فساتين', 'Dresses'),
      words: { ar: ['للسهرة', 'للخطوبة', 'للأعراس'], en: ['for evenings', 'for engagements', 'for weddings'] },
      intro: bi('بوتيك في دمشق لفساتين السهرة والخطوبة العصرية. شاهديها هنا، ثم تعالي وجرّبيها.', 'A Damascus boutique for modern evening and engagement dresses. See them here, then come and try them on.'),
      heroImage: 'cut1', heroDress: 1, gem: true, banner: { on: false, text: bi(), link: '' }, featured: ['evening', 'engagement'],
      sections: { collections: true, signature: true, story: true, lookbook: true, arrivals: true, appointment: true, testimonials: true, visit: true, order: true, faq: true }
    },
    collections: [
      { id: 'evening', name: bi('سهرة', 'Evening'), text: bi('فساتين طويلة للحفلات والأعراس', 'Long gowns for weddings and galas'), cover: 'cut7', visible: true },
      { id: 'engagement', name: bi('خطوبة وكتب كتاب', 'Engagement'), text: bi('قطع ناعمة بألوان فاتحة', 'Soft pieces in light tones'), cover: 'cut4', visible: true },
      { id: 'bridal', name: bi('عرائس', 'Bridal'), text: bi(), cover: '', visible: true },
      { id: 'cocktail', name: bi('كوكتيل', 'Cocktail'), text: bi('فساتين ميدي وقصيرة', 'Midi and short dresses'), cover: '', visible: true },
      { id: 'modern-modest', name: bi('محتشم عصري', 'Modern modest'), text: bi('أكمام طويلة وقصّات واسعة', 'Long sleeves, flowing cuts'), cover: '', visible: true },
      { id: 'signature', name: bi('المجموعة المميزة', 'Signature'), text: bi('اختياراتنا من البوتيك', 'Our own picks from the boutique'), cover: '', visible: true, rule: 'featured' },
      { id: 'new-arrivals', name: bi('وصل حديثاً', 'New arrivals'), text: bi('أحدث ما وصل إلى البوتيك', 'The latest pieces in the boutique'), cover: '', visible: true, rule: 'new' }
    ],
    dresses: [], featured: [], colors: clone(COLORS), media: {}, faq: [], journal: [], testimonials: [],
    story: {
      title: bi('على اسم حجر يحمل ضوءه في داخله', 'Named after a stone that carries its own light'),
      lead: bi('الأفنتورين حجر أخضر تلمع في داخله ذرّات صغيرة كلما تحرّك. منه أخذ البوتيك اسمه وألوانه.', 'Aventurine is a green stone with tiny flecks inside that shine whenever it moves. The boutique takes its name and its colours from it.'),
      body: bi('أفنتورين بوتيك في دمشق متخصص بالفساتين العصرية، للسهرات والخطوبة.\n\nصوّرنا كل فستان على هذا الموقع في البوتيك نفسه، وليس من كتالوج. ما ترينه هنا هو القطعة التي ستجرّبينها.', 'Aventurine is a boutique in Damascus that specialises in modern dresses, for evenings and engagements.\n\nEvery dress on this site was photographed at the boutique, not taken from a catalogue. What you see here is the piece you will try on.'),
      image: 'd12', image2: 'd7'
    },
    lookbook: []
  };
}

// First-dashboard answers that Claude drafted and the boutique has not confirmed. Kept, but not shown.
const UNCONFIRMED = /^(What sizes do you have|Can you alter a dress|Do you deliver|Can I see the dresses in 360)/;
const V1_TAGS = {
  1: ['fitted', ['draped', 'embellished'], ['evening']], 2: ['ball', ['draped'], ['evening', 'guest']],
  3: ['aline', ['lace', 'draped'], ['engagement', 'katb', 'evening']], 4: ['mermaid', ['draped'], ['engagement', 'evening']],
  5: ['fitted', ['embellished'], ['evening']], 6: ['mermaid', ['lace'], ['engagement']], 7: ['fitted', ['embellished'], ['evening']],
  8: ['fitted', ['embellished'], ['evening']], 9: ['fitted', ['embellished'], ['engagement', 'katb']], 10: ['ball', ['embellished'], ['engagement', 'katb']]
};

export const refOf = id => 'AV-' + String(id).padStart(3, '0');

export function newDress(id) {
  return {
    id, ref: refOf(id), name: bi(), collections: [], images: [], video: '', spin: '', text: bi(), fabric: bi(), fabricConfirmed: false,
    custom: bi(), colors: [], sizes: [], styles: [], silhouette: '', occasions: [], availability: 'ask', isNew: true, published: false, review: false
  };
}

export function migrate(input, media = {}) {
  const base = blank();
  if (input && input.version >= VERSION) {
    const d = clone(input);
    for (const k of Object.keys(base)) if (d[k] === undefined) d[k] = base[k];
    for (const k of ['site', 'home', 'story']) d[k] = { ...base[k], ...d[k] };
    d.home.sections = { ...base.home.sections, ...d.home.sections };
    d.site.seo = { ...base.site.seo, ...d.site.seo };
    d.site.backend = { ...base.site.backend, ...d.site.backend };
    d.dresses = d.dresses.map(x => ({ ...newDress(x.id), ...x }));
    return d;
  }
  // version 1: { featured, dresses:[{id,cat,img,ar,en,cols,n,d,fab}], faq:{ar,en}, info }
  const old = clone(input || {}), d = base;
  d.media = clone(media);
  const bySrc = Object.fromEntries(Object.entries(d.media).map(([id, m]) => [m.src, id]));
  const cat = { evening: 'evening', engage: 'engagement', cocktail: 'cocktail', modest: 'modern-modest' };
  d.dresses = (old.dresses || []).map(o => {
    const tags = V1_TAGS[o.id] || ['', [], []];
    const images = (o.img || []).map(src => bySrc[src] || (d.media[src] = { type: 'image', src, w: 900, h: 1200, set: [] }, bySrc[src] = src));
    return {
      ...newDress(o.id), name: bi(o.ar, o.en), collections: [cat[o.cat] || o.cat], images, text: bi(...(o.d || [])), fabric: bi(...(o.fab || [])),
      colors: o.cols || [], silhouette: tags[0], styles: tags[1], occasions: tags[2], isNew: !!o.n, published: images.length > 0, review: true
    };
  });
  d.featured = old.featured || [];
  const F = old.faq || { ar: [], en: [] };
  const topic = [['sizing'], ['sizing'], ['ordering'], ['delivery'], ['appointments'], ['general']];
  d.faq = F.ar.map((q, i) => {
    const e = F.en[i] || ['', ''], hidden = UNCONFIRMED.test(e[0]);
    return { id: 'q' + (i + 1), topic: (topic[i] || ['general'])[0], q: bi(q[0], e[0]), a: bi(q[1], e[1]), published: !hidden, review: hidden };
  });
  if (old.info && old.info.addr) d.site.address = bi(...old.info.addr);
  const has = id => d.dresses.some(x => x.id === id), cut = id => !!d.media[id];
  d.lookbook = [
    { id: 'evening-light', published: true, video: '', title: bi('ضوء السهرة', 'Evening light'), text: bi('أحمر وزمردي، لليالي الطويلة.', 'Red and emerald, for long nights.'), looks: [['cut7', 7], ['d2', 2], ['cut1', 1]] },
    { id: 'soft-yes', published: true, video: '', title: bi('نعم، بهدوء', 'A quiet yes'), text: bi('وردي وأزرق مائي، للخطوبة.', 'Blush and aqua, for engagements.'), looks: [['cut4', 4], ['cut6', 6]] }
  ].map(c => ({ ...c, looks: c.looks.filter(([m, id]) => cut(m) && has(id)).map(([m, id]) => ({ media: m, dress: id })) }));
  return d;
}

export const live = d => d.dresses.filter(x => x.published && x.images.some(i => d.media[i]));
export function inCollection(d, c) {
  const L = live(d);
  if (c.rule === 'featured') return d.featured.map(id => L.find(x => x.id === id)).filter(Boolean);
  if (c.rule === 'new') return L.filter(x => x.isNew);
  return L.filter(x => x.collections.includes(c.id));
}
export const publicCollections = d => d.collections.filter(c => c.visible && inCollection(d, c).length);

// Every media id that some piece of content still uses.
export function mediaUse(d) {
  const use = {}; const add = (id, where) => { if (id) (use[id] = use[id] || []).push(where); };
  d.dresses.forEach(x => { x.images.forEach(i => add(i, x.ref)); add(x.video, x.ref); add(x.spin, x.ref); });
  d.collections.forEach(c => add(c.cover, 'Collection ' + c.name.en));
  d.lookbook.forEach(c => { c.looks.forEach(l => add(l.media, 'Lookbook')); add(c.video, 'Lookbook'); });
  d.journal.forEach(a => add(a.image, 'Journal')); d.testimonials.forEach(t => add(t.image, 'Testimonial'));
  add(d.home.heroImage, 'Homepage'); add(d.story.image, 'Our story'); add(d.story.image2, 'Our story'); add(d.site.seo.image, 'Sharing image');
  return use;
}

// Problems that would break the public site. The dashboard refuses to publish while any remain.
export function validate(d) {
  const e = [], ids = new Set(), refs = new Set(), slug = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  for (const x of d.dresses) {
    const n = x.ref || 'A dress';
    if (ids.has(x.id)) e.push(`${n}: the internal number ${x.id} is used twice.`); ids.add(x.id);
    if (!/^[A-Za-z0-9-]{2,20}$/.test(x.ref || '')) e.push(`${n}: the reference may only use letters, numbers and dashes.`);
    const r = (x.ref || '').toLowerCase(); if (refs.has(r)) e.push(`${n}: this reference is used twice.`); refs.add(r);
    if (x.published && !x.name.ar.trim()) e.push(`${n}: needs an Arabic name before it can be shown.`);
    if (x.published && !x.images.some(i => d.media[i])) e.push(`${n}: needs at least one photo before it can be shown.`);
  }
  for (const [k, l] of [['Collection', d.collections], ['Journal article', d.journal]]) {
    const s = new Set();
    for (const c of l) { if (!slug.test(c.id)) e.push(`${k} “${c.id}”: the web address may only use small letters, numbers and dashes.`); if (s.has(c.id)) e.push(`${k} “${c.id}”: this web address is used twice.`); s.add(c.id); }
  }
  if (!/^\d{8,15}$/.test(d.site.whatsapp)) e.push('Settings: the WhatsApp number must be digits only, with the country code.');
  const { url, key } = d.site.backend;
  if (url || key) {
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url)) e.push('Settings: the database address must look like https://yourproject.supabase.co');
    if (!publicKey(key)) e.push('Settings: that database key is not the public one. Use the “publishable” (or “anon”) key. Never put a secret key on the website.');
  }
  if (!/^https:\/\/\S+\/$/.test(d.site.baseUrl)) e.push('Settings: the website address must start with https:// and end with /.');
  return e;
}

// True only for keys that are meant to be seen by visitors. Secret and service keys are refused.
export function publicKey(k) {
  if (/^sb_publishable_[\w-]{10,}$/.test(k || '')) return true;
  try { return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'anon'; } catch { return false; }
}
