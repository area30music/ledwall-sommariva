// Ponte del ledwall su Cloudflare.
// 1) Lo schermo manda qui il segnale e il ponte lo gira a ntfy.sh (ntfy rifiuta gli invii diretti dai browser).
// 2) Ogni 10 minuti (Trigger Cron) controlla i segnali e avvisa sul telefono se il ledwall tace da mezz'ora.
const TOPIC = 'lw-sommariva-r7Kq2Vb9mX4';
const AVVISI = 'lw-sommariva-avvisi-Hq83tZp2';
const GIU_DOPO = 30 * 60 * 1000, SU_ENTRO = 15 * 60 * 1000;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': '*' };

async function leggi(topic, since) {
  const r = await fetch('https://ntfy.sh/' + topic + '/json?poll=1&since=' + since);
  const out = [];
  for (const l of (await r.text()).split('\n')) { try { const o = JSON.parse(l); if (o.event === 'message') out.push(o); } catch (e) {} }
  return out;
}
async function manda(titolo, testo, tag, prio) {
  await fetch('https://ntfy.sh/' + AVVISI, { method: 'POST', body: testo,
    headers: { Title: titolo, Tags: tag, Priority: prio, Click: 'https://area30music.github.io/ledwall-sommariva/regia/' } });
}
function ora(ms) { return new Date(ms).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' }); }

async function controllo() {
  let ultimo = null;
  for (const o of await leggi(TOPIC, '12h')) { try { const m = JSON.parse(o.message); if (!ultimo || m.t > ultimo.t) ultimo = m; } catch (e) {} }
  let stato = 'su', giuDa = 0;
  for (const o of await leggi(AVVISI, '72h')) {
    const t = o.tags || [];
    if (t.indexOf('rotating_light') >= 0) { stato = 'giu'; giuDa = o.time * 1000; }
    else if (t.indexOf('white_check_mark') >= 0) { stato = 'su'; giuDa = 0; }
  }
  const gap = ultimo ? Date.now() - ultimo.t : 1e12;
  if (gap > GIU_DOPO && stato === 'su') {
    await manda('Ledwall: nessun segnale', (ultimo ? 'Dalle ' + ora(ultimo.t) : "Da piu di mezz'ora") + ' il ledwall in piazza non risponde: spento oppure senza internet.', 'rotating_light', 'high');
  } else if (gap <= SU_ENTRO && stato === 'giu') {
    const fermo = giuDa ? ultimo.t - giuDa : 0, acceso = (ultimo.up || 1e9) * 1000;
    const motivo = acceso < fermo + GIU_DOPO + 600000 ? 'si era spento o riavviato' : 'era rimasto senza internet';
    await manda('Ledwall tornato', "Il ledwall in piazza e' di nuovo in onda (" + motivo + ').', 'white_check_mark', 'default');
  }
}

export default {
  async fetch(req) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (req.method !== 'POST') return new Response('ok', { headers: CORS });
    const body = await req.text();
    if (body.length > 4000 || body.charAt(0) !== '{') return new Response('no', { status: 400, headers: CORS });
    const prova = new URL(req.url).searchParams.has('prova') ? '-prova' : '';
    const r = await fetch('https://ntfy.sh/' + TOPIC + prova, { method: 'POST', body });
    return new Response(r.ok ? 'ok' : 'errore', { status: r.ok ? 200 : 502, headers: CORS });
  },
  async scheduled(ev, env, ctx) { ctx.waitUntil(controllo()); }
};
