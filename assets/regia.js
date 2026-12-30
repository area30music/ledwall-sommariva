/* LEDwall Sommariva - regia */
(function () {
'use strict';
const OWNER = 'area30music', REPO = 'ledwall-sommariva', BRANCH = 'main', API = `https://api.github.com/repos/${OWNER}/${REPO}/contents/`;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const { esc, ymd, pd, addD, short, nice, MESI, GG, T } = LW.util;
let S = null, sha = null, NEWS = [];
let token = ''; try { token = localStorage.getItem('lw_token') || ''; } catch (e) {}

/* ---------- GitHub ---------- */
const b64 = str => { const b = new TextEncoder().encode(str); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, '')), c => c.charCodeAt(0)));
async function gh(path, opt = {}) {
 const r = await fetch(API + path + (opt.method ? '' : `?ref=${BRANCH}&t=${Date.now()}`), { ...opt, headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(opt.headers || {}) } });
 if (!r.ok) { const e = new Error('GitHub ' + r.status); e.status = r.status; throw e; }
 return r.json();
}
async function load() {
 if (token) {
  try { const j = await gh('data/config.json'); sha = j.sha; S = JSON.parse(unb64(j.content)); stato('ok'); return; }
  catch (e) { stato(e.status === 401 || e.status === 403 || e.status === 404 ? 'chiave' : 'errore'); }
 }
 const r = await fetch('../data/config.json?t=' + Date.now(), { cache: 'no-store' }); S = await r.json();
 if (!token) stato('ro');
}
let saveT = 0, saving = false, again = false;
function dirty() { LW.setState(S); LW.refresh(); if (!token) { toast('Sola lettura: inserisci la chiave per salvare'); return; } stato('attesa'); clearTimeout(saveT); saveT = setTimeout(save, 1200); }
async function save() {
 if (saving) { again = true; return; } saving = true; stato('salva');
 const body = () => JSON.stringify({ message: 'Regia: aggiornamento', content: b64(JSON.stringify(S, null, 1)), sha, branch: BRANCH });
 try {
  let j; try { j = await gh('data/config.json', { method: 'PUT', body: body() }); }
  catch (e) { if (e.status === 409 || e.status === 422) { const cur = await gh('data/config.json'); sha = cur.sha; j = await gh('data/config.json', { method: 'PUT', body: body() }); } else throw e; }
  sha = j.content.sha; stato('salvato');
 } catch (e) { stato(e.status === 401 || e.status === 403 ? 'chiave' : 'errore'); }
 saving = false; if (again) { again = false; save(); }
}
async function upload(file) {
 const isVid = file.type.startsWith('video');
 let blob = file, ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
 if (!isVid) { blob = await shrink(file); ext = 'jpg'; }
 if (blob.size > 45e6) throw new Error('troppo grande');
 const slug = file.name.replace(/\.[^.]+$/, '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'file';
 const path = `media/eventi/${Date.now()}-${slug}.${ext}`;
 const data = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = ko; r.readAsDataURL(blob); });
 await gh(path, { method: 'PUT', body: JSON.stringify({ message: 'Regia: nuovo file ' + slug, content: data, branch: BRANCH }) });
 LW.override(path, URL.createObjectURL(blob));
 return path;
}
function shrink(file) { /* le locandine vengono ridotte: lo schermo è 624x416 */
 return new Promise(ok => { const img = new Image(); img.onload = () => { const k = Math.min(1, 1100 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); c.toBlob(b => ok(b || file), 'image/jpeg', .86); }; img.onerror = () => ok(file); img.src = URL.createObjectURL(file); });
}
function stato(s) {
 const m = { ok: '● Collegato', ro: '○ Sola lettura', chiave: '⚠ Chiave non valida', errore: '⚠ Salvataggio non riuscito', attesa: '… modifiche in corso', salva: '… sto salvando', salvato: '✓ Salvato: lo schermo si aggiorna in pochi minuti' };
 $('#stato').textContent = m[s] || s; $('#ro').hidden = !(s === 'ro' || s === 'chiave');
 if (s === 'errore') toast('Non sono riuscito a salvare. Riprovo alla prossima modifica.');
 if (s === 'chiave') toast('La chiave non funziona: controllala in Impostazioni.');
}

/* ---------- generale ---------- */
const fmt = s => s >= 60 ? Math.floor(s / 60) + ' min' + (s % 60 ? ' ' + Math.round(s % 60) + ' s' : '') : Math.round(s) + ' s';
const COL = { au:'#ff7fa8', av:'#ffd23f', vc:'#7fc3ff', in:'#f2a93b', ev:'#f2a93b', wx:'#6cc4ff', nc:'#7ddc8a', nw:'#7ddc8a', fm:'#1fa35a', rf:'#4a90e2' };
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 3200); };
function go(s) { $$('.nav').forEach(n => n.setAttribute('aria-current', n.dataset.s === s)); $$('.sec').forEach(x => x.classList.toggle('on', x.id === 's-' + s)); window.scrollTo(0, 0); }
$$('.nav').forEach(n => n.onclick = () => go(n.dataset.s));
$('#roGo').onclick = () => go('impostazioni');
function renderList(SL, idx) {
 let h = '', g = null;
 SL.forEach((s, i) => { const k = s.bi === undefined ? 'x' : s.bi;
  if (k !== g) { if (g !== null) h += '</ul></li>'; g = k; const nm = s.bi === undefined ? (s.k === 'av' ? 'Avvisi' : 'Prova') : s.bn;
   const grp = SL.filter(z => (z.bi === undefined ? 'x' : z.bi) === k), dd = grp.reduce((a, z) => a + z.d, 0), cur = grp.indexOf(SL[idx]) >= 0;
   h += `<li class="grp${cur ? ' on' : ''}"><div class="gh" style="border-color:${COL[s.k]}"><b>${esc(nm)}</b><span class="d">${fmt(dd)}</span></div><ul>`; }
  h += `<li data-i="${i}" class="${i === idx ? 'cur' : ''}"><span class="dot" style="background:${COL[s.k]}"></span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.l)}</span><span class="d">${Math.round(s.d)}s</span></li>`; });
 if (g !== null) h += '</ul></li>';
 $('#slideList').innerHTML = h || '<li>Niente in onda</li>';
 const c = $('#slideList .cur'); if (c && c.scrollIntoView && !renderList.u) { const L = $('#slideList'), r = c.getBoundingClientRect(), R = L.getBoundingClientRect(); if (r.top < R.top || r.bottom > R.bottom) L.scrollTop += r.top - R.top - 40; }
 $('#now').textContent = SL.length ? `${idx + 1} di ${SL.length} · ${SL[idx].l}` : '';
 const tot = SL.reduce((a, s) => a + s.d, 0); $('#giro').textContent = 'Un giro: ' + fmt(tot); $('#tot').textContent = fmt(tot);
}
$('#slideList').onclick = e => { const li = e.target.closest('li[data-i]'); if (li) LW.show(+li.dataset.i); };
$('#next').onclick = () => LW.next(); $('#prev').onclick = () => LW.prev();
let paused = false; $('#pause').onclick = e => { paused = !paused; e.target.textContent = paused ? 'Riprendi' : 'Pausa'; LW.pause(paused); };

