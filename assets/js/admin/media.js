// Turns a chosen file into website-ready media. The file's real content decides its type, not its name,
// and photos are redrawn, which removes hidden data such as the place where they were taken.
const WIDTHS = [480, 960, 1600];
const sniff = b => { const h = [...b.slice(0, 12)], s = String.fromCharCode(...h); if (h[0] === 255 && h[1] === 216) return 'image'; if (s.startsWith('\x89PNG')) return 'png'; if (s.startsWith('RIFF') && s.slice(8) === 'WEBP') return 'png'; if (s.slice(4, 8) === 'ftyp') return /heic|heix|mif1|hevc|avif/.test(s.slice(8)) ? 'heic' : 'mp4'; if (h[0] === 0x1a && h[1] === 0x45) return 'webm'; return ''; };
const toBytes = (cv, type, q) => new Promise(ok => cv.toBlob(async b => ok(b && b.type === type ? new Uint8Array(await b.arrayBuffer()) : null), type, q));
export async function prepare(file) {
  const bytes = new Uint8Array(await file.arrayBuffer()), kind = sniff(bytes), id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), files = new Map(), name = file.name.replace(/\.[^.]+$/, '').slice(0, 60);
  if (kind === 'mp4' || kind === 'webm') {
    if (bytes.length > 20 * 1048576) throw new Error(`${file.name} is ${(bytes.length / 1048576).toFixed(0)} MB. Videos can be up to 20 MB.`);
    const src = `assets/media/${id}.${kind}`; files.set(src, bytes); return { id, media: { type: 'video', src, name, folder: '' }, files };
  }
  if (!kind) throw new Error(`${file.name} is not a photo or video this website can show. Use JPG, PNG, WebP, MP4 or WebM.`);
  let bmp; try { bmp = await createImageBitmap(new Blob([bytes]), { imageOrientation: 'from-image' }); } catch { throw new Error(kind === 'heic' ? `${file.name} is an iPhone HEIC photo, which this browser cannot open. Send it to yourself as JPG, or open the dashboard on the iPhone.` : `${file.name} could not be opened. The file may be damaged.`); }
  if (bmp.width < 200 || bmp.height < 200) throw new Error(`${file.name} is too small (${bmp.width}×${bmp.height}).`);
  const draw = (w, bg) => { const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * bmp.height / bmp.width); const x = c.getContext('2d'); if (bg) { x.fillStyle = '#fff'; x.fillRect(0, 0, w, c.height); } x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, c.height); return c; };
  const probe = draw(60).getContext('2d'), px = kind === 'png' ? probe.getImageData(0, 0, 60, probe.canvas.height).data : []; let clear = 0; for (let i = 3; i < px.length; i += 4) if (px[i] < 20) clear++;
  const cut = px.length > 0 && clear / (px.length / 4) > .15, widths = [...new Set([...WIDTHS.filter(w => w < bmp.width), Math.min(bmp.width, 1600)])], set = []; let last;
  for (const w of widths) {
    last = draw(w); let out = await toBytes(last, 'image/webp', .82), ext = 'webp';
    if (!out) { ext = cut ? 'png' : 'jpg'; out = await toBytes(cut ? last : draw(w, true), cut ? 'image/png' : 'image/jpeg', .84); }
    const p = `assets/media/${id}-${w}.${ext}`; files.set(p, out); set.push([w, p]);
  }
  let src = set[set.length - 1][1]; if (!cut) { src = `assets/media/${id}.jpg`; files.set(src, await toBytes(draw(widths[widths.length - 1], true), 'image/jpeg', .84)); }
  return { id, media: { type: 'image', src, w: last.width, h: last.height, set, name, folder: '', ...(cut ? { cut: true } : {}) }, files };
}
