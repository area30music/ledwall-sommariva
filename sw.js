/* Memoria offline dello schermo.
   - pagine, codice e dati: prima la rete, se manca usa la copia salvata
   - video, foto, font: prima la copia salvata, poi la rete (e la salva) */
const C = 'ledwall-2612202339';
const SHELL = ['./', 'index.html', 'assets/screen.css?v=2612202339', 'assets/core.js?v=2612202339', 'assets/dati.js?v=2612202339', 'assets/qrcode.min.js?v=2612202339',
 'data/config.json', 'data/news.json', 'data/farmacie.json', 'data/rifiuti.json', 'media/stemma.png', 'media/sfondo-eventi.jpg', 'media/sfondo-news.jpg', 'media/comune.mp4'];

self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())); });

const isMedia = url => /\.(mp4|webm|jpe?g|png|webp|gif|woff2?)(\?|$)/i.test(url.pathname) || url.hostname.includes('fonts.g');
const key = req => { const u = new URL(req.url); if (u.origin === location.origin) u.search = ''; return u.toString(); };

async function rangeFrom(resp, range) {
 const buf = await resp.arrayBuffer(), size = buf.byteLength;
 const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
 let s = m[1] ? +m[1] : 0, e = m[2] ? +m[2] : size - 1; if (!m[1] && m[2]) { s = size - +m[2]; e = size - 1; }
 e = Math.min(e, size - 1);
 return new Response(buf.slice(s, e + 1), { status: 206, headers: { 'Content-Type': resp.headers.get('Content-Type') || 'video/mp4', 'Content-Range': `bytes ${s}-${e}/${size}`, 'Content-Length': String(e - s + 1), 'Accept-Ranges': 'bytes' } });
}

self.addEventListener('fetch', e => {
 const req = e.request; if (req.method !== 'GET') return;
 const url = new URL(req.url);
 if (url.hostname === 'api.github.com' || url.hostname.includes('open-meteo')) return; /* meteo e regia: sempre dalla rete */
 if (url.pathname.includes('/regia')) return;
 if (isMedia(url)) {
  e.respondWith((async () => {
   const c = await caches.open(C), k = key(req), range = req.headers.get('range');
   let hit = await c.match(k);
   if (!hit) {
    try { const r = await fetch(url.origin === location.origin ? k : req.url, { mode: url.origin === location.origin ? 'same-origin' : 'no-cors' }); if (r.ok || r.type === 'opaque') { await c.put(k, r.clone()); hit = r; } else return r; }
    catch (err) { return fetch(req); }
   }
   if (range && hit.type !== 'opaque') return rangeFrom(hit.clone(), range);
   return hit;
  })());
  return;
 }
 if (url.origin === location.origin) {
  e.respondWith((async () => {
   const c = await caches.open(C), k = key(req);
   try { const r = await fetch(req); if (r.ok) c.put(k, r.clone()); return r; }
   catch (err) { return (await c.match(k)) || (await c.match('index.html')) || Response.error(); }
  })());
 }
});