/* anteprima */
const host = $('#pvHost'), el = document.createElement('div'); host.appendChild(el);
const fit = () => { const h = el.parentElement; el.style.transform = `scale(${h.clientWidth / 624})`; };
new ResizeObserver(fit).observe(host);
$('#openFull').onclick = () => { document.body.classList.add('fs'); $('#fullHost').appendChild(el); new ResizeObserver(fit).observe($('#fullHost')); fit(); };
$('#closeFull').onclick = () => { document.body.classList.remove('fs'); host.appendChild(el); fit(); };

/* ---------- eventi ---------- */
let tipo = 'loc', file = null, evEd = null;
const DROP = { loc: 'Tocca per scegliere la locandina<br><small>JPG o PNG, anche salvata da WhatsApp</small>', img: 'Tocca per scegliere l\u2019immagine<br><small>Va quasi a tutto schermo, la barra resta sotto</small>', vid: 'Tocca per scegliere il video<br><small>MP4, circa 30 secondi</small>' };
function setTipo(v) { tipo = v; $$('#evTipo button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === v)); const tx = v === 'loc'; $('#txFields').hidden = !tx; $('#luFields').hidden = !tx; if (!file) $('#dropTx').innerHTML = DROP[v]; }
$$('#evTipo button').forEach(b => b.onclick = () => setTipo(b.dataset.v));
$('#evFile').onchange = e => { const f = e.target.files[0]; if (!f) return; file = f;
 if (f.type.startsWith('video')) $('#dropTx').textContent = 'Video: ' + f.name; else $('#dropTx').innerHTML = `<img src="${URL.createObjectURL(f)}" alt="">${esc(f.name)}`; };
$('#evData').oninput = e => { const v = e.target.value; if (!v) return; const d = addD(v, -7); $('#evDa').value = d < T() ? T() : d; $('#evA').value = v; };
$('#evForm').onsubmit = async e => { e.preventDefault(); const data = $('#evData').value; if (!data) return;
 const btn = $('#evSave'); btn.disabled = true;
 try {
  let img = null;
  if (file) { if (!token) { toast('Per caricare le locandine serve la chiave'); btn.disabled = false; return; } btn.textContent = 'Carico il file…'; img = await upload(file); }
  const o = { tipo, tit: $('#evTit').value.trim(), sub: $('#evSub').value.trim(), data, ora: $('#evOra').value, fine: $('#evFine').value, lu: $('#evLu').value.trim(), da: $('#evDa').value || addD(data, -7), a: $('#evA').value || data };
  let ev; if (evEd) { ev = S.events.find(x => x.id === evEd); Object.assign(ev, o); if (img) ev.img = img; }
  else { if (!img) { toast('Scegli prima la locandina, l\u2019immagine o il video'); btn.disabled = false; btn.textContent = 'Metti in onda'; return; } ev = { id: Date.now(), img, ...o }; S.events.push(ev); }
  evEd = null; e.target.reset(); file = null; setTipo('loc'); renderEv(); dirty();
  toast(LW.onAir(ev) ? 'Fatto: lo vedi già nel giro' : 'Salvato: andrà in onda da solo');
 } catch (err) { toast(err.message === 'troppo grande' ? 'Il file è troppo grande (massimo 45 MB)' : 'Caricamento non riuscito, riprova'); }
 btn.disabled = false; btn.textContent = 'Metti in onda'; };
let evPassati = false;
function renderEv() { setTimeout(renderReso, 0);
 const all = [...S.events].sort((a, b) => a.data.localeCompare(b.data)), fin = e => T() > (e.a || e.data);
 const pas = all.filter(fin).reverse(), l = evPassati ? pas : all.filter(e => !fin(e));
 const sw = pas.length ? `<button type="button" class="btn s evp" id="evPas">${evPassati ? '← Torna agli eventi in programma' : 'Eventi finiti (' + pas.length + ')'}</button>` : '';
 $('#evList').innerHTML = sw + (l.length ? l.map(e => { const end = e.a || e.data, st = T() > end ? ['t-old', 'Finito'] : LW.onAir(e) ? ['t-on', 'In onda fino al ' + short(end)] : ['t-next', 'Dal ' + short(e.da || addD(e.data, -7))];
  const th = e.tipo !== 'vid' && e.img ? `style="background-image:url('${e.img.startsWith('blob:') ? e.img : '../' + e.img}')"` : '';
  return `<div class="ev"><div class="th" ${th}>${e.tipo === 'vid' ? 'video' : ''}</div><div><b>${esc(e.tit || (e.tipo === 'img' ? 'Immagine' : 'Video'))}</b><small>${esc(nice(e.data))}${e.ora ? ' · ' + esc(e.ora) + (e.fine ? '–' + esc(e.fine) : '') : ''}${e.lu ? ' · ' + esc(e.lu) : ''}</small><br><span class="tag ${st[0]}">${st[1]}</span></div><div style="display:flex"><button class="x" data-ed="${e.id}" aria-label="Modifica">✎</button><button class="x" data-del="${e.id}" aria-label="Elimina">×</button></div></div>`; }).join('') : '<p class="note">Nessun evento in programma. Caricane uno a sinistra.</p>');
}
$('#evList').onclick = e => { if (e.target.closest('#evPas')) { evPassati = !evPassati; renderEv(); return; } const b = e.target.closest('[data-del]'), m = e.target.closest('[data-ed]');
 if (b) { const ev = S.events.find(x => x.id == b.dataset.del); if (!confirmBox(b, 'Togliere «' + (ev.tit || 'evento') + '»?')) return; archivia('Evento', ev); S.events = S.events.filter(x => x.id != b.dataset.del); renderEv(); dirty(); toast('Evento tolto'); }
 if (m) { const ev = S.events.find(x => x.id == m.dataset.ed); evEd = ev.id; file = null; setTipo(ev.tipo); $('#evTit').value = ev.tit || ''; $('#evSub').value = ev.sub || ''; $('#evData').value = ev.data; $('#evOra').value = ev.ora || ''; $('#evFine').value = ev.fine || ''; $('#evLu').value = ev.lu || ''; $('#evDa').value = ev.da || ''; $('#evA').value = ev.a || ev.data; if (ev.img && ev.tipo !== 'vid') $('#dropTx').innerHTML = `<img src="${ev.img.startsWith('blob:') ? ev.img : '../' + ev.img}" alt="">Locandina attuale, tocca per cambiarla`; $('#evSave').textContent = 'Salva le modifiche'; $('#evForm').scrollIntoView({ behavior: 'smooth' }); } };
/* conferma a due tocchi, senza finestre del browser */
function confirmBox(btn, msg) { if (btn.dataset.sure) return true; btn.dataset.sure = 1; btn.textContent = '✓'; toast(msg + ' Tocca di nuovo per confermare.'); setTimeout(() => { delete btn.dataset.sure; btn.textContent = '×'; }, 3500); return false; }

/* ---------- avvisi ---------- */
let avEd = null;
/* ---------- resoconto pubblicazioni ---------- */
function archivia(tipo, x) { if (!x) return; S.archivio = S.archivio || []; if (S.archivio.some(a => a.id === x.id)) return;
 S.archivio.push({ id: x.id, tipo, tit: x.tit || (x.tipo === 'vid' ? 'Video' : x.tipo === 'img' ? 'Immagine' : 'Senza titolo'), da: x.da || x.data || T(), a: x.a || x.data || x.da || T(), data: x.data || '' }); }
function pubbl() { const L = [];
 (S.events || []).forEach(e => L.push({ id: e.id, tipo: 'Evento', tit: e.tit || (e.tipo === 'vid' ? 'Video' : e.tipo === 'img' ? 'Immagine' : 'Senza titolo'), da: e.da || e.data, a: e.a || e.data, data: e.data }));
 (S.avvisi || []).forEach(a => L.push({ id: a.id, tipo: 'Avviso', tit: a.tit, da: a.da, a: a.a, data: '' }));
 (S.archivio || []).forEach(a => { if (!L.some(x => x.id === a.id)) L.push(Object.assign({ tolto: true }, a)); });
 /* auguri delle feste: contano anche loro, nel mese in cui vanno in onda (anno scorso, quest'anno e il prossimo) */
 const y0 = +T().slice(0, 4);
 (S.feste || []).forEach((f, i) => { if (!f.on) return; [y0 - 1, y0, y0 + 1].forEach(y => { let d; try { d = LW.fdate(f, y); } catch (e) { return; } if (!d) return;
  L.push({ id: 'festa-' + i + '-' + y, tipo: f.tipo === 'ricordo' ? 'Ricorrenza' : 'Auguri', tit: f.testo || f.nome, da: addD(d, -(f.prima || 0)), a: d, data: d, auto: true }); }); });
 return L.filter(x => x.da).sort((a, b) => a.da.localeCompare(b.da)); }
function giorni(da, a) { return Math.max(1, Math.round((new Date(a + 'T12:00') - new Date(da + 'T12:00')) / 864e5) + 1); }
const MESIL = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
function renderReso() { const L = pubbl(), sel = $('#resoMese'), cur = sel.value || T().slice(0, 7);
 const mesi = Array.from(new Set(L.map(x => x.da.slice(0, 7)).concat([T().slice(0, 7)]))).sort().reverse();
 sel.innerHTML = mesi.map(m => `<option value="${m}"${m === cur ? ' selected' : ''}>${MESIL[+m.slice(5) - 1]} ${m.slice(0, 4)}</option>`).join('');
 const M = L.filter(x => x.da.slice(0, 7) === (sel.value || cur)), max = S.pacchetto || 30;
 $('#resoMax').value = max; $('#resoN').textContent = M.length; $('#resoBar').style.width = Math.min(100, M.length / max * 100) + '%'; $('#reso').classList.toggle('oltre', M.length > max);
 $('#resoList').innerHTML = M.length ? '<table class="rt"><thead><tr><th>#</th><th>Titolo</th><th>Tipo</th><th>In onda</th><th>Giorni</th></tr></thead><tbody>' + M.map((x, i) => `<tr${x.tolto ? ' class="tolto"' : ''}><td>${i + 1}</td><td>${esc(x.tit)}${x.tolto ? ' <small>(tolto)</small>' : ''}${x.auto ? ' <small>(automatico)</small>' : ''}</td><td>${x.tipo}</td><td>${short(x.da)} → ${short(x.a)}</td><td>${giorni(x.da, x.a)}</td></tr>`).join('') + '</tbody></table>' : '<p class="note">Nessuna pubblicazione in questo mese.</p>';
}
$('#resoMese').onchange = renderReso;
$('#resoMax').onchange = e => { S.pacchetto = Math.max(1, +e.target.value || 30); renderReso(); dirty(); };
$('#resoCsv').onclick = () => { const m = $('#resoMese').value, M = pubbl().filter(x => x.da.slice(0, 7) === m), q = v => '"' + String(v).replace(/"/g, '""') + '"';
 const rows = [['N', 'Titolo', 'Tipo', 'Visibile dal', 'Fino al', 'Data evento', 'Giorni in onda', 'Stato', 'Origine']].concat(M.map((x, i) => [i + 1, x.tit, x.tipo, x.da, x.a, x.data || '', giorni(x.da, x.a), x.tolto ? 'tolto' : T() > x.a ? 'finito' : 'in programma', x.auto ? 'automatico' : 'caricato']));
 rows.push([], ['Totale', M.length, 'previste', S.pacchetto || 30]);
 const blob = new Blob(['\ufeff' + rows.map(r => r.map(q).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
 const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'resoconto-ledwall-' + m + '.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };

function renderAv() {
 $('#avList').innerHTML = S.avvisi.length ? S.avvisi.map(a => `<div class="blk"><div class="n"><b>${esc(a.tit)}</b><small>dal ${short(a.da)} al ${short(a.a)}</small></div><label class="sw" title="In onda"><input type="checkbox" data-av="${a.id}" ${a.on ? 'checked' : ''} aria-label="In onda"><span></span></label><button class="x" data-edav="${a.id}" aria-label="Modifica">✎</button><button class="x" data-delav="${a.id}" aria-label="Elimina">×</button></div>`).join('') : '<p class="note">Nessun avviso.</p>';
}
$('#avList').onchange = e => { const a = S.avvisi.find(x => x.id == e.target.dataset.av); if (a) { a.on = e.target.checked; dirty(); if (a.on) { LW.show(0); toast('Avviso in onda'); } } };
$('#avList').onclick = e => { const b = e.target.closest('[data-delav]'), m = e.target.closest('[data-edav]');
 if (b) { if (!confirmBox(b, 'Togliere l\u2019avviso?')) return; archivia('Avviso', S.avvisi.find(x => x.id == b.dataset.delav)); S.avvisi = S.avvisi.filter(x => x.id != b.dataset.delav); renderAv(); dirty(); }
 if (m) { const a = S.avvisi.find(x => x.id == m.dataset.edav); avEd = a.id; $('#avTit').value = a.tit; $('#avTx').value = a.tx; $('#avCaso').value = a.caso || 'auto'; $('#avDa').value = a.da; $('#avA').value = a.a; $('#avSave').textContent = 'Salva le modifiche'; $('#avForm').scrollIntoView({ behavior: 'smooth' }); } };
$('#avForm').onsubmit = e => { e.preventDefault(); const o = { tit: $('#avTit').value.trim(), tx: $('#avTx').value.trim(), caso: $('#avCaso').value, da: $('#avDa').value || T(), a: $('#avA').value || T(), on: true };
 if (avEd) Object.assign(S.avvisi.find(x => x.id === avEd), o); else S.avvisi.unshift({ id: Date.now(), ...o });
 avEd = null; $('#avTit').value = ''; $('#avTx').value = ''; $('#avCaso').value = 'auto'; $('#avSave').textContent = 'Metti in onda'; renderAv(); dirty(); LW.show(0); toast('Avviso in onda'); };

/* ---------- auguri ---------- */
let feEd = null;
function renderFeste() { const y = new Date().getFullYear();
 $('#feste').innerHTML = S.feste.map((f, i) => { let d = LW.fdate(f, y); if (d < T()) d = LW.fdate(f, y + 1); return `<div class="blk"><div class="n"><b>${esc(f.testo)}</b><small>${esc(f.nome)} · ${short(d)}${f.tipo === 'ricordo' ? ' · giornata di ricordo' : ''}</small></div><button class="btn s" data-prova="${i}">Prova</button><label class="sw"><input type="checkbox" data-fe="${i}" ${f.on ? 'checked' : ''} aria-label="Attiva"><span></span></label><button class="x" data-fed="${i}" aria-label="Modifica">✎</button><button class="x" data-fdel="${i}" aria-label="Elimina">×</button></div>`; }).join(''); }
$('#feste').onclick = e => { const p = e.target.closest('[data-prova]'), m = e.target.closest('[data-fed]'), x = e.target.closest('[data-fdel]');
 if (p) { go('anteprima'); LW.setProva(S.feste[+p.dataset.prova]); toast('Ecco come appare sullo schermo'); }
 if (x) { if (!confirmBox(x, 'Togliere questa giornata?')) return; S.feste.splice(+x.dataset.fdel, 1); renderFeste(); dirty(); }
 if (m) { const i = +m.dataset.fed, f = S.feste[i], y = new Date().getFullYear(); feEd = i; let d = LW.fdate(f, y); if (d < T()) d = LW.fdate(f, y + 1); $('#feT').value = f.testo; $('#feD').value = d; $('#feD').dataset.orig = d; $('#feTipo').value = f.tipo; $('#feP').value = f.prima || 0; $('#feTri').checked = !!f.tri; $('#feSave').textContent = 'Salva le modifiche'; $('#feForm').scrollIntoView({ behavior: 'smooth', block: 'center' }); } };
$('#feste').onchange = e => { const i = e.target.dataset.fe; if (i !== undefined) { S.feste[+i].on = e.target.checked; dirty(); } };
$('#feForm').onsubmit = e => { e.preventDefault(); const v = $('#feD').value; if (!v) return; const d = pd(v), md = v.slice(5), nm = d.getDate() + ' ' + MESI[d.getMonth()];
 const o = { testo: $('#feT').value.trim(), tipo: $('#feTipo').value, prima: Math.max(0, +$('#feP').value || 0), tri: $('#feTri').checked ? 1 : 0 };
 if (feEd !== null) { const f = S.feste[feEd], keep = (f.data === 'pasqua' || f.data === 'pasquetta') && $('#feD').dataset.orig === v; Object.assign(f, o); if (!keep) { f.data = md; f.nome = nm; } }
 else S.feste.push({ on: true, data: md, nome: nm, ...o });
 S.feste.sort((a, b) => LW.fdate(a, 2027).localeCompare(LW.fdate(b, 2027))); feEd = null; e.target.reset(); $('#feSave').textContent = 'Aggiungi'; renderFeste(); dirty(); toast('Salvato'); };

/* ---------- farmacia e rifiuti ---------- */
function renderFmRf() {
}
let FARM = null;
async function loadFarm() { try { FARM = await (await fetch('../data/farmacie.json?t=' + Date.now(), { cache: 'no-store' })).json(); LW.setFarmacie(FARM); } catch (e) { FARM = null; } renderFarm(); LW.refresh(); }
function renderFarm() {
 const el = $('#fmStato'), al = FARM && FARM.al;
 if (!al) el.innerHTML = '<p class="note">Nessun calendario letto.</p>';
 else { const g = FARM.giorni[T()] || {}; el.innerHTML = `<div class="src"><span class="dot" style="background:${al >= T() ? '#1fa35a' : '#d9534f'}"></span>Calendario valido fino al ${nice(al)}</div>` + (g.giorno ? `<div class="src">Oggi di giorno<small>${esc(g.giorno.nome)}, ${esc(g.giorno.paese)}</small></div>` : '') + (g.notte ? `<div class="src">Stanotte<small>${esc(g.notte.nome)}, ${esc(g.notte.paese)}</small></div>` : ''); }
 const days = al ? Math.round((pd(al) - pd(T())) / 864e5) : -1, A = $('#fmAlert');
 if (days <= 14) { A.hidden = false; A.querySelector('span').textContent = days < 0 ? 'Il calendario delle farmacie è scaduto: lo schermo non mostra più la farmacia di turno. Carica quello nuovo.' : `Il calendario delle farmacie finisce il ${nice(al)}. Ogni mattina cerco da solo quello nuovo; se non arriva, scaricalo dalla pagina dell'Ordine e caricalo qui.`; } else A.hidden = true;
}
$('#fmGo').onclick = () => { go('avvisi'); setTimeout(() => $('#fmCard').scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); };
$('#fmFile').onchange = async e => { const f = e.target.files[0]; if (!f) return; if (!token) { toast('Per caricare il calendario serve la chiave'); return; }
 $('#fmTx').textContent = 'Carico ' + f.name + '…';
 try { const data = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = ko; r.readAsDataURL(f); });
  await gh('media/farmacie/regia-' + Date.now() + '.pdf', { method: 'PUT', body: JSON.stringify({ message: 'Regia: nuovo calendario farmacie', content: data, branch: BRANCH }) });
  $('#fmTx').textContent = 'Caricato. Tra qualche minuto lo leggo e la farmacia si aggiorna da sola.'; toast('Calendario caricato'); }
 catch (er) { $('#fmTx').textContent = 'Caricamento non riuscito, riprova'; } };
$('#rfForm').onsubmit = e => e.preventDefault();
let RIF = null;
async function loadRif() { try { RIF = await (await fetch('../data/rifiuti.json?t=' + Date.now(), { cache: 'no-store' })).json(); LW.setRifiuti(RIF); } catch (e) { RIF = null; }
 const al = RIF && RIF.al, el = $('#rfStato');
 el.innerHTML = al ? `<div class="src"><span class="dot" style="background:${al >= T() ? '#1fa35a' : '#d9534f'}"></span>Calendario fino al ${nice(al)}</div>` + LW.rifiutiProssimi().map(x => `<div class="src">${x.k === 1 ? 'Domani' : LW.util.cap(GG[x.d.getDay()]) + ' ' + x.d.getDate()}<small>${x.tipi ? x.tipi.map(t => LW.RIFN[t] || t).join(' + ') : esc(x.testo)}</small></div>`).join('') : '<p class="note">Nessun calendario caricato.</p>';
 const days = al ? Math.round((pd(al) - pd(T())) / 864e5) : -1, A = $('#rfAlert');
 if (days <= 30) { A.hidden = false; A.querySelector('span').textContent = days < 0 ? 'Il calendario dei rifiuti è scaduto: manda quello nuovo a Claude in chat.' : `Il calendario dei rifiuti finisce il ${nice(al)}: quando arriva quello nuovo, mandalo a Claude in chat.`; } else A.hidden = true;
 LW.refresh(); }
$('#rfGo').onclick = () => { go('avvisi'); setTimeout(() => $('#rfForm').scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); };

/* ---------- news ---------- */
async function renderNews() {
 $('#paesi').innerHTML = S.paesi.map((p, i) => `<span class="chip">${esc(p)}<button data-p="${i}" aria-label="Togli ${esc(p)}">×</button></span>`).join('');
 try { const st = await (await fetch('../data/news-status.json?t=' + Date.now(), { cache: 'no-store' })).json();
  $('#testate').innerHTML = st.map(t => { const d = new Date(t.time), when = isNaN(d) ? '' : `${d.getDate()}/${d.getMonth() + 1} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
   const on = S.testate && t.name in S.testate ? S.testate[t.name] : t.on !== false;
   return `<div class="src${on ? '' : ' off'}"><span class="dot" style="background:${t.ok ? '#1fa35a' : '#d9534f'}"></span><span class="sn">${esc(t.name)}<small>${t.ok ? (t.note ? esc(t.note) : `${t.count} notizie utili · ${when}`) : 'non risponde · ' + when}</small></span><label class="sw"><input type="checkbox" data-ts="${esc(t.name)}" ${on ? 'checked' : ''} aria-label="Usa ${esc(t.name)}"><span></span></label></div>`; }).join('') + '<p class="note" style="margin:10px 0 0">Accendi o spegni le testate. Il cambio vale dal prossimo aggiornamento delle notizie (entro un\'ora).</p>';
 } catch (e) { $('#testate').innerHTML = '<p class="note">Stato delle testate non disponibile.</p>'; }
}
$('#testate').onchange = e => { const t = e.target; if (!t.dataset.ts) return; S.testate = S.testate || {}; S.testate[t.dataset.ts] = t.checked; t.closest('.src').classList.toggle('off', !t.checked); dirty(); };
$('#paesi').onclick = e => { const b = e.target.closest('[data-p]'); if (b) { S.paesi.splice(+b.dataset.p, 1); renderNews(); dirty(); } };
$('#paeseForm').onsubmit = e => { e.preventDefault(); const v = $('#paeseIn').value.trim(); if (v) { S.paesi.push(v); $('#paeseIn').value = ''; renderNews(); dirty(); } };
$('#covT').onchange = e => { S.cover.t = e.target.value; dirty(); }; $('#covS').onchange = e => { S.cover.s = e.target.value; dirty(); };
$('#nNum').onchange = e => { S.nNum = Math.max(4, Math.min(15, +e.target.value || 10)); dirty(); };

/* riquadri che si chiudono: si ricorda la scelta su questo dispositivo */
(function () { let mem = {}; try { mem = JSON.parse(localStorage.getItem('lw-chiusi') || '{}'); } catch (e) {}
 $$('.card[data-fold]').forEach(c => { const k = c.dataset.fold, h = c.querySelector('h2'); if (!h) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'foldh'; h.parentNode.insertBefore(b, h); b.appendChild(h);
  const chev = document.createElement('span'); chev.className = 'chev'; chev.setAttribute('aria-hidden', 'true'); b.appendChild(chev);
  const set = cl => { c.classList.toggle('chiuso', cl); b.setAttribute('aria-expanded', !cl); };
  set(k in mem ? mem[k] : c.dataset.fold.indexOf('!') < 0 ? false : true);
  b.onclick = () => { const cl = !c.classList.contains('chiuso'); set(cl); mem[k] = cl; try { localStorage.setItem('lw-chiusi', JSON.stringify(mem)); } catch (e) {} }; }); })();

/* ---------- scaletta ---------- */
function renderBl() {
 const cnt = {}; S.blocchi.forEach(b => cnt[b.id] = (cnt[b.id] || 0) + 1);
 $('#blocchi').innerHTML = S.blocchi.map((b, i) => `<div class="blk${b.on ? '' : ' off'}" data-bk="${i}"><span class="grip" data-grip="${i}" aria-label="Trascina per spostare" title="Trascina per spostare"><i></i><i></i><i></i></span><div class="n"><b>${esc(b.nome)}</b><small>${b.id === 'eventi' ? 'apertura + ogni evento' : b.id === 'news' ? 'apertura + ogni notizia' : b.id === 'video' ? 'durata del video' : 'durata'}</small></div><div class="secs">${'intro' in b ? `<input type="number" min="3" max="60" value="${b.intro}" data-k="intro" data-i="${i}" aria-label="Secondi apertura"> s +` : ''}<input type="number" min="3" max="300" value="${b.dur}" data-k="dur" data-i="${i}" aria-label="Secondi"> s</div><button class="btn s dup" data-dup="${i}" title="Ripeti questo blocco più avanti nel giro">Duplica</button>${cnt[b.id] > 1 ? `<button class="x" data-del="${i}" aria-label="Togli questa copia">×</button>` : ''}<label class="sw"><input type="checkbox" data-on="${i}" ${b.on ? 'checked' : ''} aria-label="Attivo"><span></span></label></div>`).join('') + '<p class="note" style="margin:12px 0 0">Prendi un blocco dai puntini a sinistra e trascinalo su o giù. “Duplica” lo ripete nel giro: poi spostalo dove vuoi.</p>';
}
$('#blocchi').onclick = e => { const d = e.target.closest('[data-dup]'), x = e.target.closest('[data-del]');
 if (d) { const i = +d.dataset.dup, c = JSON.parse(JSON.stringify(S.blocchi[i])); S.blocchi.splice(i + 1, 0, c); renderBl(); dirty(); toast('Blocco duplicato: trascinalo dove vuoi'); }
 if (x) { if (!confirmBox(x, 'Togliere questa copia?')) return; S.blocchi.splice(+x.dataset.del, 1); renderBl(); dirty(); } };
$('#blocchi').onchange = e => { const t = e.target; if (t.dataset.on !== undefined) S.blocchi[+t.dataset.on].on = t.checked; if (t.dataset.k) S.blocchi[+t.dataset.i][t.dataset.k] = Math.max(3, +t.value || 10); if (t.dataset.on !== undefined) renderBl(); dirty(); };
/* trascina e rilascia: mouse, dito e penna */
(function () { const box = $('#blocchi'); let drag = null;
 box.addEventListener('pointerdown', e => { const g = e.target.closest('[data-grip]'); if (!g) return; e.preventDefault();
  const el = g.closest('.blk'), r = el.getBoundingClientRect(), ph = document.createElement('div'); ph.className = 'blk-ph'; ph.style.height = r.height + 'px';
  el.parentNode.insertBefore(ph, el); el.classList.add('drag'); el.style.width = r.width + 'px'; el.style.top = r.top + 'px'; el.style.left = r.left + 'px';
  drag = { el, ph, from: +g.dataset.grip, dy: e.clientY - r.top }; try { g.setPointerCapture(e.pointerId); } catch (x) {} });
 box.addEventListener('pointermove', e => { if (!drag) return; e.preventDefault(); drag.el.style.top = (e.clientY - drag.dy) + 'px';
  const sib = Array.prototype.filter.call(box.querySelectorAll('.blk'), b => b !== drag.el);
  let before = null; for (const b of sib) { const r = b.getBoundingClientRect(); if (e.clientY < r.top + r.height / 2) { before = b; break; } }
  if (before) box.insertBefore(drag.ph, before); else { const last = sib[sib.length - 1]; if (last) last.after(drag.ph); }
  if (e.clientY < 70) window.scrollBy(0, -12); else if (e.clientY > innerHeight - 70) window.scrollBy(0, 12); });
 const end = () => { if (!drag) return; const kids = Array.prototype.filter.call(box.children, c => c.classList.contains('blk-ph') || (c.classList.contains('blk') && c !== drag.el));
  const to = kids.indexOf(drag.ph), from = drag.from; drag = null;
  if (to >= 0 && to !== from) { const m = S.blocchi.splice(from, 1)[0]; S.blocchi.splice(to, 0, m); dirty(); }
  renderBl(); };
 box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
})();

/* scritte del video */
const TIPI = { titolo: 'Titolo grande', luogo: 'Nome del luogo', miele: 'Festival dei mieli', finale: 'Chiusura' };
function renderCues() { $('#cues').innerHTML = S.cues.map((c, i) => `<div class="cue"><input type="number" min="0" max="999" step="0.1" value="${+c.a}" data-ci="${i}" data-ck="a" aria-label="Da secondo"><input type="number" min="0" max="999" step="0.1" value="${+c.b}" data-ci="${i}" data-ck="b" aria-label="A secondo"><select data-ci="${i}" data-ck="tipo" aria-label="Tipo di scritta">${Object.entries(TIPI).map(([k, v]) => `<option value="${k}"${k === c.tipo ? ' selected' : ''}>${v}</option>`).join('')}</select><div class="tt"><input type="text" value="${esc(c.t)}" data-ci="${i}" data-ck="t" aria-label="Testo"><input type="text" value="${esc(c.s || '')}" placeholder="Seconda riga (facoltativa)" data-ci="${i}" data-ck="s" aria-label="Seconda riga"></div><button class="btn s" data-cp="${i}">Prova</button><button class="x" data-cx="${i}" aria-label="Elimina">×</button></div>`).join(''); }
$('#cues').onchange = e => { const t = e.target, i = t.dataset.ci; if (i === undefined) return; const k = t.dataset.ck; S.cues[+i][k] = (k === 'a' || k === 'b') ? +t.value : t.value; dirty(); };
$('#cues').onclick = e => { const p = e.target.closest('[data-cp]'), x = e.target.closest('[data-cx]');
 if (x) { if (!confirmBox(x, 'Togliere questa scritta?')) return; S.cues.splice(+x.dataset.cx, 1); renderCues(); dirty(); return; }
 if (p) { const c = S.cues[+p.dataset.cp], vi = LW.build().findIndex(s => s.k === 'vc'); if (vi < 0) { toast('Il video del comune è spento nella scaletta'); return; } go('anteprima'); LW.show(vi); setTimeout(() => LW.seekVideo(c.a), 80); } };
$('#cueAdd').onclick = () => { const l = S.cues[S.cues.length - 1], a = l ? Math.min(110, +l.b + 2) : 0; S.cues.push({ a, b: a + 7, tipo: 'luogo', t: 'Nuovo luogo' }); renderCues(); dirty(); };

/* ---------- tema e giorno/notte ---------- */
function renderTema() { const t = S.tema || 'none';
 $('#temaSel').innerHTML = LW.TEMI.map(x => `<option value="${x[0]}"${x[0] === t ? ' selected' : ''}>Tema: ${x[1]}</option>`).join('');
 $('#temi').innerHTML = LW.TEMI.map(x => `<button data-t="${x[0]}" aria-pressed="${x[0] === t}"><b>${x[1]}</b><span>${x[2]}</span></button>`).join('');
 const f = LW.festa(), el = $('#sug'); if (f && t !== f[0] && !renderTema.no) { el.hidden = false; el.querySelector('span').textContent = `Siamo sotto ${f[1]}: vuoi attivare il tema sullo schermo?`; el.dataset.t = f[0]; } else el.hidden = true;
 $$('#look button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === (S.look || 'auto')));
}
const setTema = t => { S.tema = t; renderTema(); dirty(); };
$('#temaSel').onchange = e => setTema(e.target.value);
$('#temi').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { setTema(b.dataset.t); toast('Tema cambiato'); } };
$('#sugOk').onclick = () => { setTema($('#sug').dataset.t); toast('Tema attivato'); };
$('#sugNo').onclick = () => { renderTema.no = true; renderTema(); };
$('#look').onclick = e => { const b = e.target.closest('[data-l]'); if (b) { S.look = b.dataset.l; renderTema(); dirty(); } };

/* ---------- giorno e notte ---------- */
let dnMode = 'sole';
function renderDn() { const O = S.orari || { mode: 'sole', chiaro: '07:30', scuro: '17:30' }; dnMode = O.mode || 'sole';
 $$('#dnMode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === dnMode)); $('#dnOre').hidden = dnMode !== 'fissi';
 $('#dnChiaro').value = O.chiaro || '07:30'; $('#dnScuro').value = O.scuro || '17:30';
 $('#dnInfo').textContent = dnMode === 'fissi' ? 'Chiaro dalle ' + $('#dnChiaro').value + ', scuro dalle ' + $('#dnScuro').value + '.' : 'Oggi cambia all\u2019alba e al tramonto, calcolati dal meteo. Dall\u2019Anteprima puoi anche bloccarlo sempre chiaro o sempre scuro.'; }
$$('#dnMode button').forEach(b => b.onclick = () => { dnMode = b.dataset.m; $$('#dnMode button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#dnOre').hidden = dnMode !== 'fissi'; $('#dnInfo').textContent = dnMode === 'fissi' ? 'Scegli le ore e premi Salva.' : 'Cambia all\u2019alba e al tramonto, calcolati dal meteo.'; });
$('#dnForm').onsubmit = e => { e.preventDefault(); S.orari = { mode: dnMode, chiaro: $('#dnChiaro').value || '07:30', scuro: $('#dnScuro').value || '17:30' }; if (S.look !== 'auto') S.look = 'auto'; renderDn(); renderTema(); dirty(); toast('Orari salvati'); };

/* ---------- chiave ---------- */
$('#keyForm').onsubmit = async e => { e.preventDefault(); const v = $('#key').value.trim(); if (!v) return; token = v;
 try { const j = await gh('data/config.json'); sha = j.sha; try { localStorage.setItem('lw_token', v); } catch (er) {} $('#key').value = ''; stato('ok'); keyInfo(); toast('Chiave salvata su questo dispositivo');
  S = JSON.parse(unb64(j.content)); all(); }
 catch (er) { token = ''; stato('chiave'); } };
$('#keyOut').onclick = () => { try { localStorage.removeItem('lw_token'); } catch (e) {} token = ''; stato('ro'); keyInfo(); toast('Chiave tolta da questo dispositivo'); };
function keyInfo() { $('#keyInfo').textContent = token ? 'Chiave salvata su questo dispositivo. Le modifiche vanno sullo schermo.' : 'La inserisci una volta su ogni dispositivo e resta salvata solo lì. Senza chiave la regia si apre ma non può cambiare lo schermo.'; }

/* quando torni sulla regia, ricarica i dati più recenti (così non sovrascrivi modifiche fatte altrove) */
document.addEventListener('visibilitychange', async () => {
 if (document.visibilityState !== 'visible' || !token || saving || saveT && $('#stato').textContent.startsWith('…')) return;
 try { const j = await gh('data/config.json'); if (j.sha !== sha) { sha = j.sha; S = JSON.parse(unb64(j.content)); all(); } } catch (e) {}
 loadFarm(); loadRif();
});
/* versione nuova del sito: la regia si ricarica da sola se non stai modificando */
const VER = (document.querySelector('script[src*="regia.js"]').src.match(/v=(\d+)/) || [])[1];
setInterval(async () => { try { const v = (await (await fetch('../versione.txt?t=' + Date.now(), { cache: 'no-store' })).text()).trim(); if (v && VER && v !== VER && !saving && !$('#stato').textContent.startsWith('…') && !document.activeElement.matches('input,textarea,select')) location.reload(); } catch (e) {} }, 5 * 60 * 1000);
/* ---------- avvio ---------- */
function all() {
 LW.setState(S); renderEv(); renderAv(); renderFeste(); renderFmRf(); renderNews(); renderBl(); renderCues(); renderTema(); renderDn(); keyInfo();
 $('#covT').value = S.cover.t; $('#covS').value = S.cover.s; $('#nNum').value = S.nNum || 10; LW.refresh();
}
$('#avDa').value = T(); $('#avA').value = addD(T(), 2);
LW.init({ el, base: '../', onSlide: renderList });
(async () => {
 await load();
 try { NEWS = await (await fetch('../data/news.json?t=' + Date.now(), { cache: 'no-store' })).json(); LW.setNews(NEWS); } catch (e) {}
 LWDati.meteo().then(m => { LW.setMeteo(m); LW.refresh(); });
 all(); fit(); loadFarm(); loadRif();
})();
$('#avvCopia').onclick = () => { const t = $('#avvTopic').textContent; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Nome copiato: incollalo nell\'app ntfy'), () => toast('Tieni premuto sul nome per copiarlo')); };
/* ---------- cosa passa davvero sul ledwall ----------
   Lo schermo manda un segnale ogni 10 minuti (pagina in onda + scaletta).
   Qui si calcola dove è arrivato adesso, contando i secondi di ogni pagina. */
(function () {
 const TOP = 'lw-sommariva-r7Kq2Vb9mX4', MAX = 25 * 60 * 1000; let last = null, stimato = -1, stimRest = 0, sync = true;
 function ora(t) { const d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
 function poll() {
  fetch('https://ledwall-ponte.info-area30.workers.dev/stato?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(m => {
   if (m && m.sl && m.sl.length && typeof m.t === 'number' && (!last || m.t > last.t)) last = m;
   draw();
  }).catch(() => { $('#ondaS').textContent = 'Non riesco a leggere il segnale: controlla internet su questo dispositivo.'; });
 }
 function draw() {
  const pt = $('#ondaPt'), L = $('#ondaL'), S2 = $('#ondaS'), go = $('#ondaGo');
  if (!last) { pt.className = 'pt'; L.textContent = 'Nessun segnale dallo schermo'; S2.textContent = 'Lo schermo manda un segnale ogni 10 minuti. Se dura più di mezz\'ora, il ledwall è spento, senza internet o sta mostrando altro su VNNOX.'; go.hidden = true; stimato = -1; return; }
  const age = Date.now() - last.t, sl = last.sl, tot = sl.reduce((a, x) => a + x[1], 0) * 1000;
  let i = Math.min(last.i, sl.length - 1), rest = last.e + age;
  if (tot > 0) { rest = rest % tot; let g = 0; while (rest >= sl[i][1] * 1000 && g < 500) { rest -= sl[i][1] * 1000; i = (i + 1) % sl.length; g++; } }
  stimato = i; stimRest = rest;
  const hm = new Date().toTimeString().slice(0, 5), notte = hm >= '23:59' || hm < '06:10';
  if (age > MAX && notte) { pt.className = 'pt'; L.textContent = 'Spento di notte, come programmato'; S2.textContent = 'Lo schermo nero va dalle 23:59 alle 6:10. Ultimo segnale alle ' + ora(last.t) + '. Niente avvisi in questo orario.'; go.hidden = true; return; }
  if (age > MAX) { pt.className = 'pt ko'; L.textContent = 'Nessun segnale da ' + Math.round(age / 60000) + ' minuti'; S2.textContent = 'Ultimo alle ' + ora(last.t) + ': l\'ultima pagina vista era “' + sl[Math.min(last.i, sl.length - 1)][0] + '”. Il ledwall potrebbe essere spento o senza internet.'; go.hidden = true; return; }
  pt.className = 'pt ok'; L.textContent = sl[i][0] + ' · ' + Math.max(1, Math.round(sl[i][1] - rest / 1000)) + ' s alla prossima';
  S2.textContent = 'Pagina ' + (i + 1) + ' di ' + sl.length + ' · calcolata dal segnale delle ' + ora(last.t) + (last.v ? ' · versione ' + last.v : '');
  go.hidden = false;
  if (sync && LW.slides().length) { sync = false; allinea(true); }
 }
 function allinea(auto) { if (!last || stimato < 0) return false; const want = last.sl[stimato], P = LW.slides();
  let j = P.findIndex((x, k) => k === stimato && String(x.l || x.k).slice(0, 30) === want[0]); if (j < 0) j = P.findIndex(x => String(x.l || x.k).slice(0, 30) === want[0]);
  if (j < 0) { if (!auto) toast('Quella pagina non è nell\'anteprima di questo dispositivo'); return false; }
  LW.show(j); setTimeout(() => LW.avanza(stimRest + 300), 300); if (!auto) toast('Anteprima sulla stessa pagina del ledwall'); return true; }
 $('#ondaGo').onclick = () => allinea(false);
 poll(); setInterval(poll, 60 * 1000); setInterval(draw, 1000);
 document.addEventListener('visibilitychange', () => { if (!document.hidden) { sync = true; poll(); } });
})();
})();
