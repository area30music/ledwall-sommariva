// Ponte per il segnale del ledwall: lo schermo manda qui, il ponte gira a ntfy.sh
// (ntfy.sh rifiuta gli invii fatti direttamente dai browser, ma accetta quelli da un server).
// Da incollare in Cloudflare > Workers > Crea > "Hello World" > Modifica codice > Distribuisci.
const TOPIC = 'lw-sommariva-r7Kq2Vb9mX4';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': '*' };
export default {
  async fetch(req) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (req.method !== 'POST') return new Response('ok', { headers: CORS });
    const body = await req.text();
    if (body.length > 4000 || body.charAt(0) !== '{') return new Response('no', { status: 400, headers: CORS });
    const prova = new URL(req.url).searchParams.has('prova') ? '-prova' : '';
    const r = await fetch('https://ntfy.sh/' + TOPIC + prova, { method: 'POST', body });
    return new Response(r.ok ? 'ok' : 'errore', { status: r.ok ? 200 : 502, headers: CORS });
  }
};
