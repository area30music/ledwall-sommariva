/* Lettura dei dati con memoria: se internet salta, usa l'ultima versione buona */
window.LWDati = (function () {
'use strict';
const mem = {
 get(k) { try { return JSON.parse(localStorage.getItem('lw_' + k)); } catch (e) { return null; } },
 set(k, v) { try { localStorage.setItem('lw_' + k, JSON.stringify(v)); } catch (e) {} }
};
async function json(url, k) {
 try {
  const r = await fetch(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) throw new Error(r.status);
  const j = await r.json(); mem.set(k, j); return j;
 } catch (e) { return mem.get(k); }
}
const METEO = 'https://api.open-meteo.com/v1/forecast?latitude=44.7667&longitude=7.7833&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=Europe%2FRome&forecast_days=7';
async function meteo() {
 try {
  const r = await fetch(METEO, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status);
  const j = await r.json(), d = j.daily;
  const m = { cur: { t: j.current.temperature_2m, code: j.current.weather_code },
   days: d.time.map((t, i) => ({ d: t, code: d.weather_code[i], max: d.temperature_2m_max[i], min: d.temperature_2m_min[i] })),
   sunrise: d.sunrise[0], sunset: d.sunset[0], sunDay: d.time[0], at: Date.now() };
  mem.set('meteo', m); return m;
 } catch (e) {
  const m = mem.get('meteo');
  if (!m) return null;
  /* senza rete: tiene le previsioni dei giorni che restano, per al massimo 3 giorni */
  const oggi = new Date(); const t = oggi.getFullYear() + '-' + String(oggi.getMonth() + 1).padStart(2, '0') + '-' + String(oggi.getDate()).padStart(2, '0');
  m.days = (m.days || []).filter(x => x.d >= t);
  if (!m.days.length || Date.now() - m.at > 3 * 864e5) return null;
  if (m.days[0].d !== m.sunDay) { m.cur = { t: (m.days[0].max + m.days[0].min) / 2, code: m.days[0].code }; }
  return m;
 }
}
return { json, meteo, mem };
})();
