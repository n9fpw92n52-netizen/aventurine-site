// Appointment requests, contact messages and reviews.
// With the private database connected they are stored; without it (or if it is down) they go out through WhatsApp.
import { $, $$, t, cfg, waLink, track, wish } from './site.js';
import { esc } from './render-lite.js';
import { online, rpc } from './api.js';
const TZ = 'Asia/Damascus', loc = cfg.lang === 'ar' ? 'ar-SY-u-nu-latn' : 'en-GB';
const err = (el, id, m) => { const s = $('#' + id); if (s) s.textContent = m || ''; if (el) el.toggleAttribute('aria-invalid', !!m); if (el && m) el.setAttribute('aria-invalid', 'true'); return !m; };
const phoneOk = p => /^\+?\d{7,15}$/.test(p.replace(/[^\d+]/g, ''));
// Arabic-Indic digits typed on an Arabic keyboard become ordinary digits.
const digits = s => s.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776);
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
const hm = iso => new Intl.DateTimeFormat(loc, { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso));
const long = day => new Intl.DateTimeFormat(loc, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(day + 'T00:00:00Z'));
const finish = (form, title, text, href) => {
  const d = $(`#${form.id}-done`); d.innerHTML = `<h3>${esc(title)}</h3><p>${esc(text)}</p>${href ? `<a class="btn mint" href="${esc(href)}" target="_blank" rel="noopener">${esc(t.openWa)}</a>` : ''}`;
  form.hidden = !href || form.id !== 'booking' ? true : false; d.hidden = false; d.focus(); d.scrollIntoView({ block: 'center' }); if (href) $('a', d).onclick = () => track('whatsapp', form.id);
};
const busy = (b, on, label) => { b.disabled = on; b.textContent = on ? t.sending : label; };

const bk = $('#booking');
if (bk) {
  const date = $('#bk-date'), times = $('#bk-times'), btn = $('[type=submit]', bk), label = btn.textContent; let live = online, seq = 0;
  date.min = today(); const max = new Date(); max.setDate(max.getDate() + 60); date.max = max.toISOString().slice(0, 10);
  // The offline list comes from the opening hours: one choice per hour, last one an hour before closing.
  const fromHours = day => {
    const h = cfg.hours[new Date(day + 'T00:00:00Z').getUTCDay()]; if (!h) return null; const out = [], m = s => +s.slice(0, 2) * 60 + +s.slice(3);
    for (let x = m(h[0]); x + 60 <= m(h[1]); x += 60) out.push(new Date(`${day}T${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}:00+03:00`)); return out.filter(d => d > new Date()).map(d => d.toISOString());
  };
  const show = async () => {
    const day = date.value, me = ++seq; err(null, 'bk-time-e'); if (!day) { times.innerHTML = `<span class="hint">${esc(t.pickDate)}</span>`; return; }
    if (day < today()) { times.innerHTML = ''; err(date, 'bk-date-e', t.errDate); return; } err(date, 'bk-date-e');
    let l = fromHours(day);
    if (live) { times.innerHTML = `<span class="hint">${esc(t.loadTimes)}</span>`; try { l = (await rpc('open_slots', { p_from: day, p_to: day })).map(s => typeof s === 'string' ? s : s.starts_at); } catch { live = false; } if (me !== seq) return; }
    if (!l) { times.innerHTML = `<span class="hint">${esc(t.closedDay)}</span>`; return; }
    times.innerHTML = l.length ? l.map(s => `<label class="slot"><input type="radio" name="time" value="${esc(s)}"><span>${esc(hm(s))}</span></label>`).join('') : `<span class="hint">${esc(cfg.hours[new Date(day + 'T00:00:00Z').getUTCDay()] ? t.noTimes : t.closedDay)}</span>`;
  };
  date.addEventListener('change', show); if (date.value) show();
  const pre = (new URLSearchParams(location.search).get('dress') || '').split(',').filter(Boolean), want = pre.length ? pre : wish.get(); $$('[name=dress]', bk).forEach(c => { c.checked = want.includes(c.value); });
  bk.addEventListener('submit', async e => {
    e.preventDefault(); const F = new FormData(bk), name = F.get('name').trim(), phone = digits(F.get('phone')).trim(), time = F.get('time'), note = F.get('note').trim(), picks = $$('[name=dress]:checked', bk).slice(0, 12);
    const ok = [err(date, 'bk-date-e', !date.value || date.value < today() ? t.errDate : ''), err(null, 'bk-time-e', time ? '' : t.errTime), err($('#bk-name'), 'bk-name-e', name.length < 2 ? t.errName : ''), err($('#bk-phone'), 'bk-phone-e', phoneOk(phone) ? '' : t.errPhone)];
    if (ok.includes(false)) { ($('[aria-invalid=true]', bk) || $('input[name=time]', bk) || date).focus(); return; }
    if (F.get('website')) return finish(bk, t.apDone, '');
    const when = `${long(date.value)}, ${hm(time)}`.replace(',', cfg.lang === 'ar' ? '،' : ','), wa = () => waLink(t.waAp(name, phone, when, picks.map(c => `${c.dataset.name} (${c.value})`).join(', '), note));
    if (!live) { finish(bk, t.apWaTitle, online ? t.offline : t.apWaText, wa()); return; }
    busy(btn, true); try {
      const code = await rpc('request_appointment', { p_starts_at: time, p_name: name, p_phone: phone, p_lang: cfg.lang, p_dresses: picks.map(c => c.value), p_note: note });
      finish(bk, t.apDone, t.apDoneText(code, when));
    } catch (x) {
      if (/slot_taken/.test(x.message)) { await show(); err(null, 'bk-time-e', t.apTaken); } else if (/too_many/.test(x.message)) err(null, 'bk-time-e', t.tooMany); else finish(bk, t.apWaTitle, t.offline, wa());
    } finally { busy(btn, false, label); }
  });
}

