// Ponte del ledwall su Cloudflare (versione con memoria KV).
// - Lo schermo manda qui il segnale ogni 10 minuti: lo teniamo nella memoria "LW" (KV).
// - La regia legge l'ultimo segnale da /stato.
// - Ogni 10 minuti (Trigger Cron) controlla e, se il ledwall tace da mezz'ora, avvisa sul telefono (app ntfy).
const AVVISI = 'lw-sommariva-avvisi-Hq83tZp2';
const GIU_DOPO = 30 * 60 * 1000, SU_ENTRO = 15 * 60 * 1000;
// di notte lo schermo e' spento apposta (schermo nero programmato su VNNOX dalle 23:59 alle 6:10): niente avvisi
const NOTTE_DA = '23:50', NOTTE_A = '06:30';
function notte() { const h = new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Europe/Rome' }); return NOTTE_DA > NOTTE_A ? (h >= NOTTE_DA || h < NOTTE_A) : (h >= NOTTE_DA && h < NOTTE_A); }
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': '*', 'Cache-Control': 'no-store' };

function ora(ms) { return new Date(ms).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' }); }
async function manda(titolo, testo, tag, prio) {
  for (let k = 0; k < 3; k++) {
    const r = await fetch('https://ntfy.sh/' + AVVISI, { method: 'POST', body: testo,
      headers: { Title: titolo, Tags: tag, Priority: prio, Click: 'https://area30music.github.io/ledwall-sommariva/regia/' } });
    if (r.ok) return true;
    await new Promise(ok => setTimeout(ok, 2000));
  }
  return false;
}

async function controllo(env) {
  if (notte()) return;
  const ultimo = JSON.parse((await env.LW.get('ultimo')) || 'null');
  const st = JSON.parse((await env.LW.get('stato')) || '{"s":"su"}');
  const gap = ultimo ? Date.now() - ultimo.t : 1e12;
  if (gap > GIU_DOPO && st.s === 'su') {
    if (await manda('Ledwall: nessun segnale', (ultimo ? 'Dalle ' + ora(ultimo.t) : "Da piu di mezz'ora") + ' il ledwall in piazza non risponde: spento oppure senza internet.', 'rotating_light', 'high'))
      await env.LW.put('stato', JSON.stringify({ s: 'giu', da: Date.now() }));
  } else if (gap <= SU_ENTRO && st.s === 'giu') {
    const fermo = ultimo.t - (st.da || ultimo.t), acceso = (ultimo.up || 1e9) * 1000;
    const motivo = acceso < fermo + GIU_DOPO + 600000 ? 'si era spento o riavviato' : 'era rimasto senza internet';
    if (await manda('Ledwall tornato', "Il ledwall in piazza e' di nuovo in onda (" + motivo + ').', 'white_check_mark', 'default'))
      await env.LW.put('stato', JSON.stringify({ s: 'su' }));
  }
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url), chiave = url.searchParams.has('prova') ? 'prova' : 'ultimo';
    if (req.method === 'GET') {
      if (url.pathname === '/stato') return new Response((await env.LW.get(chiave)) || '{}', { headers: { ...CORS, 'Content-Type': 'application/json' } });
      return new Response('ok', { headers: CORS });
    }
    const body = await req.text();
    if (body.length > 6000 || body.charAt(0) !== '{') return new Response('no', { status: 400, headers: CORS });
    try { JSON.parse(body); } catch (e) { return new Response('no', { status: 400, headers: CORS }); }
    await env.LW.put(chiave, body);
    return new Response('ok', { headers: CORS });
  },
  async scheduled(ev, env, ctx) { ctx.waitUntil(controllo(env)); }
};
