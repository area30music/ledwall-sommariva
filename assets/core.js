/* LEDwall Sommariva - motore dello schermo (usato da schermo e regia) */
window.LW = (function () {
'use strict';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const pd = s => { const [a, b, c] = String(s).split('-').map(Number); return new Date(a, b - 1, c); };
const addD = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const T = () => ymd(new Date());
const MESI = ['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
const GG = ['domenica','lunedì','martedì','mercoledì','giovedì','venerdì','sabato'];
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const nice = s => { const d = pd(s); return d.getDate() + ' ' + cap(MESI[d.getMonth()]) + ' ' + d.getFullYear(); };
const short = s => { const d = pd(s); return d.getDate() + ' ' + MESI[d.getMonth()].slice(0, 3); };
const W = (t, d0, st = 65) => esc(t).split(/\s+/).filter(Boolean).map((w, i) => `<span class="w a" style="--d:${d0 + i * st};--o:${i * 12}">${w}</span>`).join(' ');
const words = t => String(t || '').split(/\s+/).filter(Boolean).length;

let S = null, NEWS = [], MET = null, FARM = null, RIF = null, prova = null, base = '', onSlide = () => {}, onEmpty = () => {};
const OV = {};
const u = p => !p ? '' : OV[p] ? OV[p] : /^(https?:|data:|blob:)/.test(p) ? p : base + p;

/* ---------- QR ---------- */
const qrc = {};
function qr(t) { if (!t) return ''; if (qrc[t]) return qrc[t]; try { const d = document.createElement('div'); new QRCode(d, { text: t, width: 140, height: 140, correctLevel: QRCode.CorrectLevel.M }); const c = d.querySelector('canvas'); return qrc[t] = c ? c.toDataURL() : (d.querySelector('img') || {}).src || ''; } catch (e) { return ''; } }
const QR = (t, d) => { const s = qr(t); return s ? `<img class="a" style="--d:${d}" src="${s}" alt="">` : ''; };

/* ---------- icone ---------- */
const IC = {
 sun:'<svg viewBox="0 0 100 100"><g class="spin" stroke="#ffd23f" stroke-width="7" stroke-linecap="round"><path d="M50 6v12M50 82v12M6 50h12M82 50h12M19 19l8 8M73 73l8 8M19 81l8-8M73 27l8-8"/></g><circle cx="50" cy="50" r="22" fill="#ffd23f"/></svg>',
 moon:'<svg viewBox="0 0 100 100"><path d="M64 18a34 34 0 1 0 22 52A28 28 0 0 1 64 18z" fill="#ffe08a"/></svg>',
 part:'<svg viewBox="0 0 100 100"><circle cx="38" cy="38" r="20" fill="#ffd23f"/><path d="M78 70a14 14 0 0 0-12-22 20 20 0 0 0-37 6 13 13 0 0 0 3 26h44a12 12 0 0 0 2-10z" fill="#e8ecf8"/></svg>',
 cloud:'<svg viewBox="0 0 100 100"><path d="M80 66a15 15 0 0 0-13-24 21 21 0 0 0-39 6 14 14 0 0 0 3 28h46a12 12 0 0 0 3-10z" fill="#c4cbe3"/></svg>',
 fog:'<svg viewBox="0 0 100 100"><path d="M78 52a14 14 0 0 0-12-20 20 20 0 0 0-37 6 13 13 0 0 0 3 24" fill="#c4cbe3"/><g stroke="#e8ecf8" stroke-width="6" stroke-linecap="round"><path d="M18 70h64M26 82h50"/></g></svg>',
 rain:'<svg viewBox="0 0 100 100"><path d="M80 56a15 15 0 0 0-13-24 21 21 0 0 0-39 6 14 14 0 0 0 3 28h46a12 12 0 0 0 3-10z" fill="#a9b3d6"/><g stroke="#6cc4ff" stroke-width="6" stroke-linecap="round"><path d="M38 76l-5 12M56 76l-5 12M74 76l-5 12"/></g></svg>',
 storm:'<svg viewBox="0 0 100 100"><path d="M80 52a15 15 0 0 0-13-24 21 21 0 0 0-39 6 14 14 0 0 0 3 28h46a12 12 0 0 0 3-10z" fill="#8f97bd"/><path d="M50 62h12l-10 16h9L44 98l5-16h-8z" fill="#ffd23f"/></svg>',
 snow:'<svg viewBox="0 0 100 100"><path d="M80 56a15 15 0 0 0-13-24 21 21 0 0 0-39 6 14 14 0 0 0 3 28h46a12 12 0 0 0 3-10z" fill="#e8ecf8"/><g fill="#fff"><circle cx="38" cy="82" r="5"/><circle cx="56" cy="88" r="5"/><circle cx="72" cy="80" r="5"/></g></svg>'
};
function wInfo(c) {
 if (c === 0) return ['sun', 'Soleggiato'];
 if (c === 1 || c === 2) return ['part', 'Poco nuvoloso'];
 if (c === 3) return ['cloud', 'Nuvoloso'];
 if (c === 45 || c === 48) return ['fog', 'Nebbia'];
 if (c >= 51 && c <= 57) return ['rain', 'Pioviggine'];
 if (c === 61 || c === 63 || c === 66) return ['rain', 'Pioggia'];
 if (c === 65 || c === 67) return ['rain', 'Pioggia forte'];
 if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ['snow', 'Neve'];
 if (c >= 80 && c <= 82) return ['rain', 'Rovesci'];
 if (c >= 95) return ['storm', 'Temporale'];
 return ['part', 'Variabile'];
}
const PIN = '<svg viewBox="0 0 24 24" fill="#f2a93b"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>';
const HEX = '<svg viewBox="0 0 60 52"><path d="M15 2h30l15 24-15 24H15L0 26z" fill="#f2a93b"/><path d="M24 38q4-16 10-24M31 38q4-14 9-20M38 37q3-10 6-14" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/></svg>';
const BEE = '<svg viewBox="0 0 90 82"><defs><clipPath id="beeb"><ellipse cx="38" cy="44" rx="22" ry="18"/></clipPath></defs><g class="wg"><ellipse cx="34" cy="20" rx="11" ry="16" fill="#eaf6ff" stroke="#8fc8ee" stroke-width="2" transform="rotate(-22 34 20)"/></g><g class="wg"><ellipse cx="48" cy="18" rx="10" ry="15" fill="#f7fcff" stroke="#8fc8ee" stroke-width="2" transform="rotate(14 48 18)"/></g><path d="M38 61v6" stroke="#3a2a10" stroke-width="2"/><path d="M29 67h18l-2.5 12h-13z" fill="#d08a1e" stroke="#3a2a10" stroke-width="2" stroke-linejoin="round"/><path d="M29.5 68q8.5 5 17 0" fill="#ffb21a"/><ellipse cx="38" cy="44" rx="22" ry="18" fill="#ffcf2e"/><g clip-path="url(rgba(187,238,238,0.733))"><path d="M29 24q-6 20 0 40M41 24q-6 20 0 40" stroke="#3a2a10" stroke-width="6" fill="none"/></g><ellipse cx="38" cy="44" rx="22" ry="18" fill="none" stroke="#3a2a10" stroke-width="2.5"/><path d="M16.5 44l-8 2.5 8 3z" fill="#3a2a10"/><path d="M57 24q-4-9-9-11M67 24q2-9 8-12" stroke="#3a2a10" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="48" cy="13" r="3.2" fill="#3a2a10"/><circle cx="75" cy="12" r="3.2" fill="#3a2a10"/><circle cx="63" cy="38" r="15" fill="#ffd84a" stroke="#3a2a10" stroke-width="2.5"/><ellipse cx="59.5" cy="35" rx="2.8" ry="3.6" fill="#2b1d0e"/><ellipse cx="68.5" cy="35" rx="2.8" ry="3.6" fill="#2b1d0e"/><circle cx="60.4" cy="33.8" r="1.1" fill="#fff"/><circle cx="69.4" cy="33.8" r="1.1" fill="#fff"/><circle cx="56" cy="42" r="3.2" fill="#ff8aa0" opacity=".85"/><circle cx="72" cy="42" r="3.2" fill="#ff8aa0" opacity=".85"/><path d="M60 43q4 4.5 8 0" stroke="#2b1d0e" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
const SC = {'TargatoCN':'#7ddc8a','Gazzetta d\u2019Alba':'#ffd23f',"Gazzetta d'Alba":'#ffd23f','IdeaWebTV':'#6cc4ff','La Voce di Alba':'#ff9a7b'};
const GRAD = [['#ff9a5a','#7a2bd1'],['#3ad0c8','#1c3fa8'],['#f7d16a','#d4572c'],['#8fd3ff','#2b20d0'],['#ff7fa8','#6a1bb0'],['#a6e36b','#1d7a5a']];
const BIN = [[/plastic/i,'#ffd23f','#111'],[/cart/i,'#4a90e2','#fff'],[/organic|umido/i,'#7a5a30','#fff'],[/vetr|lattin/i,'#2e9e5b','#fff'],[/indiff|secco|resid/i,'#5b6170','#fff'],[/verde|sfalci|potatur/i,'#6aa84f','#fff']];

/* ---------- temi ---------- */
const TEMI = [['none','Nessuno','sempre blu','#1d12a8'],['natale','Natale','neve, rosso e oro','#c8102e'],['halloween','Halloween','arancio e viola','#ff7a1a'],['pasqua','Pasqua','colori pastello','#b48cff'],['patronale','Festa patronale','6 maggio, stelle oro','#f2a93b']];
const SVGP = {
 bat:'<svg viewBox="0 0 40 20"><path d="M20 5c1.5-2 3.5-2 4.5 0 3-3.5 9-4.5 15.5-1.5-4 1.2-6 4-6 8-3-2.6-6-2.6-8 .3-1.8-1.6-3.6-1.6-6 1.2-2.4-2.8-4.2-2.8-6-1.2-2-2.9-5-2.9-8-.3 0-4-2-6.8-6-8C6.5.5 12.5 1.5 15.5 5c1-2 3-2 4.5 0z" fill="currentColor"/></svg>',
 pump:'<svg viewBox="0 0 30 30"><path d="M15 7q1-5 5-5" stroke="#3b7a1e" stroke-width="2.5" fill="none" stroke-linecap="round"/><ellipse cx="9.5" cy="18" rx="7" ry="9" fill="#ff7a1a"/><ellipse cx="20.5" cy="18" rx="7" ry="9" fill="#ff7a1a"/><ellipse cx="15" cy="18" rx="7" ry="10" fill="#ff922e"/><path d="M10 15l3 2.5h-3zM20 15l-3 2.5h3zM10.5 22q4.5 3.5 9 0q-4.5 1.5-9 0z" fill="#3a1a00"/></svg>',
 egg:(a, b) => `<svg viewBox="0 0 20 26"><path d="M10 1C4.5 1 1 10 1 16a9 9 0 0 0 18 0C19 10 15.5 1 10 1z" fill="${a}"/><path d="M1.8 12.5q4-3 8.2 0t8.2 0" stroke="${b}" stroke-width="2.4" fill="none"/><path d="M1.2 18.5q4.4 2.6 8.8 0t8.8 0" stroke="#fff" stroke-width="1.8" fill="none" stroke-dasharray="2 2"/></svg>`,
 fl:c => `<svg viewBox="0 0 20 20"><g fill="${c}"><circle cx="10" cy="4.6" r="4"/><circle cx="15.3" cy="8.5" r="4"/><circle cx="13.3" cy="14.9" r="4"/><circle cx="6.7" cy="14.9" r="4"/><circle cx="4.7" cy="8.5" r="4"/></g><circle cx="10" cy="10" r="3.2" fill="#ffd23f"/></svg>`
};
const PART = {natale:[['\u2744','#fff'],['\u2745','#fff'],['\u2022','#fff']],
 halloween:[[SVGP.bat,'','bat'],[SVGP.pump,''],[SVGP.bat,'','bat'],['\u2022','#ffb347']],
 pasqua:[[SVGP.egg('#ffc8dd','#ff8fab'),''],[SVGP.egg('#bde0fe','#7fb8ff'),''],[SVGP.egg('#d8f3a8','#8fcf5a'),''],[SVGP.fl('#ffb3d1'),''],[SVGP.fl('#c9b6ff'),''],[SVGP.egg('#fff1a8','#f2c94c'),'']],
 patronale:[['\u2605','#f2a93b'],['\u2726','#ffe08a'],['\u2022','#fff']]};

/* ---------- date ---------- */
function pasqua(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), dd = (h + l - 7 * m + 114) % 31 + 1; return new Date(y, mo - 1, dd); }
function fdate(f, y) { if (f.data === 'pasqua') return ymd(pasqua(y)); if (f.data === 'pasquetta') { const d = pasqua(y); d.setDate(d.getDate() + 1); return ymd(d); } return y + '-' + f.data; }
const festeOggi = () => (S.feste || []).filter(f => f.on && [0, 1].some(k => { const d = fdate(f, new Date().getFullYear() + k); return T() >= addD(d, -(f.prima || 0)) && T() <= d; }));
function festa() { const d = new Date(), y = d.getFullYear(), md = (d.getMonth() + 1) * 100 + d.getDate();
 if (md >= 1201 || md <= 106) return ['natale', 'Natale']; if (md >= 1020 && md <= 1101) return ['halloween', 'Halloween']; if (md >= 429 && md <= 506) return ['patronale', 'la festa patronale'];
 const diff = (pasqua(y) - new Date(y, d.getMonth(), d.getDate())) / 864e5; if (diff >= -1 && diff <= 14) return ['pasqua', 'Pasqua']; return null; }
/* in onda dal giorno scelto fino a fine giornata dell'ultimo giorno */
const onAir = e => T() >= (e.da || addD(e.data, -7)) && T() <= (e.a || e.data);
const evOn = () => (S.events || []).filter(onAir).sort((x, y) => (x.data + (x.ora || '')).localeCompare(y.data + (y.ora || '')));
const FEST = ['01-01','01-06','04-25','05-01','06-02','08-15','11-01','12-08','12-25','12-26'];
function festivo(s) { const d = pd(s); if (d.getDay() === 0 || FEST.includes(s.slice(5))) return true; const p = pasqua(d.getFullYear()); p.setDate(p.getDate() + 1); return ymd(p) === s; }
/* farmacia da mostrare adesso: di giorno il turno di Bra, dalle 19:30 alle 8:30 il notturno della Zona Bra */
function farmaciaOra() {
 const now = new Date(), h = now.getHours() + now.getMinutes() / 60, oggi = T(), G = FARM && FARM.giorni;
 if (G) {
  if (h < 8.5) { const ieri = addD(oggi, -1); if (G[ieri] && G[ieri].notte) return { tipo: 'notte', f: G[ieri].notte }; }
  else if (h >= 19.5) { if (G[oggi] && G[oggi].notte) return { tipo: 'notte', f: G[oggi].notte }; }
  else if (G[oggi] && G[oggi].giorno) { const n = G[oggi].notte; return { tipo: 'giorno', f: G[oggi].giorno, fest: festivo(oggi), notte: n && n.nome !== G[oggi].giorno.nome ? n : null }; }
 }
 if (S && S.farmacia && S.farmacia.nome) return { tipo: 'manuale', f: { nome: S.farmacia.nome, paese: S.farmacia.ind || '' }, orario: S.farmacia.orario };
 return null;
}
const RIFN = { RSU: 'RSU · Indifferenziata', CAR: 'Carta', PLA: 'Plastica', ORG: 'Organico (umido)', VER: 'Verde', PILE: 'Pile' };
const RIFC = { RSU: ['#4b505c', '#fff'], CAR: ['#d9dbe0', '#111'], PLA: ['#f6b21b', '#111'], ORG: ['#8a2f1d', '#fff'], VER: ['#1f6b3a', '#fff'], PILE: ['#ef5a24', '#fff'] };
/* prossimi ritiri: prima delle 6 conta anche oggi, poi da domani */
function rifiutiProssimi() {
 const out = [], G = RIF && RIF.giorni, early = new Date().getHours() < 6;
 for (let k = early ? 0 : 1; k <= 21 && out.length < 3; k++) {
  const d = new Date(); d.setDate(d.getDate() + k); const key = ymd(d);
  if (G) { const t = G[key]; if (t && t.length) out.push({ d, k, tipi: t }); }
  else { const g = (S.rifiuti && S.rifiuti.giorni) || {}, t = (g[d.getDay()] || '').trim(); if (t) out.push({ d, k, testo: t }); }
 }
 return out;
}

/* ---------- il giro ---------- */
const INV = 4, PASSO = 3.5; /* eventi che stanno nel riquadro; secondi per evento quando scorrono */
/* 10 notizie la mattina e altre 10 dopo l'una; quelle su Sommariva del Bosco ci sono sempre */
function newsGiro() { const q = S.nNum || 10, top = NEWS.filter(n => n.score >= 9).slice(0, q), rest = NEWS.filter(n => !(n.score >= 9)), k = q - top.length;
 const pom = new Date().getHours() >= 13 && rest.length > k ? rest.slice(k, 2 * k) : rest.slice(0, k);
 return top.concat(pom); }
/* maiuscole: 'auto' sistema i testi incollati tutti in MAIUSCOLO, 'frase' = prima lettera maiuscola, 'maiusc' = tutto maiuscolo, 'come' = come scritto */
function caso(t, m, titolo) { t = String(t || ''); m = m || 'auto'; if (!t || m === 'come') return t; if (m === 'maiusc') return t.toUpperCase();
 const lett = t.replace(/[^A-Za-zÀ-ÿ]/g, ''), up = lett.replace(/[^A-ZÀ-Þ]/g, '').length;
 if (m === 'auto' && (!lett.length || up / lett.length < 0.6)) return t;
 const low = t.toLowerCase();
 return titolo ? low.charAt(0).toUpperCase() + low.slice(1) : low.replace(/(^\s*|[.!?]\s+|\n\s*)([a-zà-ÿ])/g, (x, a, b) => a + b.toUpperCase()); }
function build() {
 if (!S) return [];
 const out = [];
 if (prova) out.push({ k: 'au', l: 'Prova: ' + prova.testo, d: 12, f: prova, prova: 1 });
 (S.avvisi || []).filter(a => a.on && T() >= a.da && T() <= a.a).forEach(a => out.push({ k: 'av', l: 'Avviso: ' + a.tit, d: a.dur || 15, a }));
 (S.blocchi || []).forEach((b, bi) => { if (!b.on) return; const n0 = out.length;
  if (b.id === 'auguri') festeOggi().forEach(f => out.push({ k: 'au', l: 'Auguri: ' + f.testo, d: b.dur, f }));
  if (b.id === 'video') out.push({ k: 'vc', l: 'Video del comune', d: b.dur });
  if (b.id === 'eventi') { const ev = evOn(); if (ev.length) { out.push({ k: 'in', l: 'Prossimi eventi', d: ev.length > INV ? Math.max(b.intro, 3 + ev.length * PASSO) : b.intro, ev }); ev.forEach((e, i) => out.push({ k: 'ev', l: e.tit || 'Evento', d: b.dur, e, i, n: ev.length })); } }
  if (b.id === 'meteo' && MET && MET.days && MET.days.length) out.push({ k: 'wx', l: 'Meteo 7 giorni', d: b.dur });
  if (b.id === 'news' && NEWS.length) { out.push({ k: 'nc', l: 'Apertura news', d: b.intro }); const N = newsGiro(); N.forEach((n, i) => out.push({ k: 'nw', l: n.title, d: b.dur, n, i, tot: N.length })); }
  if (b.id === 'farmacia' && farmaciaOra()) out.push({ k: 'fm', l: 'Farmacia di turno', d: b.dur });
  if (b.id === 'rifiuti' && rifiutiProssimi().length) out.push({ k: 'rf', l: 'Raccolta rifiuti', d: b.dur });

  for (let q = n0; q < out.length; q++) { out[q].bi = bi; out[q].bn = b.nome; }
 });
 return out;
}

function html(s) {
 switch (s.k) {
 case 'vc': { const caps = (S.cues || []).map(c => { const t = esc(c.t), z = esc(c.s || ''), da = `data-a="${+c.a}" data-b="${+c.b}"`;
   if (c.tipo === 'titolo') return `<div class="cap titolo" ${da}><div><b>${t}</b>${z ? `<span>${z}</span>` : ''}<i></i></div></div>`;
   if (c.tipo === 'miele') return `<div class="cap lt l2" ${da} data-mi="1"><div class="hx">${HEX}</div><div class="tx"><b class="am">Amél'Amèl</b><i>festival dei mieli</i><span>${t}</span></div></div>`;
   if (c.tipo === 'finale') return `<div class="cap fin" ${da}><img src="${u('media/stemma.png')}" alt=""><b>${t}</b>${z ? `<span>${z}</span>` : ''}</div>`;
   return `<div class="cap lt luogo" ${da}><div class="gd"></div><div class="tx"><b>${t}</b>${z ? `<span>${z}</span>` : ''}</div></div>`; }).join('');
  return `<div class="sl vc"><div class="vslot"></div>${caps}<div class="bee">${BEE}</div></div>`; }
 case 'in': { const one = (e, i, cl) => { const d = pd(e.data), q = e.data === T() ? 'Oggi' : e.data === addD(T(), 1) ? 'Domani' : cap(GG[d.getDay()]);
   return `<div class="mini${cl}" style="--d:${1500 + i * 180};--o:${i * 40}"><div class="c"><b>${d.getDate()}</b><small>${MESI[d.getMonth()].slice(0, 3).toUpperCase()}</small></div><div class="mt"><span>${esc(e.tit || (e.tipo === 'vid' ? 'Video' : 'Evento'))}</span><small>${q}${e.ora ? ' · ' + (e.fine ? esc(e.ora.replace(/^0/, '')) + '–' + esc(e.fine.replace(/^0/, '')) : 'ore ' + esc(e.ora.replace(/^0/, ''))) : ''}${e.lu ? ' · ' + esc(e.lu) : ''}</small></div></div>`; };
  const sc = s.ev.length > INV, rows = s.ev.map((e, i) => one(e, i, sc ? '' : ' a')).join('');
  return `<div class="sl intro"><div class="foto" style="background-image:url('${u('media/sfondo-eventi.jpg')}')"></div><div class="vel"></div><div class="l"><h3><span class="a" style="--d:150">Prossimi</span><span class="a" style="--d:650;--o:40">Eventi</span></h3><span class="pill a" style="--d:1250;--o:60">${s.ev.length} appuntament${s.ev.length > 1 ? 'i' : 'o'} in paese</span></div><div class="r a${sc ? ' scorre' : ''}${s.ev.length <= 2 ? ' pochi' : ''}" style="--d:1300">${sc ? `<div class="rl" style="animation-duration:${s.ev.length * PASSO}s">${rows}${rows}</div>` : rows}</div></div>`; }
 case 'ev': { const e = s.e, im = u(e.img);
  if (e.tipo === 'img') return `<div class="sl full-img"><div class="bg" style="background-image:url('${im}')"></div><img src="${im}" alt=""></div>`;
  if (e.tipo === 'vid') return `<div class="sl full-img">${im ? `<video src="${im}" muted autoplay loop playsinline></video>` : ''}</div>`;
  const d = pd(e.data), t0 = 450 + words(e.tit) * 65;
  return `<div class="sl blu"><div class="evs"><div class="pos a" style="--d:0"><i style="background-image:url('${im}')"></i></div><div class="tx"><div class="lab a" style="--d:300">PROSSIMO EVENTO · ${s.i + 1} DI ${s.n}</div><h4 data-fit="16" style="font-size:${(e.tit || '').length > 45 ? 26 : (e.tit || '').length > 28 ? 30 : 36}px">${W(e.tit, 450)}</h4><div class="ln a" style="--d:${t0 + 100};--o:60"></div>${e.sub ? `<div class="st a" data-fit="13" style="--d:${t0 + 250};--o:80;font-size:${e.sub.length > 90 ? 17 : 20}px">${esc(e.sub)}</div>` : ''}<div class="when"><div class="cal a" style="--d:${t0 + 550};--o:100"><b>${d.getDate()}</b><small>${MESI[d.getMonth()].slice(0, 3).toUpperCase()}</small></div><div class="wt a" style="--d:${t0 + 750};--o:110">${e.data === T() ? 'Oggi' : e.data === addD(T(), 1) ? 'Domani' : cap(GG[d.getDay()]) + ' ' + d.getDate() + ' ' + MESI[d.getMonth()]}${e.ora ? `<small>${e.fine ? esc(e.ora.replace(/^0/, '')) + ' – ' + esc(e.fine.replace(/^0/, '')) : 'ore ' + esc(e.ora.replace(/^0/, ''))}</small>` : ''}</div></div>${e.lu ? `<div class="lu a" style="--d:${t0 + 1000};--o:120">${PIN}${esc(e.lu)}</div>` : ''}</div></div></div>`; }
 case 'wx': { const night = MET.night, ci = wInfo(MET.cur.code), cIcon = night && (ci[0] === 'sun' || ci[0] === 'part') ? 'moon' : ci[0];
  const days = MET.days.slice(0, 7).map((w, i) => { const d = pd(w.d), inf = wInfo(w.code); return `<div class="dy a" style="--d:${700 + i * 110};--o:${i * 25}"><div><b>${i ? GG[d.getDay()].slice(0, 3).toUpperCase() : 'OGGI'}</b><small>${d.getDate()}/${d.getMonth() + 1}</small></div>${IC[inf[0]]}<div class="ds">${inf[1]}</div><div class="t"><span class="mx">${Math.round(w.max)}°</span> <span class="mn">${Math.round(w.min)}°</span></div></div>`; }).join('');
  const t = Math.round(MET.cur.t), t0 = MET.days[0];
  return `<div class="sl blu wx"><div class="tp"><div class="city">${W('Sommariva del Bosco', 100, 90)}<small class="a" style="--d:450">Meteo in tempo reale</small></div><div class="ic a" style="--d:350">${IC[cIcon]}</div><div class="cur a" style="--d:450">${t < 0 ? '-' : ''}<span data-count="${Math.abs(t)}">0</span>°<small>${ci[1]}</small></div><div class="mm a" style="--d:600">Max <span class="mx">${Math.round(t0.max)}°</span><br>Min <span class="mn">${Math.round(t0.min)}°</span></div></div><div class="days">${days}</div></div>`; }
 case 'nc': return `<div class="sl cov"><div class="foto" style="background-image:url('${u('media/sfondo-news.jpg')}')"></div><div class="vel"></div><div class="st a" style="--d:200"><img src="${u('media/stemma.png')}" alt=""></div><div><h3>${W(S.cover.t, 550, 110)}</h3><p class="a" style="--d:1000;--o:40">${esc(S.cover.s)}</p><div class="qr">${QR(S.cover.link || 'https://www.comune.sommarivadelbosco.cn.it/', 1300)}<span class="a" style="--d:1450">Inquadra per il sito<br>del Comune</span></div></div></div>`;
 case 'nw': { const n = s.n, g = GRAD[s.i % GRAD.length];
  const def = u('media/news-' + (s.i % 6 + 1) + '.jpg'), vera = n.image ? esc(u(n.image)) : '', ph = `<i style="background-image:url('${vera || def}');background-size:cover;background-position:center"${vera ? ` data-vera="${vera}" data-def="${def}"` : ''}></i><em class="rep"${vera ? ' style="display:none"' : ''}>Foto di repertorio</em>`;
  return `<div class="sl blu nw"><div class="ph a" style="--d:0;background:linear-gradient(135deg,${g[0]},${g[1]})">${ph}</div><div class="strip a" style="--d:250"></div><div class="tx"><div class="hd"><span class="so a" style="--d:350;background:${SC[n.source] || '#fff'}">${esc(n.source)}</span><span class="nn a" style="--d:450">${s.i + 1} / ${s.tot}</span></div><h4 data-fit="14" style="font-size:${n.title.length > 110 ? 18 : n.title.length > 80 ? 20 : n.title.length > 55 ? 22 : 25}px">${W(n.title, 550, 45)}</h4><div class="qr">${QR(n.link, 1500)}<span class="a" style="--d:1650">Inquadra per<br>leggere la notizia</span></div></div></div>`; }
 case 'av': { const a = s.a, ti = caso(a.tit, a.caso, true), tx = caso(a.tx || '', a.caso, false);
  return `<div class="sl av"><span class="lb a" style="--d:150">AVVISO</span><h3 data-fit="20" style="font-size:40px">${W(ti, 400, 80)}</h3>${tx ? `<i class="sep a" style="--d:${400 + words(ti) * 80}"></i><p class="a" data-fit="13" style="font-size:30px;--d:${500 + words(ti) * 80};--o:40">${esc(tx)}</p>` : ''}</div>`; }
 case 'au': { const f = s.f, r = f.tipo === 'ricordo', L = f.testo.length, fs = r ? (L > 34 ? 24 : L > 22 ? 30 : 36) : (L > 24 ? 44 : L > 15 ? 58 : 76);
  const sp = r ? '' : Array.from({ length: 18 }, () => `<i style="left:${Math.random() * 96}%;top:${Math.random() * 92}%;font-size:${8 + Math.random() * 14}px;animation-delay:-${(Math.random() * 2.6).toFixed(2)}s">\u2726</i>`).join('');
  return `<div class="sl au ${r ? 'ric' : 'aug'}${f.tri ? ' tri' : ''}"><div class="spk">${sp}</div><div class="trib"></div><div class="in2"><div class="stc a" style="--d:100"><img src="${u('media/stemma.png')}" alt=""></div><p class="a" style="--d:450">${r ? 'L\u2019Amministrazione comunale ricorda' : 'L\u2019Amministrazione comunale vi augura'}</p><h3 class="a" style="--d:850;font-size:${fs}px">${esc(f.testo)}</h3></div></div>`; }
 case 'fm': { const x = farmaciaOra(); if (!x) return '<div class="sl"></div>';
  const lab = x.tipo === 'notte' ? 'FARMACIA DI TURNO STANOTTE' : 'FARMACIA DI TURNO OGGI';
  const orario = x.tipo === 'notte' ? 'dalle 19:30 alle 8:30' : x.tipo === 'manuale' ? (x.orario || '') : x.fest ? 'aperta dalle 8:30 alle 19:30' : 'di turno dalle 12:30 alle 15:30';
  return `<div class="sl fm"><div class="cr a" style="--d:150"><svg viewBox="0 0 100 100"><rect x="34" y="8" width="32" height="84" rx="6" fill="#fff"/><rect x="8" y="34" width="84" height="32" rx="6" fill="#fff"/></svg></div><div class="ft"><h3 class="a" style="--d:400">${lab}</h3><b>${W(x.f.nome, 550, 90)}</b>${x.f.paese ? `<div class="pa a" style="--d:${650 + words(x.f.nome) * 90};--o:30">${PIN}${esc(x.f.paese)}</div>` : ''}${orario ? `<div class="or a" style="--d:${850 + words(x.f.nome) * 90};--o:50">${esc(orario)}</div>` : ''}${x.notte ? `<div class="nx a" style="--d:${1100 + words(x.f.nome) * 90};--o:70">Stanotte: ${esc(x.notte.nome)}, ${esc(x.notte.paese)}</div>` : ''}${x.tipo !== 'manuale' ? '<div class="fo">Fonte: Ordine dei Farmacisti della Provincia di Cuneo</div>' : ''}</div></div>`; }
 case 'rf': { const L = rifiutiProssimi(); if (!L.length) return '<div class="sl"></div>';
  const nm = x => x.tipi ? x.tipi.map(t => RIFN[t] || t) : [x.testo];
  const col = t => RIFC[t] || ((BIN.find(b => b[0].test(t)) || [0, '#8b93a7', '#fff']).slice(1));
  const h = L[0], tipi = h.tipi || [h.testo];
  const bin = c => `<svg viewBox="0 0 60 72"><rect x="4" y="5" width="52" height="9" rx="3" fill="${c}"/><rect x="4" y="5" width="52" height="9" rx="3" fill="rgba(255,255,255,0.2)"/><path d="M9 16h42l-4 48H13z" fill="${c}"/><path d="M21 25v30M30 25v30M39 25v30" stroke="rgba(0,0,0,0.2)" stroke-width="3" stroke-linecap="round"/><circle cx="17" cy="67" r="4" fill="#111"/><circle cx="43" cy="67" r="4" fill="#111"/></svg>`;
  const k = h.k === 0 ? 'OGGI SI RACCOGLIE' : h.k === 1 ? 'DOMANI SI RACCOGLIE' : 'PROSSIMO RITIRO · ' + (GG[h.d.getDay()] + ' ' + h.d.getDate()).toUpperCase();
  const quando = h.k === 0 ? 'Da esporre entro le 6:00 di stamattina' : h.k === 1 ? 'Esponi stasera, entro le 6:00 di domani mattina' : 'Da esporre la sera prima, entro le 6:00';
  const bins = tipi.map((t, i) => `<div class="bb a" style="--d:${450 + i * 150};--o:${i * 20}">${bin(col(t)[0])}</div>`).join('');
  const next = L.slice(1).map((x, i) => `<span class="ch a" style="--d:${1300 + i * 150};--o:${40 + i * 20}"><i style="background:${col((x.tipi || [x.testo]).slice(-1)[0])[0]}"></i>${cap(GG[x.d.getDay()]).slice(0, 3)} ${x.d.getDate()} · ${esc(nm(x).join(' e '))}</span>`).join('');
  return `<div class="sl rf2"><div class="k a" style="--d:150">${k}</div><div class="hero"><div class="bins2">${bins}</div><div><div class="nm">${W(nm(h).join(' e '), 600, 110)}</div><div class="when a" style="--d:1000;--o:30">${quando}</div></div></div>${next ? `<div class="next"><span class="pl a" style="--d:1200">Poi:</span>${next}</div>` : ''}</div>`; }
 }
 return '<div class="sl"></div>';
}

/* ---------- motore ---------- */
let scr, stage, prog, sweep, deco, SL = [], idx = 0, t0 = 0, paused = false, pauseAt = 0, inT = 0, started = false;
function count(el) { el.querySelectorAll('[data-count]').forEach(c => { const v = +c.dataset.count, s = performance.now() + 600; const f = n => { const p = Math.min(1, Math.max(0, (n - s) / 900)); c.textContent = Math.round(v * p); if (p < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }); }
/* video del comune: un solo elemento sempre vivo, preparato in anticipo */
let PRE = null, hold = null;
function vid() { const src = u(S.video || 'media/comune-leggero.mp4');
 if (!PRE) { hold = document.createElement('div'); hold.className = 'vhold'; scr.appendChild(hold);
  PRE = document.createElement('video'); PRE.muted = true; PRE.setAttribute('muted', ''); PRE.setAttribute('playsinline', ''); PRE.setAttribute('webkit-playsinline', ''); PRE.preload = 'auto'; PRE.poster = u('media/news-1.jpg');
  PRE.addEventListener('error', () => { const n = stage.lastElementChild; if (n && n.contains(PRE) && SL[idx] && SL[idx].k === 'vc') show(idx + 1); });
  hold.appendChild(PRE); }
 if (PRE.getAttribute('src') !== src) { PRE.setAttribute('src', src); try { PRE.load(); } catch (e) {} }
 return PRE; }
function park() { if (!PRE) return; try { PRE.pause(); } catch (e) {} hold.appendChild(PRE); }
function show(i) {
 try { if (window.LWtick) window.LWtick(); } catch (e) {}
 SL = build();
 if (!SL.length) { stage.innerHTML = '<div class="sl in"><div class="nodata">Comune di Sommariva del Bosco</div></div>'; onEmpty(); onSlide(SL, 0); return; }
 idx = (i + SL.length) % SL.length; t0 = performance.now();
 const old = stage.querySelector('.sl.in');
 Array.prototype.slice.call(stage.children).forEach(c => { if (c !== old) c.remove(); });
 if (old) { old.classList.remove('in'); old.classList.add('out'); setTimeout(() => { if (PRE && old.contains(PRE)) park(); old.remove(); }, 750); sweep.classList.remove('go'); void sweep.offsetWidth; sweep.classList.add('go'); }
 let h; try { h = html(SL[idx]); } catch (err) { h = ''; if (window.onerror) window.onerror(err.message, 'core.js', SL[idx].k); }
 if (!h || h === '<div class="sl"></div>') { if (!show.skip) { show.skip = 1; show(idx + 1); show.skip = 0; } return; }
 stage.insertAdjacentHTML('beforeend', h); const nw = stage.lastElementChild;
 const fi = nw.querySelector('.ph i[data-vera]'); if (fi) { const t = new Image(); t.onerror = () => { fi.style.backgroundImage = "url('" + fi.getAttribute('data-def') + "')"; const r = nw.querySelector('.rep'); if (r) r.style.display = ''; }; t.src = fi.getAttribute('data-vera'); }
 const slot = nw.querySelector('.vslot'); if (slot) { vid(); slot.appendChild(PRE); try { PRE.currentTime = 0; } catch (e) {} const pp = PRE.play(); if (pp && pp.catch) pp.catch(() => {}); const me = idx; setTimeout(() => { if (idx === me && SL[idx] && SL[idx].k === 'vc' && PRE.readyState < 2 && SL.length > 1) show(idx + 1); }, 4000); }
 else if (SL.length > 1 && SL[(idx + 1) % SL.length].k === 'vc') { vid(); try { if (PRE.currentTime > 0) PRE.currentTime = 0; } catch (e) {} }
 const v = slot ? null : nw.querySelector('video'); if (v) { v.addEventListener('error', () => { if (SL[idx] && stage.lastElementChild === nw) show(idx + 1); }, { once: true }); }
 fitText(nw); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fitText(nw));
 clearTimeout(inT); inT = setTimeout(() => { nw.classList.add('in'); count(nw); }, old ? 420 : 30);
 updChiaro(); onSlide(SL, idx);
}
/* testi lunghi: si rimpiccioliscono finché stanno nel loro spazio */
function fitText(root) { root.querySelectorAll('[data-fit]').forEach(el => { let fs = parseFloat(getComputedStyle(el).fontSize), n = 0; const min = +el.dataset.fit; while ((el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) && fs > min && n++ < 30) { fs -= 1; el.style.fontSize = fs + 'px'; } }); }
function updChiaro() { const s = SL[idx]; scr.classList.toggle('chiaro', !!(s && scr.classList.contains('giorno') && ['ev','wx','nw','in','nc'].includes(s.k) && !(s.k === 'ev' && s.e.tipo !== 'loc'))); }
function tick(now) {
 if (SL.length && !paused) { const el = (now - t0) / 1000, d = SL[idx].d; prog.style.width = Math.min(100, el / d * 100) + '%'; if (el >= d) { const pr = SL[idx].prova; if (pr) prova = null; show(pr ? 0 : idx + 1); } }
 const cv = stage.querySelector('.sl.vc.in'); if (cv) { const v = cv.querySelector('video'), t = v ? v.currentTime : 0; let mi = false; cv.querySelectorAll('.cap').forEach(c => { const on = t >= +c.dataset.a && t < +c.dataset.b; c.classList.toggle('on', on); if (on && c.dataset.mi) mi = true; }); cv.classList.toggle('mi', mi); }
}
function clock() { const d = new Date(); scr.querySelector('.ckT').innerHTML = pad(d.getHours()) + '<i>:</i>' + pad(d.getMinutes()); scr.querySelector('.ckD').textContent = GG[d.getDay()].slice(0, 3) + ' ' + d.getDate() + ' ' + MESI[d.getMonth()].slice(0, 3); }
function applyTema() { const t = S.tema || 'none', T0 = TEMI.find(x => x[0] === t) || TEMI[0]; if (scr.dataset.tema === t || (t === 'none' && !scr.dataset.tema && deco.dataset.t === t)) return;
 deco.dataset.t = t; if (t === 'none') delete scr.dataset.tema; else scr.dataset.tema = t; scr.style.setProperty('--tm', T0[3]);
 const P = PART[t] || []; deco.innerHTML = P.length ? Array.from({ length: t === 'natale' ? 9 : 7 }, (_, i) => { const p = P[i % P.length]; return `<i class="${p[2] || ''}" style="left:${Math.random() * 100}%;${p[1] ? `color:${p[1]};` : ''}font-size:${(p[0].length > 4 ? 18 : 10) + Math.random() * 14}px;animation-duration:${7 + Math.random() * 8}s;animation-delay:-${Math.random() * 14}s">${p[0]}</i>`; }).join('') : ''; }
function isDay() { const now = new Date(), O = S && S.orari;
 if (O && O.mode === 'fissi' && O.chiaro && O.scuro) { const m = now.getHours() * 60 + now.getMinutes(), hm = t => { const p = t.split(':'); return +p[0] * 60 + +p[1]; }; const a = hm(O.chiaro), b = hm(O.scuro); return a < b ? m >= a && m < b : m >= a || m < b; } if (MET && MET.sunrise && MET.sunset && MET.sunDay === T()) { return now >= new Date(MET.sunrise) && now < new Date(MET.sunset); } const h = now.getHours(); return h >= 8 && h < 17; }
function applyLook() { const L = S.look || 'auto', day = L === 'giorno' || (L === 'auto' && isDay()); scr.classList.toggle('giorno', day); if (MET) MET.night = !day; updChiaro(); }

function init(opt) {
 scr = opt.el; base = opt.base || ''; onSlide = opt.onSlide || onSlide; onEmpty = opt.onEmpty || onEmpty;
 scr.classList.add('scr');
 scr.innerHTML = `<div class="stage"></div><div class="deco"></div><div class="sweep"><i></i></div><div class="prog"></div><div class="bar"><img src="${u('media/stemma.png')}" alt="Stemma"><span class="nm">Comune di Sommariva del Bosco</span><div class="fb"><span>Realizzato da</span><img src="${u('media/logo-area30-nero.png')}" alt="AREA30"></div><div class="ck"><b class="ckT">--:--</b><span class="ckD"></span></div></div>`;
 stage = scr.querySelector('.stage'); prog = scr.querySelector('.prog'); sweep = scr.querySelector('.sweep'); deco = scr.querySelector('.deco');
 clock(); setInterval(clock, 15000); setInterval(() => { if (S) applyLook(); }, 60000);
}
function setState(s) { S = s; applyTema(); applyLook(); if (build().some(x => x.k === 'vc')) vid(); if (!started) { started = true; show(0); setInterval(() => tick(performance.now()), 250); } }
function refresh() { SL = build(); if (idx >= SL.length) idx = 0; if (SL.length && stage.querySelector('.nodata')) { show(0); return; } onSlide(SL, idx); }

return {
 init, setState, refresh,
 setNews(n) { NEWS = Array.isArray(n) ? n : []; },
 setRifiuti(d) { RIF = d && d.giorni ? d : null; },
 rifiutiProssimi: () => rifiutiProssimi(), RIFN,
 setFarmacie(d) { FARM = d && d.giorni ? d : null; },
 farmaciaOra: () => farmaciaOra(),
 setMeteo(m) { MET = m; if (S) applyLook(); },
 show, next: () => show(idx + 1), prev: () => show(idx - 1),
 pause(p) { paused = p; if (p) pauseAt = performance.now(); else t0 += performance.now() - pauseAt; },
 avanza(ms) { if (SL[idx] && SL[idx].k === 'vc') { this.seekVideo(ms / 1000); return; } t0 = performance.now() - Math.max(0, ms); },
 seekVideo(sec) { const v = PRE; if (!v || !stage.lastElementChild || !stage.lastElementChild.contains(v)) return; const j = () => { v.currentTime = Math.max(0, sec - .5); t0 = performance.now() - sec * 1000; }; v.readyState > 0 ? j() : v.addEventListener('loadedmetadata', j, { once: true }); },
 setProva(f) { prova = f; show(0); },
 override(path, url) { OV[path] = url; },
 build, slides: () => SL, current: () => idx, pos: () => ({ i: idx, e: Math.round((paused ? pauseAt : performance.now()) - t0) }),
 TEMI, festa, fdate, pasqua, onAir, festeOggi, wInfo,
 util: { esc, ymd, pd, addD, short, nice, cap, MESI, GG, T }
};
})();