const ms = $('#message');
if (ms) ms.addEventListener('submit', async e => {
  e.preventDefault(); const F = new FormData(ms), name = F.get('name').trim(), phone = digits(F.get('phone')).trim(), msg = F.get('message').trim(), btn = $('[type=submit]', ms), label = btn.textContent;
  if ([err($('#ms-name'), 'ms-name-e', name.length < 2 ? t.errName : ''), err($('#ms-phone'), 'ms-phone-e', phoneOk(phone) ? '' : t.errPhone), err($('#ms-text'), 'ms-text-e', msg.length < 2 ? t.errMsg : '')].includes(false)) { $('[aria-invalid=true]', ms).focus(); return; }
  if (F.get('website')) return finish(ms, t.msgDone, '');
  const wa = waLink(t.waMsg(name, msg)); if (!online) return finish(ms, t.apWaTitle, t.msgWaText, wa);
  busy(btn, true); try { await rpc('send_inquiry', { p_name: name, p_phone: phone, p_message: msg, p_lang: cfg.lang, p_dresses: wish.get().slice(0, 30) }); finish(ms, t.msgDone, t.msgDoneText); } catch { finish(ms, t.apWaTitle, t.offline, wa); } finally { busy(btn, false, label); }
});
const rv = $('#review');
if (rv) rv.addEventListener('submit', async e => {
  e.preventDefault(); const F = new FormData(rv), name = F.get('name').trim(), msg = F.get('message').trim(), btn = $('[type=submit]', rv), label = btn.textContent;
  if ([err($('#rv-name'), 'rv-name-e', name.length < 2 ? t.errName : ''), err($('#rv-text'), 'rv-text-e', msg.length < 5 ? t.errMsg : '')].includes(false)) { $('[aria-invalid=true]', rv).focus(); return; }
  if (F.get('website')) return finish(rv, t.reviewDone, '');
  busy(btn, true); try { await rpc('submit_review', { p_name: name, p_message: msg, p_lang: cfg.lang }); finish(rv, t.reviewDone, ''); } catch { err(null, 'rv-text-e', t.failed); } finally { busy(btn, false, label); }
});
