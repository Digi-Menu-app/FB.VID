// FB.VID — La Sede. Una nuova app: apri e sei nell'ufficio. Gli agenti lavorano dal vivo,
// tu decidi dai pannelli senza uscire mai dalla Sede.
import { vistaOutput } from '../banco.js?v=21';

const URL_SB = 'https://pwtevmagvvasteqtdpce.supabase.co';
const CHIAVE_SB = 'sb_publishable_9nwywHtWMOLkIrtCBafv-Q_IQJ28WbN';
// supabase e l'ufficio 3D si scaricano insieme, non uno dopo l'altro
const [modSb, { Mondo, REPARTI }] = await Promise.all([window.__SB_MOCK ? null : import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'), window.__MONDO_IMPORT ? window.__MONDO_IMPORT() : import('./mondo.js?v=3')]);
const sb = window.__SB_MOCK ?? modSb.createClient(URL_SB, CHIAVE_SB);

// ---------- piccoli attrezzi ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vibra = (ms = 8) => { try { navigator.vibrate?.(ms); } catch {} };
const fa = (d) => { const m = Math.max(0, Math.round((Date.now() - new Date(d)) / 60000)); return m < 1 ? 'adesso' : m < 60 ? `${m} min fa` : m < 1440 ? `${Math.round(m / 60)} h fa` : `${Math.round(m / 1440)} g fa`; };
const soldi = (n) => Number(n || 0).toFixed(2).replace('.', ',');
function toast(t, tipo = '') { const n = document.createElement('div'); n.className = 'toast ' + tipo; n.textContent = t; $('#ui').appendChild(n); requestAnimationFrame(() => n.classList.add('su')); setTimeout(() => { n.classList.remove('su'); setTimeout(() => n.remove(), 400); }, 2600); }
const conferma = (testo, si = 'Sì', no = 'Annulla') => new Promise((ok) => {
  const v = document.createElement('div'); v.className = 'conferma'; v.innerHTML = `<div class="cf"><p>${esc(testo)}</p><div class="cf-az"><button class="b ghost" data-n>${esc(no)}</button><button class="b oro" data-s>${esc(si)}</button></div></div>`;
  $('#ui').appendChild(v); requestAnimationFrame(() => v.classList.add('su'));
  const fine = (x) => { v.classList.remove('su'); setTimeout(() => v.remove(), 250); ok(x); };
  $('[data-s]', v).onclick = () => fine(true); $('[data-n]', v).onclick = () => fine(false); v.onclick = (e) => e.target === v && fine(false);
});

const FASI = { idea: 'Idea', progetto: 'Progetto', approvazione_progetto: 'Progetto da approvare', ricerca: 'Ricerca', copione: 'Copione', approvazione_copione: 'Copione da leggere', scene: 'Scene', voce: 'Voce', immagini: 'Immagini', immagini_da_capo: 'Immagini', correzione: 'Correzione', approvazione_storyboard: 'Storyboard da guardare', montaggio: 'Montaggio', in_montaggio: 'Montaggio', controllo: 'Controllo', approvazione_finale: 'Da guardare', pronto: 'Pronto', pubblicato: 'Pubblicato', scartato: 'Scartato', errore: 'Fermo' };
const IN_LAVORO = ['progetto', 'ricerca', 'copione', 'scene', 'voce', 'immagini', 'immagini_da_capo', 'correzione', 'montaggio', 'in_montaggio', 'controllo'];
const ICONE = {
  sede: '<svg viewBox="0 0 24 24"><path d="M3 21V9l9-6 9 6v12h-6v-7H9v7z"/></svg>',
  video: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="13" height="14" rx="3"/><path d="m16 10 5-3v10l-5-3z"/></svg>',
  storie: '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>',
  pubblica: '<svg viewBox="0 0 24 24"><path d="m3 7 9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10"/></svg>',
  altro: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
  chiudi: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  indietro: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  giu: '<svg viewBox="0 0 24 24"><path d="M12 4v12m-5-5 5 5 5-5M5 20h14"/></svg>',
  copia: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
};

// ---------- stato ----------
const S = { canali: [], canale: (() => { try { return localStorage.getItem('fbvid_canale'); } catch { return null; } })(), agenti: [], video: [], lavori: [], idee: [], registro: [], numeri: {}, red: {}, sup: {}, pagina: 'sede', pila: [] };
const SPECIALI = [{ codice: 'supervisore', nome: 'Supervisore', ruolo: 'Controlla la catena ogni mezz’ora', colore: '#a78bfa' }, { codice: 'scout', nome: 'Scout', ruolo: 'Cerca storie nuove con foto vere', colore: '#22d3ee' }];
const agente = (c) => S.agenti.find((a) => a.codice === c) || SPECIALI.find((a) => a.codice === c) || { codice: c, nome: c, ruolo: '', colore: '#94a3b8' };
let mondo = null; const prima = new Map();
const M = () => (mondo && mondo.ok ? mondo : null); // l'ufficio 3D, solo quando è pronto

// ---------- link firmati alle anteprime private (una richiesta per tutte) ----------
const firmati = new Map(), inArrivo = new Set(), daFirmare = new Set(); let firmaT = null;
function conUrl(o) {
  if (!o) return o; const json = JSON.stringify(o), RE = /sb:\/\/anteprime\/([^"\\]+)/g;
  const valido = (p) => { const x = firmati.get(p); return x && x.scade > Date.now() + 600000; };
  const manca = [...new Set([...json.matchAll(RE)].map((m) => m[1]))].filter((p) => !valido(p) && !inArrivo.has(p));
  if (manca.length) { manca.forEach((p) => { inArrivo.add(p); daFirmare.add(p); }); clearTimeout(firmaT); firmaT = setTimeout(firma, 60); }
  return JSON.parse(json.replace(RE, (_, p) => firmati.get(p)?.url || ''));
}
async function firma() {
  const l = [...daFirmare]; daFirmare.clear(); let nuovi = 0;
  for (let k = 0; k < l.length; k += 200) { const pz = l.slice(k, k + 200); try { const { data } = await sb.storage.from('anteprime').createSignedUrls(pz, 21600); (data || []).forEach((d) => { if (d.signedUrl) { firmati.set(d.path, { url: d.signedUrl, scade: Date.now() + 21600000 }); nuovi++; } }); } catch {} pz.forEach((p) => inArrivo.delete(p)); }
  if (nuovi) { arredi(); ridisegnaPannello(); if (S.pagina !== 'sede') pagine[S.pagina]?.(true); }
}
const videoDi = (v) => { const o = conUrl(v.output) || {}; const mt = conUrl(S.lavori.find((x) => x.video_id === v.id && x.agente === 'montatore')?.output) || {}; return { src: o['Anteprima per telefono'] || mt.video, hd: o['Video completo HD (per YouTube)'] || o['Video completo'] || mt.download, poster: mt.fotogrammi?.[Math.min(2, (mt.fotogrammi?.length || 1) - 1)] || mt.poster, durata: mt.durata }; };
const copertinaDi = (v) => conUrl(v.metadati?.copertine)?.youtube?.[0]?.url || videoDi(v).poster;

// =====================================================================
// AVVIO
// =====================================================================
async function avvio() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return accesso();
  S.utente = session.user;
  guscio();
  const barra = $('#avvio .barra i'), sotto = $('#avvio .sotto');
  const passo = (f, t) => { if (barra) barra.style.width = Math.round(10 + f * 85) + '%'; if (sotto && t) sotto.textContent = t; };
  passo(0, 'Collego i dati…');
  mondo = new Mondo($('#mondo'), { onTocca: tocca, onCarica: (f, t) => passo(0.3 + f * 0.7, t) });
  const apri = () => { $('#avvio')?.classList.add('via'); setTimeout(() => $('#avvio')?.remove(), 700); };
  await carica(); passo(0.3, 'Arrivano gli agenti…'); hud();
  ascolta(); setInterval(() => { leggiNumeri(); applica(); }, 60000);
  // se l'ufficio 3D ci mette troppo, entri lo stesso: i pannelli funzionano e gli agenti arrivano appena pronti
  const lento = setTimeout(() => { apri(); toast('L’ufficio 3D sta ancora caricando…'); }, 15000);
  try {
    await mondo.pronto;
    mondo.agenti([...S.agenti.filter((a) => a.attivo), ...SPECIALI]);
    applica(true); arredi();
  } catch (e) {
    console.error(e); mondo = null; document.body.classList.add('senza-3d');
    toast('La Sede 3D non parte su questo dispositivo: ' + (e.message || e), 'err');
  }
  clearTimeout(lento); passo(1); setTimeout(apri, 200);
  benvenuto();
}

function accesso() {
  $('#avvio')?.remove();
  $('#ui').innerHTML = `<div class="accesso"><div class="acc-box"><div class="logo">FB<span>.</span>VID</div><p>La Sede · entra nel tuo ufficio</p>
    <input id="email" type="email" placeholder="Email" autocomplete="username"><input id="pw" type="password" placeholder="Password" autocomplete="current-password">
    <button class="b oro" id="entra">Entra</button><div class="err" id="err"></div></div></div>`;
  const entra = async () => { $('#err').textContent = ''; const { error } = await sb.auth.signInWithPassword({ email: $('#email').value.trim(), password: $('#pw').value }); if (error) return ($('#err').textContent = 'Email o password non corrette.'); location.reload(); };
  $('#entra').onclick = entra; $('#pw').addEventListener('keydown', (e) => { if (e.key === 'Enter') entra(); });
}

async function carica() {
  const { data: canali } = await sb.from('fv_canali').select('*').order('ordine'); S.canali = canali || [];
  if (!S.canali.find((c) => c.id === S.canale)) S.canale = (S.canali.find((c) => c.stato === 'attivo') || S.canali[0])?.id || null;
  let qv = sb.from('fv_video').select('*').order('creato_il', { ascending: false }); if (S.canale) qv = qv.eq('canale_id', S.canale);
  const [a, v, l, r] = await Promise.all([sb.from('fv_agenti').select('*').order('ordine'), qv, sb.from('fv_agente_lavoro').select('*').order('ordine'), sb.from('fv_registro').select('*').order('creato_il', { ascending: false }).limit(40)]);
  const social = (x) => /tiktok|instagram/i.test(`${x.nome || ''} ${x.codice || ''} ${x.reparto || ''}`);
  S.agenti = (a.data || []).filter((x) => !social(x)); S.video = v.data || [];
  const veri = new Set(S.agenti.map((x) => x.codice)); S.lavori = (l.data || []).filter((x) => veri.has(x.agente));
  S.registro = (r.data || []).filter((x) => S.video.some((v) => v.id === x.video_id));
  await leggiNumeri(true);
}
let letti = 0;
async function leggiNumeri(forza) {
  if (!forza && Date.now() - letti < 50000) return; letti = Date.now();
  const inizio = new Date(); inizio.setUTCDate(1); inizio.setUTCHours(0, 0, 0, 0);
  const [{ data: sp }, { data: imp }, { data: sup }] = await Promise.all([sb.from('fv_spese').select('usd').gte('creato_il', inizio.toISOString()), sb.from('fv_impostazioni').select('valore').eq('chiave', 'redazione').maybeSingle(), sb.from('fv_impostazioni').select('valore').eq('chiave', 'supervisore').maybeSingle()]);
  S.spesa = (sp || []).reduce((x, y) => x + Number(y.usd), 0); S.red = { attiva: true, magazzino: 3, budget_mese_usd: 25, ...(imp?.valore || {}) }; S.sup = sup?.valore || {};
  hud();
}

let ricT = null;
function ricarica() { clearTimeout(ricT); ricT = setTimeout(async () => { await carica(); M()?.agenti([...S.agenti.filter((a) => a.attivo), ...SPECIALI]); applica(); arredi(); ridisegnaPannello(); if (S.pagina !== 'sede') pagine[S.pagina]?.(true); }, 350); }
function ascolta() {
  sb.channel('sede')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'fv_video' }, () => ricarica())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'fv_agenti' }, () => ricarica())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'fv_agente_lavoro' }, (p) => { const n = p.new; if (!n?.id) return; const i = S.lavori.findIndex((x) => x.id === n.id); i >= 0 ? (S.lavori[i] = n) : S.lavori.push(n); clearTimeout(ascolta.t); ascolta.t = setTimeout(() => { applica(); arredi(); ridisegnaPannello(); }, 300); })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'fv_registro' }, (p) => { if (!S.video.some((v) => v.id === p.new.video_id)) return; S.registro.unshift(p.new); S.registro.length = Math.min(S.registro.length, 60); M()?.fumetto(p.new.agente, p.new.messaggio); ticker(p.new); })
    .subscribe();
}

// =====================================================================
// DAI DATI ALLA SEDE: chi lavora, chi passa il lavoro a chi, cosa si vede negli uffici
// =====================================================================
function tuoi() {
  const t = [];
  for (const v of S.video) {
    const pk = v.metadati?.pacchetto && v.metadati?.shorts_stato === 'fatto';
    if (v.fase === 'approvazione_progetto') t.push({ v, perche: 'Progetto pronto: decidi prima di spendere', bott: 'Guarda il progetto', fa: 'progetto' });
    else if (v.fase === 'approvazione_finale') t.push({ v, perche: 'Video montato: guardalo e approvalo', bott: 'Guarda', fa: 'guarda' });
    else if (v.fase === 'errore') t.push({ v, perche: String(v.errore || 'Produzione ferma').slice(0, 110), bott: 'Risolvi', fa: 'errore', rosso: true });
    else if (v.fase === 'pronto') t.push({ v, perche: pk ? 'Pronto da pubblicare: video, Short, copertine e testi' : 'Pronto · pacchetto in preparazione', bott: pk ? 'Pubblica' : 'Guarda', fa: pk ? 'pacchetto' : 'guarda', oro: pk });
    else if (['approvazione_copione', 'approvazione_storyboard'].includes(v.fase)) t.push({ v, perche: FASI[v.fase], bott: 'Apri', fa: 'classica' });
  }
  return t;
}
function applica(iniziale = false) {
  if (!M()) return;
  const vivi = new Set(S.video.filter((x) => !['scartato', 'pubblicato'].includes(x.fase)).map((x) => x.id));
  const righe = S.lavori.filter((l) => vivi.has(l.video_id));
  const partiti = [];
  for (const a of S.agenti.filter((x) => x.attivo)) {
    const sue = righe.filter((x) => x.agente === a.codice);
    const r = sue.find((x) => x.stato === 'al_lavoro') || sue.find((x) => x.stato === 'errore' && S.video.find((v) => v.id === x.video_id)?.fase === 'errore') || null;
    const stato = r?.stato || 'in_attesa';
    if (!iniziale && prima.get(a.codice) !== 'al_lavoro' && stato === 'al_lavoro') partiti.push(a);
    prima.set(a.codice, stato);
    mondo.stato(a.codice, { stato, progresso: r?.progresso || 0 });
    a._su = r ? S.video.find((v) => v.id === r.video_id) : null; a._riga = r;
  }
  const min = S.sup.ultimo_controllo ? (Date.now() - new Date(S.sup.ultimo_controllo)) / 60000 : 999;
  mondo.stato('supervisore', { stato: min < 3 ? 'al_lavoro' : 'in_attesa' });
  partiti.forEach((a) => a.dipende_da && setTimeout(() => mondo.consegna(a.dipende_da, a.codice), 400));
  const att = S.agenti.filter((a) => prima.get(a.codice) === 'al_lavoro');
  const t = tuoi().filter((x) => x.fa !== 'pacchetto' && x.fa !== 'guarda' || x.v.fase === 'approvazione_finale');
  const inCorso = S.video.find((v) => IN_LAVORO.includes(v.fase));
  mondo.pensiero(att.length > 1 ? `Coordino ${att.length} agenti · “${(inCorso?.titolo || '').split(':')[0].slice(0, 34)}”` : att.length ? `${att[0].nome} al lavoro · “${(att[0]._su?.titolo || '').split(':')[0].slice(0, 30)}”` : S.video.some((v) => v.fase === 'errore') ? 'Una produzione è ferma: serve te' : t.length ? `Aspetto le tue decisioni · ${t.length}` : 'In ascolto · tutto in ordine');
  hud();
}
function arredi() {
  if (!M()) return;
  const inCorso = S.video.find((v) => IN_LAVORO.includes(v.fase)) || S.video.find((v) => v.fase !== 'scartato');
  mondo.bacheca(inCorso?.titolo || '');
  const conta = (f) => S.video.filter(f).length;
  S.numeri = { inLavoro: conta((v) => IN_LAVORO.includes(v.fase)), daGuardare: conta((v) => String(v.fase).startsWith('approvazione')), pronti: conta((v) => v.fase === 'pronto'), spesa: soldi(S.spesa), budget: S.red.budget_mese_usd };
  mondo.tv(S.numeri);
  // foto scelte dal Photo Editor (la produzione più recente che ne ha)
  for (const v of S.video) { const o = conUrl(S.lavori.find((l) => l.video_id === v.id && l.agente === 'photo_editor')?.output); const u = (o?.immagini || []).map((m) => m.url).filter(Boolean); if (u.length >= 4) { mondo.foto(u.slice(0, 12)); break; } }
  const cop = S.video.flatMap((v) => { const c = conUrl(v.metadati?.copertine); return [...(c?.youtube || []).map((x) => x.url), ...(c?.instagram?.copertina ? [] : [])]; }).filter(Boolean);
  if (cop.length) mondo.copertine(cop.slice(0, 9));
  const p = S.video.map((v) => videoDi(v).poster).find(Boolean); if (p) mondo.anteprima(p);
}

// =====================================================================
// GUSCIO: barra a sinistra, numeri in alto, "Tocca a te", attività che scorre
// =====================================================================
function guscio() {
  $('#ui').innerHTML = `
    <nav class="rail" id="rail"><div class="r-logo">FB<span>.</span></div>
      ${[['sede', 'Sede'], ['video', 'Video'], ['storie', 'Storie'], ['pubblica', 'Pubblica'], ['altro', 'Altro']].map(([k, t]) => `<button data-p="${k}" class="${k === 'sede' ? 'on' : ''}">${ICONE[k]}<span>${t}</span>${k === 'pubblica' ? '<b class="pallino" id="nPub"></b>' : ''}</button>`).join('')}
      <i class="r-luce" id="rLuce"></i></nav>
    <div class="hud" id="hud">
      <button class="h-pill" id="hLive"><i class="live"></i><span><b id="hLav">0</b> al lavoro</span></button>
      <button class="h-pill spesa" id="hSpesa"><span class="h-k">Spesa del mese</span><span><b id="hSp">–</b> / <span id="hBud">25</span> $</span><span class="h-barra"><i id="hBar"></i></span></button>
    </div>
    <div class="ticker" id="ticker"></div>
    <button class="tuo" id="tuo"><span class="n" id="tuoN">0</span><span class="t"><b>Tocca a te</b><span id="tuoS">Niente da fare</span></span></button>
    <div class="zoom"><button id="zMeno" aria-label="Allontana">−</button><button id="zSede" aria-label="Tutta la sede">${ICONE.sede}</button><button id="zPiu" aria-label="Avvicina">+</button></div>
    <aside class="pannello" id="pan"><div class="p-maniglia"></div><div class="p-testa"><button class="p-ind" id="pInd">${ICONE.indietro}</button><div class="p-tit" id="pTit"></div><button class="p-x" id="pX">${ICONE.chiudi}</button></div><div class="p-corpo" id="pCorpo"></div></aside>
    <section class="pagina" id="pagina"></section>`;
  $$('#rail [data-p]').forEach((b) => (b.onclick = () => { vibra(); vai(b.dataset.p); }));
  $('#tuo').onclick = () => { vibra(); apri('tuoi'); };
  $('#hSpesa').onclick = $('#hLive').onclick = () => { vibra(); tocca({ tipo: 'cervello' }); };
  $('#pX').onclick = chiudiPannello; $('#pInd').onclick = indietro;
  $('#zSede').onclick = () => { vibra(); chiudiPannello(); M()?.inquadra('sede'); };
  const zoom = (f) => { if (!M()) return; const C = mondo.C, t = mondo.O.target; const d = C.position.clone().sub(t).multiplyScalar(f); if (d.length() < 5 || d.length() > 62) return; mondo.volo = { p0: C.position.clone(), t0: t.clone(), p1: t.clone().add(d), t1: t.clone(), s: 0, d: 0.45 }; mondo.ultimoTocco = performance.now(); };
  $('#zPiu').onclick = () => zoom(0.72); $('#zMeno').onclick = () => zoom(1.35);
  trascina($('#pan'));
  luceRail();
  addEventListener('resize', luceRail);
}
function luceRail() { const b = $(`#rail [data-p="${S.pagina}"]`), l = $('#rLuce'); if (!b || !l) return; const vert = innerHeight > innerWidth && innerWidth < 700; l.style.transform = vert ? `translateX(${b.offsetLeft + b.offsetWidth / 2 - 18}px)` : `translateY(${b.offsetTop + b.offsetHeight / 2 - 18}px)`; }

// numeri che salgono e scendono contando
function conta(el, a) { if (!el) return; const da = parseFloat(String(el.dataset.v || '0').replace(',', '.')) || 0, aa = parseFloat(String(a).replace(',', '.')) || 0; el.dataset.v = aa; const dec = String(a).includes(',') ? 2 : 0; const t0 = performance.now(); const f = (t) => { const k = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - k, 3); el.textContent = (da + (aa - da) * e).toFixed(dec).replace('.', ','); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }
function hud() {
  if (!$('#hud')) return;
  const lav = S.agenti.filter((a) => prima.get(a.codice) === 'al_lavoro').length;
  conta($('#hLav'), lav); $('#hLive').classList.toggle('on', lav > 0);
  conta($('#hSp'), soldi(S.spesa)); $('#hBud').textContent = S.red.budget_mese_usd || 25;
  const pct = Math.min(100, (S.spesa / (S.red.budget_mese_usd || 25)) * 100); $('#hBar').style.width = pct + '%'; $('#hSpesa').classList.toggle('alto', pct > 90);
  const t = tuoi(); const n = t.filter((x) => x.fa !== 'guarda' || x.v.fase === 'approvazione_finale').length;
  const N = $('#tuoN'); if (N.textContent !== String(n)) { N.textContent = n; $('#tuo').classList.remove('balza'); void $('#tuo').offsetWidth; $('#tuo').classList.add('balza'); }
  $('#tuo').classList.toggle('vuoto', !n);
  const pr = t.filter((x) => x.fa === 'progetto').length, gu = t.filter((x) => x.fa === 'guarda').length, pu = t.filter((x) => x.fa === 'pacchetto').length, er = t.filter((x) => x.rosso).length;
  $('#tuoS').textContent = n ? [er && `${er} ferm${er > 1 ? 'i' : 'o'}`, gu && `${gu} da guardare`, pr && `${pr} progett${pr > 1 ? 'i' : 'o'}`, pu && `${pu} da pubblicare`].filter(Boolean).join(' · ') : 'Tutto in ordine';
  const np = $('#nPub'); np.textContent = pu || ''; np.classList.toggle('on', !!pu);
  if (!$('#ticker').children.length) S.registro.slice(0, 3).reverse().forEach((r) => ticker(r, true));
}
function ticker(r, quieto) {
  const t = $('#ticker'); if (!t) return; const a = agente(r.agente);
  const el = document.createElement('div'); el.className = 'tk ' + (r.livello || ''); el.style.setProperty('--c', a.colore);
  el.innerHTML = `<i></i><b>${esc(a.nome)}</b><span>${esc(r.messaggio)}</span><em>${fa(r.creato_il)}</em>`;
  el.onclick = () => tocca({ tipo: 'agente', codice: r.agente });
  t.appendChild(el); if (!quieto) requestAnimationFrame(() => el.classList.add('su')); else el.classList.add('su');
  while (t.children.length > 3) t.firstElementChild.remove();
}

// =====================================================================
// NAVIGAZIONE: tocchi nella Sede e pagine
// =====================================================================
function tocca(o) {
  vibra(6);
  if (o.tipo === 'vuoto') { if ($('#pan').classList.contains('su') && S.pila.at(-1)?.tipo !== 'tuoi') { chiudiPannello(); } return; }
  if (S.pagina !== 'sede') vai('sede');
  if (o.tipo === 'reparto') { M()?.inquadra('reparto', o.id); apri('reparto', o.id, true); }
  if (o.tipo === 'agente') { M()?.inquadra('agente', o.codice); apri('agente', o.codice, true); }
  if (o.tipo === 'cervello') { M()?.inquadra('cervello'); apri('cervello', null, true); }
}
function vai(p) {
  if (p === S.pagina && p !== 'sede') return chiudiPagina();
  S.pagina = p; $$('#rail [data-p]').forEach((b) => b.classList.toggle('on', b.dataset.p === p)); luceRail();
  if (p === 'sede') return chiudiPagina();
  if (p === 'altro') { S.pagina = 'sede'; $$('#rail [data-p]').forEach((b) => b.classList.toggle('on', b.dataset.p === 'sede')); luceRail(); return apri('altro'); }
  chiudiPannello(true);
  const pg = $('#pagina'); pg.classList.add('su'); document.body.classList.add('con-pagina'); pagine[p]();
}
function chiudiPagina() { $('#pagina').classList.remove('su'); document.body.classList.remove('con-pagina'); S.pagina = 'sede'; $$('#rail [data-p]').forEach((b) => b.classList.toggle('on', b.dataset.p === 'sede')); luceRail(); }

// ---------- pannello laterale con pila (indietro) ----------
function apri(tipo, id = null, nuovo = false) {
  if (nuovo) S.pila = [];
  if (S.pila.at(-1)?.tipo !== tipo || S.pila.at(-1)?.id !== id) S.pila.push({ tipo, id });
  disegnaPannello(true);
}
function indietro() { vibra(); S.pila.pop(); if (!S.pila.length) return chiudiPannello(); const p = S.pila.at(-1); if (p.tipo === 'reparto') M()?.inquadra('reparto', p.id); if (p.tipo === 'agente') M()?.inquadra('agente', p.id); if (p.tipo === 'cervello') M()?.inquadra('cervello'); disegnaPannello(true); }
function chiudiPannello(quieto) {
  const p = $('#pan'); if (!p?.classList.contains('su')) return; p.classList.remove('su'); document.body.classList.remove('con-pannello'); S.pila = [];
  $$('video,audio', p).forEach((m) => m.pause());
  if (!quieto && M() && mondo.vista.tipo !== 'sede') mondo.inquadra('sede');
}
function ridisegnaPannello() { if ($('#pan')?.classList.contains('su')) disegnaPannello(false); }
function disegnaPannello(anima) {
  const p = $('#pan'), cima = S.pila.at(-1); if (!cima) return;
  const c = $('#pCorpo');
  if ($$('video,audio', c).some((m) => !m.paused) && !anima) return; // non si interrompe un video che stai guardando
  const r = PANNELLI[cima.tipo](cima.id); if (!r) return chiudiPannello();
  const firma = r.tit + r.html; if (!anima && c._f === firma) return; c._f = firma;
  $('#pTit').innerHTML = r.tit; p.style.setProperty('--acc', r.col || '#f59e0b');
  const scroll = c.scrollTop; c.innerHTML = r.html; if (!anima) c.scrollTop = scroll; else { c.scrollTop = 0; c.classList.remove('entra'); void c.offsetWidth; c.classList.add('entra'); }
  $('#pInd').classList.toggle('on', S.pila.length > 1);
  p.classList.toggle('largo', !!r.largo);
  if (!p.classList.contains('su')) { p.classList.add('su'); document.body.classList.add('con-pannello'); }
  r.monta?.(c);
}
// trascina per chiudere: verso destra in orizzontale, verso il basso in verticale
function trascina(el) {
  let s = null;
  el.addEventListener('pointerdown', (e) => { if (e.target.closest('button,a,input,textarea,video,audio,select,.h-scroll')) return; const c = $('#pCorpo'); s = { x: e.clientX, y: e.clientY, sc: c.scrollTop, id: e.pointerId, mosso: false }; });
  el.addEventListener('pointermove', (e) => {
    if (!s || e.pointerId !== s.id) return; const vert = matchMedia('(orientation: portrait)').matches && innerWidth < 700; const d = vert ? e.clientY - s.y : e.clientX - s.x; const altro = vert ? Math.abs(e.clientX - s.x) : Math.abs(e.clientY - s.y);
    if (!s.mosso && (d < 12 || altro > d || (vert && s.sc > 0))) return; s.mosso = true; el.style.transition = 'none'; el.style.transform = vert ? `translateY(${Math.max(0, d)}px)` : `translateX(${Math.max(0, d)}px)`; s.d = d;
  });
  const fine = () => { if (!s) return; el.style.transition = ''; el.style.transform = ''; if (s.mosso && s.d > 110) chiudiPannello(); s = null; };
  el.addEventListener('pointerup', fine); el.addEventListener('pointercancel', fine);
}

// =====================================================================
// I PANNELLI ("banner"): ognuno pensato per quello che serve in quel momento
// =====================================================================
const anel = (p, col, dim = 44) => { const C = 2 * Math.PI * 18; return `<svg class="anello" viewBox="0 0 44 44" style="width:${dim}px;height:${dim}px;--c:${col}"><circle cx="22" cy="22" r="18"/><circle cx="22" cy="22" r="18" class="v" style="stroke-dasharray:${C};stroke-dashoffset:${C * (1 - p / 100)}"/></svg>`; };
const statoAg = (a) => { const s = prima.get(a.codice) || 'in_attesa'; return s === 'al_lavoro' ? `<span class="st lav">al lavoro${a._riga?.progresso ? ' · ' + a._riga.progresso + '%' : ''}</span>` : s === 'errore' ? '<span class="st err">fermo</span>' : '<span class="st">libero</span>'; };
const avatar = (a, grande) => `<div class="av ${grande ? 'g' : ''}" style="--c:${a.colore}"><span>${esc((a.nome || '?')[0])}</span>${prima.get(a.codice) === 'al_lavoro' ? anel(a._riga?.progresso || 8, a.colore, grande ? 64 : 46) : ''}</div>`;
// la produzione "giusta" per un agente: quella su cui lavora, altrimenti l'ultima dove ha prodotto qualcosa
const rigaPer = (codice, vid) => { const l = S.lavori.filter((x) => x.agente === codice && (vid ? x.video_id === vid : true) && (x.output || x.stato === 'al_lavoro')); return l.find((x) => x.stato === 'al_lavoro') || l.sort((a, b) => new Date(b.aggiornato_il || 0) - new Date(a.aggiornato_il || 0))[0] || null; };
const uscito = (codice) => { const r = rigaPer(codice); if (!r?.output) return '<div class="vuoto-p">Ancora niente: appena lavora, qui vedi cosa produce.</div>'; const v = S.video.find((x) => x.id === r.video_id); return `<div class="uscito-v">da “${esc((v?.titolo || '').split(':')[0])}” · ${fa(r.aggiornato_il || v?.aggiornato_il)}</div><div class="banco">${vistaOutput(conUrl(r.output))}</div>`; };

const PANNELLI = {
  reparto(id) {
    const r = REPARTI.find((x) => x.id === id); const ags = r.agenti.map(agente).filter((a) => a.nome);
    const lav = ags.filter((a) => prima.get(a.codice) === 'al_lavoro');
    const scelto = S.sceltoRep?.[id] && ags.some((a) => a.codice === S.sceltoRep[id]) ? S.sceltoRep[id] : (lav[0] || ags.find((a) => rigaPer(a.codice)?.output) || ags[0])?.codice;
    return { col: r.col, tit: `<span class="pt-k" style="color:${r.col}">Reparto</span><b>${esc(r.titolo)}</b>`, html: `
      <p class="p-desc">${esc(r.desc)}</p>
      <div class="p-stato ${lav.length ? 'on' : ''}"><i></i>${lav.length ? `${lav.length === 1 ? 'Un agente' : lav.length + ' agenti'} al lavoro adesso` : 'Nessuno al lavoro: tempo libero'}</div>
      <div class="sez">La squadra</div>
      <div class="lista-ag">${ags.map((a, i) => `<button class="ag-riga" data-ag="${a.codice}" style="--i:${i};--c:${a.colore}">${avatar(a)}<div class="ag-t"><b>${esc(a.nome)}</b><span>${esc(a.ruolo || '')}</span>${a._su && prima.get(a.codice) === 'al_lavoro' ? `<em>su “${esc(a._su.titolo.split(':')[0])}”</em>` : ''}</div>${statoAg(a)}</button>`).join('')}</div>
      <div class="sez">Cosa è uscito</div>
      ${ags.length > 1 ? `<div class="chips">${ags.map((a) => `<button data-sc="${a.codice}" class="${a.codice === scelto ? 'on' : ''}" style="--c:${a.colore}">${esc(a.nome)}</button>`).join('')}</div>` : ''}
      ${uscito(scelto)}`,
    monta: (c) => { $$('[data-ag]', c).forEach((b) => (b.onclick = () => { vibra(); M()?.inquadra('agente', b.dataset.ag); apri('agente', b.dataset.ag); })); $$('[data-sc]', c).forEach((b) => (b.onclick = () => { vibra(); (S.sceltoRep ||= {})[id] = b.dataset.sc; disegnaPannello(false); })); } };
  },
  agente(codice) {
    const a = agente(codice); const r = M()?.repartoDi(codice);
    const det = SPECIALI.some((x) => x.codice === codice) ? speciale(codice) : '';
    const detti = S.registro.filter((x) => x.agente === codice).slice(0, 6);
    return { col: a.colore, tit: `<span class="pt-k" style="color:${a.colore}">${esc(r?.titolo || '')}</span><b>${esc(a.nome)}</b>`, html: `
      <div class="ag-testa">${avatar(a, true)}<div><b>${esc(a.nome)}</b><span>${esc(a.ruolo || '')}</span>${statoAg(a)}</div></div>
      ${a._su && prima.get(codice) === 'al_lavoro' ? `<div class="su-cosa"><span>Sta lavorando su</span><b>${esc(a._su.titolo)}</b><div class="barra-p"><i style="width:${a._riga?.progresso || 5}%;--c:${a.colore}"></i></div></div>` : ''}
      ${det}
      ${detti.length ? `<div class="sez">Ultime cose dette</div><div class="detti">${detti.map((d, i) => `<div class="detto ${d.livello || ''}" style="--i:${i}"><p>${esc(d.messaggio)}</p><em>${fa(d.creato_il)}</em></div>`).join('')}</div>` : ''}
      ${det ? '' : `<div class="sez">Cosa ha prodotto</div>${uscito(codice)}`}` };
  },
  cervello() {
    const N = S.numeri, sp = S.spesa || 0, bud = S.red.budget_mese_usd || 25, pct = Math.min(100, (sp / bud) * 100);
    const inCorso = S.video.filter((v) => IN_LAVORO.includes(v.fase) || v.metadati?.shorts_stato === 'in_corso');
    const min = S.sup.ultimo_controllo ? Math.round((Date.now() - new Date(S.sup.ultimo_controllo)) / 60000) : null;
    const catena = (v) => { const ag = S.lavori.filter((l) => l.video_id === v.id).sort((a, b) => a.ordine - b.ordine); return `<div class="catena">${ag.map((l) => { const a = agente(l.agente); return `<div class="anel ${l.stato}" style="--c:${a.colore}" title="${esc(a.nome)}"><i></i><span>${esc(a.nome)}</span></div>`; }).join('')}</div>`; };
    return { col: '#38bdf8', tit: '<span class="pt-k" style="color:#7dd3fc">Il centro di tutto</span><b>Cervello</b>', html: `
      <div class="cerv-pensa"><span class="onda"></span><b>${esc($('.tag-cerv span')?.textContent || '')}</b></div>
      <div class="numeri">${[['In lavorazione', N.inLavoro], ['Da guardare', N.daGuardare], ['Pronti', N.pronti]].map(([k, v], i) => `<div style="--i:${i}"><b>${v ?? 0}</b><span>${k}</span></div>`).join('')}</div>
      <div class="budget ${pct > 90 ? 'alto' : ''}"><div><span>Spesa di ${new Date().toLocaleDateString('it-IT', { month: 'long' })}</span><b>${soldi(sp)} $ <small>su ${bud} $</small></b></div><div class="b-bar"><i style="width:${pct}%"></i></div><em>Restano ${soldi(Math.max(0, bud - sp))} $ · circa ${Math.max(0, Math.floor((bud - sp) / 4.5))} video</em></div>
      <div class="sez">Redazione automatica</div>
      <div class="riga-info"><i class="${S.red.attiva ? 'ok' : ''}"></i><span>${S.red.attiva ? 'Attiva: prepara i video da sola, tu approvi i progetti' : 'In pausa'}</span></div>
      <div class="riga-info"><i class="${min !== null && min < 90 ? 'ok' : 'no'}"></i><span>Supervisore: ${min === null ? 'in attesa del primo controllo' : `${esc(S.sup.esito || 'tutto regolare')} · ${min < 2 ? 'adesso' : min < 60 ? min + ' min fa' : Math.round(min / 60) + ' h fa'}`}</span></div>
      ${inCorso.length ? `<div class="sez">La catena in questo momento</div>${inCorso.map((v) => `<div class="cat-v"><b>${esc(v.titolo.split(':')[0])}</b><span>${esc(FASI[v.fase] || '')}</span>${catena(v)}</div>`).join('')}` : '<div class="sez">La catena</div><div class="vuoto-p">Nessun video in lavorazione. Quando approvi un progetto, qui vedi il lavoro passare da un agente all’altro.</div>'}` };
  },
  tuoi() {
    const t = tuoi(); S._tuoi = t;
    return { col: '#f59e0b', tit: '<span class="pt-k">Le tue decisioni</span><b>Tocca a te</b>', html: t.length ? `<div class="tuoi">${t.map((x, i) => `
      <div class="tu-card ${x.rosso ? 'rosso' : ''}" style="--i:${i}"><div class="tu-cop">${copertinaDi(x.v) ? `<img src="${esc(copertinaDi(x.v))}" alt="">` : `<span>${ICONE.video}</span>`}</div>
        <div class="tu-t"><b>${esc(x.v.titolo)}</b><span>${esc(x.perche)}</span><button class="b ${x.rosso ? 'rosso' : x.oro || x.fa !== 'guarda' ? 'oro' : ''}" data-t="${i}">${x.fa === 'pacchetto' ? ICONE.pubblica : x.fa === 'guarda' ? ICONE.play : ''}${esc(x.bott)}</button></div></div>`).join('')}</div>`
      : '<div class="tutto-ok"><div class="spunta">✓</div><b>Niente da fare per te</b><span>Gli agenti lavorano da soli. Ti avviso io quando serve una tua decisione.</span></div>',
    monta: (c) => $$('[data-t]', c).forEach((b) => (b.onclick = () => { vibra(); fai(S._tuoi[+b.dataset.t]); })) };
  },
  progetto(id) {
    const v = S.video.find((x) => x.id === id); if (!v) return null; const p = v.metadati?.progetto || {};
    const lista = (a) => (a || []).map((x) => `<li>${esc(typeof x === 'string' ? x : `${x.atto}: ${x.contenuto}`)}</li>`).join('');
    return { col: '#f59e0b', largo: true, tit: '<span class="pt-k">Progetto da approvare</span><b>' + esc(v.titolo) + '</b>', html: `
      ${p.in_breve ? `<p class="pr-breve">${esc(p.in_breve)}</p>` : ''}
      ${p.gancio ? `<blockquote class="pr-gancio">“${esc(p.gancio)}”</blockquote>` : ''}
      ${p.esempi?.length ? `<div class="sez">Foto vere che esistono già</div><div class="pr-foto h-scroll">${p.esempi.map((e) => `<a href="${esc(e.pagina || e.url)}" target="_blank" rel="noopener"><img src="${esc(e.url)}" alt="" loading="lazy"></a>`).join('')}</div>` : ''}
      ${p.materiale ? `<div class="pr-mat ${p.materiale_ok === false ? 'scarso' : ''}">${esc(p.materiale)}</div>` : ''}
      ${p.struttura?.length ? `<div class="sez">Il racconto</div><ol class="pr-l">${lista(p.struttura)}</ol>` : ''}
      ${p.momenti_forti?.length ? `<div class="sez">Momenti forti</div><ul class="pr-l">${lista(p.momenti_forti)}</ul>` : ''}
      ${p.short?.length ? `<div class="sez">Short e Reel</div><ul class="pr-l">${lista(p.short)}</ul>` : ''}
      ${p.rischi ? `<div class="sez">Rischi</div><p class="p-desc">${esc(p.rischi)}</p>` : ''}
      <div class="costo">Se approvi: ${esc(p.costo_stimato || 'circa 4,5 $')} e gli agenti fanno tutto il resto da soli. Se scarti, non si spende altro.</div>
      <div class="azioni-f"><button class="b oro" data-f="ricerca">Approva e produci</button><button class="b" data-f="progetto">Rifai il progetto</button><button class="b ghost rosso" data-f="scartato">Scarta</button></div>`,
    monta: (c) => $$('[data-f]', c).forEach((b) => (b.onclick = () => cambiaFase(v, b.dataset.f, b))) };
  },
  errore(id) {
    const v = S.video.find((x) => x.id === id); if (!v) return null; const rip = v.metadati?.ripresa && v.metadati.ripresa !== 'ricerca' ? v.metadati.ripresa : null;
    return { col: '#ef4444', tit: '<span class="pt-k" style="color:#fca5a5">Produzione ferma</span><b>' + esc(v.titolo) + '</b>', html: `
      <div class="errore-box">${esc(v.errore || 'Si è fermata senza un motivo scritto.')}</div>
      <div class="azioni-f col">${v.metadati?.budget ? '<button class="b oro" data-x="budget">Aggiungi 2 $ e continua</button>' : `${rip ? `<button class="b oro" data-f="${rip}">Riprendi da dove si è fermata</button>` : ''}<button class="b ${rip ? '' : 'oro'}" data-f="ricerca">Ricomincia da capo (circa 1,5 $)</button>`}<button class="b ghost rosso" data-f="scartato">Scarta</button></div>`,
    monta: (c) => { $$('[data-f]', c).forEach((b) => (b.onclick = () => cambiaFase(v, b.dataset.f, b))); $('[data-x]', c) && ($('[data-x]', c).onclick = async () => { const m = { ...(v.metadati || {}), budget_extra: Number(v.metadati?.budget_extra || 0) + 2, budget: false }; await sb.from('fv_video').update({ fase: v.metadati?.ripresa || 'ricerca', errore: null, metadati: m }).eq('id', v.id); toast('Budget aumentato: gli agenti ripartono'); chiudiPannello(); ricarica(); }); } };
  },
  pacchetto(id) { return pacchetto(id); },
  altro() {
    const notOk = typeof Notification !== 'undefined' && Notification.permission === 'granted';
    return { col: '#94a3b8', tit: '<span class="pt-k">Impostazioni e altro</span><b>Altro</b>', html: `
      <div class="ag-testa"><div class="av g" style="--c:#f59e0b"><span>${esc((S.utente?.email || '?')[0].toUpperCase())}</span></div><div><b>${esc(S.utente?.email || '')}</b><span>Amministratore</span></div></div>
      <div class="sez">Canale</div><div class="chips">${S.canali.map((c) => `<button data-c="${c.id}" class="${c.id === S.canale ? 'on' : ''}" style="--c:${c.colore || '#f59e0b'}">${esc(c.nome)}</button>`).join('')}</div>
      <div class="sez">Strumenti</div>
      <div class="menu">${notOk ? '' : '<button id="aNot"><b>🔔 Attiva le notifiche</b><span>Ti avviso io quando un video è pronto o si ferma qualcosa</span></button>'}
        <a href="../classica.html#impostazioni"><b>⚙️ Impostazioni della fabbrica</b><span>Voce, budget, manuale degli agenti (app classica)</span></a>
        <a href="../classica.html#agenti"><b>🧑‍💼 Gestisci gli agenti</b><span>Accendi, spegni, assumi (app classica)</span></a>
        <a href="../classica.html"><b>↩︎ Apri l'app classica</b><span>Tutte le schede di prima, se ti servono</span></a>
        <button id="aEsci" class="rosso"><b>Esci</b></button></div>`,
    monta: (c) => { $$('[data-c]', c).forEach((b) => (b.onclick = async () => { S.canale = b.dataset.c; try { localStorage.setItem('fbvid_canale', S.canale); } catch {} chiudiPannello(); await carica(); applica(); arredi(); toast('Canale cambiato'); })); $('#aEsci', c).onclick = async () => { await sb.auth.signOut(); location.reload(); }; $('#aNot', c) && ($('#aNot', c).onclick = attivaNotifiche); } };
  },
};

function speciale(codice) {
  if (codice === 'supervisore') { const min = S.sup.ultimo_controllo ? Math.round((Date.now() - new Date(S.sup.ultimo_controllo)) / 60000) : null; return `<div class="su-cosa"><span>Ultimo controllo</span><b>${min === null ? 'In attesa del primo giro' : min < 2 ? 'Adesso' : min < 60 ? min + ' minuti fa' : Math.round(min / 60) + ' ore fa'}</b><p class="p-desc">${esc(S.sup.esito || 'Ogni mezz’ora guarda la catena: riparte ciò che si è fermato, ti avvisa se serve.')}</p></div>`; }
  const n = S.idee.filter((i) => ['proposta', 'approvata'].includes(i.stato)).length;
  return `<div class="su-cosa"><span>Storie in attesa</span><b>${n || '–'}</b><p class="p-desc">Cerca storie nuove quando ne restano poche e controlla che ci siano abbastanza foto vere prima di proportele.</p></div>`;
}

async function fai(x) {
  if (x.fa === 'progetto') return apri('progetto', x.v.id);
  if (x.fa === 'errore') return apri('errore', x.v.id);
  if (x.fa === 'pacchetto') return apri('pacchetto', x.v.id);
  if (x.fa === 'guarda') return teatro(x.v.id);
  location.href = '../classica.html#produzioni';
}
async function cambiaFase(v, fase, b) {
  if (fase === 'scartato' && !(await conferma('Scartare questo video? Gli agenti ne prepareranno un altro al suo posto.', 'Scarta'))) return;
  if (fase === 'ricerca' && v.fase === 'errore' && !(await conferma('Ricominciare da capo rifà ricerca e copione (circa 1,5 $). Continuare?', 'Ricomincia'))) return;
  if (b) { b.disabled = true; b.classList.add('attesa'); }
  vibra(14);
  const { error } = await sb.from('fv_video').update({ fase, errore: null }).eq('id', v.id);
  if (error) { if (b) { b.disabled = false; b.classList.remove('attesa'); } return toast('Non riuscito: riprova', 'err'); }
  v.fase = fase;
  toast({ ricerca: 'Approvato: gli agenti partono', progetto: 'Il progetto si rifà', pronto: 'Approvato: è tra i pronti', pubblicato: 'Segnato come pubblicato', scartato: 'Scartato', approvazione_finale: 'Rimesso da guardare' }[fase] || 'Fatto', 'ok');
  if (fase === 'ricerca') { const r = agente('ricercatore'); if (r) { M()?.fumetto('ricercatore', 'Ricevuto! Parto con la ricerca'); } }
  $('.teatro')?.querySelector('[data-chiudi]')?.click();
  chiudiPannello(); ricarica(); hud();
}

// ---------- il teatro: guardi il video a tutto schermo e decidi ----------
function teatro(id) {
  const v = S.video.find((x) => x.id === id); if (!v) return; const x = videoDi(v); const sh = conUrl(v.metadati?.shorts) || [];
  const az = { approvazione_finale: '<button class="b oro" data-f="pronto">Approva</button><button class="b ghost rosso" data-f="scartato">Scarta</button>', pronto: `${v.metadati?.pacchetto ? `<button class="b oro" data-x="pk">${ICONE.pubblica}Pacchetto</button>` : ''}<button class="b" data-f="pubblicato">Segna pubblicato</button>`, pubblicato: '<button class="b" data-f="pronto">Non ancora pubblicato</button>', scartato: '<button class="b" data-f="approvazione_finale">Recupera</button>' }[v.fase] || '';
  const el = document.createElement('div'); el.className = 'teatro';
  el.innerHTML = `<div class="te-box"><button class="te-x" data-chiudi>${ICONE.chiudi}</button>
    <div class="te-vid">${x.src ? `<video src="${esc(x.src)}" ${x.poster ? `poster="${esc(x.poster)}"` : ''} controls playsinline autoplay></video>` : '<div class="vuoto-p">Anteprima in arrivo…</div>'}</div>
    <div class="te-lato"><span class="pt-k">${esc(FASI[v.fase] || '')}${x.durata ? ' · ' + esc(x.durata) : ''}</span><h2>${esc(v.titolo)}</h2>
      <div class="azioni-f col">${az}</div>
      ${x.hd ? `<a class="b ghost" href="${esc(x.hd)}" target="_blank" rel="noopener">${ICONE.giu}Scarica HD</a>` : ''}
      ${sh.length ? `<div class="sez">Short e Reel</div><div class="te-short h-scroll">${sh.map((s, i) => `<button data-sh="${i}">${s.poster ? `<img src="${esc(s.poster)}" alt="">` : ''}<span>${esc(s.durata || '')}</span></button>`).join('')}</div>` : ''}
      ${v.piano?.length && ['approvazione_finale', 'pronto'].includes(v.fase) ? '<button class="b ghost" data-x="qc">🔍 Ripassa dal controllo qualità <small>~0,30 $</small></button>' : ''}
    </div></div>`;
  $('#ui').appendChild(el); requestAnimationFrame(() => el.classList.add('su'));
  const chiudi = () => { $$('video', el).forEach((m) => m.pause()); el.classList.remove('su'); setTimeout(() => el.remove(), 320); };
  $('[data-chiudi]', el).onclick = chiudi; el.onclick = (e) => e.target === el && chiudi();
  $$('[data-f]', el).forEach((b) => (b.onclick = () => cambiaFase(v, b.dataset.f, b)));
  $('[data-x="pk"]', el) && ($('[data-x="pk"]', el).onclick = () => { chiudi(); apri('pacchetto', v.id, true); });
  $('[data-x="qc"]', el) && ($('[data-x="qc"]', el).onclick = async () => { if (!(await conferma('Ripassare il video dal controllo qualità? Si rifanno solo le scene fuori regola, poi si rimonta.', 'Ripassa'))) return; const { error } = await sb.from('fv_video').update({ fase: 'correzione', errore: null, metadati: { ...(v.metadati || {}), revisione: true } }).eq('id', v.id); if (error) return toast('Non riuscito', 'err'); chiudi(); toast('Mandato al controllo qualità', 'ok'); ricarica(); });
  $$('[data-sh]', el).forEach((b) => (b.onclick = () => { const s = sh[+b.dataset.sh]; const vd = $('.te-vid', el); vd.classList.add('vert'); vd.innerHTML = `<video src="${esc(s.video)}" ${s.poster ? `poster="${esc(s.poster)}"` : ''} controls playsinline autoplay></video>`; }));
}

// ---------- pacchetto di pubblicazione: per ogni piattaforma il file e i testi ----------
function pacchetto(id) {
  const v = S.video.find((x) => x.id === id); const pk = conUrl(v?.metadati?.pacchetto); if (!pk) return null;
  const cp = (window.__copia = {}); let k = 0;
  const testo = (nome, t) => { if (!t) return ''; const key = 'c' + k++; cp[key] = Array.isArray(t) ? t.join(', ') : t; return `<div class="tx"><div class="tx-t"><span>${nome}</span><button class="b mini" data-copia="${key}">${ICONE.copia}Copia</button></div><div class="tx-c">${esc(cp[key])}</div></div>`; };
  const giu = (u, nome) => (u ? `<a class="b oro" href="${esc(u)}" target="_blank" rel="noopener" download>${ICONE.giu}${nome}</a>` : '');
  const sImg = (u, n) => (u ? `${u}${u.includes('?') ? '&' : '?'}download=${encodeURIComponent(n)}` : '');
  const yt = pk.youtube || {}, cop = pk.copertine;
  const blocco = (cl, ic, tit, corpo, i) => `<div class="pk ${cl}" style="--i:${i}"><div class="pk-t"><span class="pk-ic">${ic}</span><b>${tit}</b></div>${corpo}</div>`;
  let i = 0;
  return { col: '#22c55e', largo: true, tit: '<span class="pt-k" style="color:#86efac">Pacchetto pubblicazione</span><b>' + esc(v.titolo) + '</b>', html: `
    <p class="p-desc">Per ogni posto: scarica, copia, pubblica. Nient'altro.</p>
    ${blocco('yt', '▶', 'YouTube · video lungo', giu(yt.video, 'Scarica il video HD') + testo('Titolo', yt.titolo) + testo('Descrizione', yt.descrizione) + testo('Tag', yt.tag), i++)}
    ${cop?.youtube?.length ? blocco('cop', '🖼', 'Copertine YouTube', `<div class="pk-cop h-scroll">${cop.youtube.map((c, j) => `<a href="${esc(c.hd || sImg(c.url, `copertina-${j + 1}.jpg`))}" target="_blank" rel="noopener"><img src="${esc(c.url)}" alt="">${j === 0 ? '<em>⭐ Consigliata</em>' : ''}<span>${c.voto ? c.voto + '/10' : ''}</span></a>`).join('')}</div><p class="nota">Tocca una copertina per scaricarla.</p>`, i++) : ''}
    ${cop?.instagram ? blocco('ig', '◎', 'Instagram · carosello', `<div class="pk-ig h-scroll">${[cop.instagram.copertina, ...(cop.instagram.carosello || [])].filter(Boolean).map((u, j) => `<a href="${esc(cop.instagram.hd?.[j] || sImg(u, `instagram-${j + 1}.jpg`))}" target="_blank" rel="noopener"><img src="${esc(u)}" alt=""><span>${j + 1}</span></a>`).join('')}</div>${testo('Didascalia', cop.instagram.didascalia)}`, i++) : ''}
    ${(pk.shorts || []).map((s) => blocco('sh', '📱', `Short ${s.n}${s.durata ? ' · ' + esc(s.durata) : ''}`, `<div class="pk-sh">${s.poster ? `<img src="${esc(s.poster)}" alt="">` : ''}<div>${giu(s.hd || s.video, 'Scarica lo Short')}</div></div><div class="pk-tab"><span>YouTube Shorts</span></div>${testo('Titolo', s.youtube_titolo)}${testo('Descrizione', s.youtube_descrizione)}<div class="pk-tab"><span>TikTok</span></div>${testo('Didascalia', s.tiktok)}<div class="pk-tab"><span>Instagram Reel</span></div>${testo('Didascalia', s.instagram)}`, i++)).join('')}
    <div class="azioni-f"><button class="b oro" data-f="pubblicato">✓ Ho pubblicato tutto</button></div>`,
  monta: (c) => $$('[data-f]', c).forEach((b) => (b.onclick = () => cambiaFase(v, b.dataset.f, b))) };
}
document.addEventListener('click', async (e) => { const b = e.target.closest?.('[data-copia]'); if (!b) return; try { await navigator.clipboard.writeText(window.__copia?.[b.dataset.copia] || ''); b.classList.add('fatto'); b.lastChild.textContent = 'Copiato'; vibra(12); setTimeout(() => { b.classList.remove('fatto'); b.lastChild.textContent = 'Copia'; }, 1600); } catch { toast('Tieni premuto sul testo per copiarlo'); } });

// =====================================================================
// PAGINE grandi sopra la Sede: Video, Storie, Pubblica
// =====================================================================
const pagine = {
  video(quieto) {
    S.fV ||= 'guardare';
    const F = [['guardare', 'Da guardare', (v) => v.fase === 'approvazione_finale'], ['lavoro', 'In lavorazione', (v) => IN_LAVORO.includes(v.fase) || v.fase === 'approvazione_progetto'], ['pronti', 'Pronti', (v) => v.fase === 'pronto'], ['pubblicati', 'Pubblicati', (v) => v.fase === 'pubblicato'], ['scartati', 'Scartati', (v) => v.fase === 'scartato']];
    const f = F.find((x) => x[0] === S.fV); const lista = S.video.filter(f[2]);
    pagina('Video', 'Tutto quello che esce dalla Sede', `<div class="filtri">${F.map(([k, n, fn]) => `<button data-fv="${k}" class="${k === S.fV ? 'on' : ''}">${n}<b>${S.video.filter(fn).length}</b></button>`).join('')}</div>
      <div class="griglia">${lista.map((v, i) => { const x = videoDi(v), c = copertinaDi(v); const lav = S.lavori.find((l) => l.video_id === v.id && l.stato === 'al_lavoro'); return `<button class="vcard" data-v="${v.id}" style="--i:${i}"><div class="vc-img">${c ? `<img src="${esc(c)}" alt="" loading="lazy">` : '<div class="vc-ph"></div>'}${x.durata ? `<em>${esc(x.durata)}</em>` : ''}${x.src ? `<span class="vc-play">${ICONE.play}</span>` : ''}</div><b>${esc(v.titolo)}</b><span class="vc-f">${esc(FASI[v.fase] || '')}${lav ? ` · ${esc(agente(lav.agente).nome)} ${lav.progresso || 0}%` : ''}</span>${lav ? `<div class="barra-p"><i style="width:${lav.progresso || 4}%;--c:${agente(lav.agente).colore}"></i></div>` : ''}</button>`; }).join('') || '<div class="vuoto-p">Niente qui per adesso.</div>'}</div>`, quieto);
    $$('[data-fv]').forEach((b) => (b.onclick = () => { vibra(); S.fV = b.dataset.fv; pagine.video(); }));
    $$('#pagina [data-v]').forEach((b) => (b.onclick = () => { vibra(); const v = S.video.find((x) => x.id === b.dataset.v); if (v.fase === 'approvazione_progetto') { chiudiPagina(); apri('progetto', v.id, true); } else if (IN_LAVORO.includes(v.fase)) { chiudiPagina(); const l = S.lavori.find((x) => x.video_id === v.id && x.stato === 'al_lavoro'); if (l) tocca({ tipo: 'agente', codice: l.agente }); else tocca({ tipo: 'cervello' }); } else teatro(v.id); }));
  },
  async storie(quieto) {
    S.fS ||= 'dafare';
    if (!quieto || !S.idee.length) { let q = sb.from('fv_idee').select('*').order('punteggio', { ascending: false, nullsFirst: false }).order('creato_il', { ascending: false }); if (S.canale) q = q.or(`canale_id.eq.${S.canale},canale_id.is.null`); const { data } = await q; S.idee = data || []; }
    const G = { dafare: ['approvata', 'proposta', 'in_produzione'], fatte: ['fatta'], scartate: ['scartata'] }; const ord = { approvata: 0, proposta: 1, in_produzione: 2 };
    const lista = S.idee.filter((i) => G[S.fS].includes(i.stato)).sort((a, b) => (ord[a.stato] ?? 9) - (ord[b.stato] ?? 9));
    pagina('Storie', 'Lo Scout le trova, controlla che ci siano foto vere, tu scegli', `<div class="filtri">${[['dafare', 'Da fare'], ['fatte', 'Fatte'], ['scartate', 'Scartate']].map(([k, t]) => `<button data-fs="${k}" class="${k === S.fS ? 'on' : ''}">${t}<b>${S.idee.filter((i) => G[k].includes(i.stato)).length}</b></button>`).join('')}<button class="b oro piccolo" id="nuovaS">+ Nuova storia</button></div>
      <div class="storie">${lista.map((i, k) => `<div class="storia" style="--i:${k}">${i.punteggio ? (() => { const p = i.punteggio > 10 ? i.punteggio : i.punteggio * 10; return `<div class="punti">${anel(p, p >= 80 ? '#22c55e' : p >= 60 ? '#f59e0b' : '#94a3b8', 52)}<b>${i.punteggio}</b></div>`; })() : '<div class="punti"><b>•</b></div>'}
        <div class="st-t"><b>${esc(i.titolo)}</b>${i.descrizione ? `<p>${esc(i.descrizione)}</p>` : ''}${i.motivo ? `<p class="mot">${esc(i.motivo)}</p>` : ''}<span class="or">${i.origine === 'scout' ? 'Trovata dallo Scout' : 'Tua idea'}${i.stato === 'approvata' ? ' · <b class="pri">in priorità</b>' : i.stato === 'in_produzione' ? ' · <b class="pri">in produzione</b>' : ''}</span></div>
        <div class="st-az">${i.stato === 'proposta' ? `<button class="b oro" data-ok="${i.id}">Metti in priorità</button><button class="b ghost" data-no="${i.id}">Scarta</button>` : i.stato === 'approvata' ? `<button class="b ghost" data-no="${i.id}">Scarta</button>` : i.stato === 'scartata' ? `<button class="b ghost" data-si="${i.id}">Recupera</button>` : ''}</div></div>`).join('') || `<div class="vuoto-p">${{ dafare: 'Nessuna storia in attesa: lo Scout ne porterà di nuove.', fatte: 'Nessuna storia ancora prodotta.', scartate: 'Nessuna storia scartata.' }[S.fS]}</div>`}</div>`, quieto);
    $$('[data-fs]').forEach((b) => (b.onclick = () => { vibra(); S.fS = b.dataset.fs; pagine.storie(true); }));
    const agg = async (id, stato, msg) => { vibra(12); const el = $(`[data-ok="${id}"],[data-no="${id}"],[data-si="${id}"]`)?.closest('.storia'); el?.classList.add('esce'); await sb.from('fv_idee').update({ stato }).eq('id', id); const i = S.idee.find((x) => x.id === id); if (i) i.stato = stato; if (msg) toast(msg, 'ok'); setTimeout(() => pagine.storie(true), 260); };
    $$('[data-ok]').forEach((b) => (b.onclick = () => agg(b.dataset.ok, 'approvata', 'In priorità: sarà tra le prossime')));
    $$('[data-no]').forEach((b) => (b.onclick = () => agg(b.dataset.no, 'scartata')));
    $$('[data-si]').forEach((b) => (b.onclick = () => agg(b.dataset.si, 'proposta', 'Recuperata')));
    $('#nuovaS').onclick = () => {
      const v = document.createElement('div'); v.className = 'conferma'; v.innerHTML = `<div class="cf"><b class="cf-t">Nuova storia</b><input id="nsT" placeholder="Es. Come è nata Zara"><textarea id="nsD" placeholder="Perché funziona: il colpo di scena, cosa la rende forte"></textarea><div class="cf-az"><button class="b ghost" data-n>Annulla</button><button class="b oro" data-s>Metti in priorità</button></div></div>`;
      $('#ui').appendChild(v); requestAnimationFrame(() => v.classList.add('su')); setTimeout(() => $('#nsT', v).focus(), 200);
      const via = () => { v.classList.remove('su'); setTimeout(() => v.remove(), 250); };
      $('[data-n]', v).onclick = via; $('[data-s]', v).onclick = async () => { const titolo = $('#nsT', v).value.trim(); if (!titolo) return $('#nsT', v).focus(); await sb.from('fv_idee').insert({ titolo, descrizione: $('#nsD', v).value.trim() || null, stato: 'approvata', origine: 'sule', canale_id: S.canale || null }); via(); toast('Storia in priorità: sarà la prossima', 'ok'); pagine.storie(); };
    };
  },
  pubblica(quieto) {
    const pronti = S.video.filter((v) => v.fase === 'pronto'); const pub = S.video.filter((v) => v.fase === 'pubblicato').slice(0, 6);
    const card = (v, i) => { const ok = v.metadati?.pacchetto && v.metadati?.shorts_stato === 'fatto'; const c = copertinaDi(v); const pk = v.metadati?.pacchetto || {}; return `<button class="pcard ${ok ? '' : 'attesa'}" data-pk="${v.id}" style="--i:${i}"><div class="pc-img">${c ? `<img src="${esc(c)}" alt="">` : '<div class="vc-ph"></div>'}</div><div class="pc-t"><b>${esc(v.titolo)}</b><span>${ok ? `Video HD · ${(pk.shorts || []).length} Short · ${(v.metadati?.copertine?.youtube || []).length} copertine · testi pronti` : 'Gli agenti stanno preparando Short e testi…'}</span><div class="pc-pl"><i class="yt">YouTube</i><i class="tt">TikTok</i><i class="ig">Instagram</i></div></div><span class="pc-go">${ok ? 'Apri' : '…'}</span></button>`; };
    pagina('Pubblica', 'Tutto pronto da caricare, piattaforma per piattaforma', `${pronti.length ? `<div class="sez">Pronti da pubblicare</div><div class="plista">${pronti.map(card).join('')}</div>` : '<div class="vuoto-p">Nessun video pronto da pubblicare. Quando ne approvi uno, il pacchetto arriva qui.</div>'}
      ${pub.length ? `<div class="sez">Già pubblicati</div><div class="plista">${pub.map((v, i) => card(v, i + pronti.length)).join('')}</div>` : ''}`, quieto);
    $$('[data-pk]').forEach((b) => (b.onclick = () => { vibra(); const v = S.video.find((x) => x.id === b.dataset.pk); if (!(v.metadati?.pacchetto && v.metadati?.shorts_stato === 'fatto')) return toast('Pacchetto in preparazione'); chiudiPagina(); apri('pacchetto', v.id, true); }));
  },
};
function pagina(tit, sotto, html, quieto) {
  const p = $('#pagina'); const sc = $('.pg-corpo', p)?.scrollTop || 0;
  p.innerHTML = `<div class="pg-testa"><div><h1>${tit}</h1><p>${sotto}</p></div><button class="p-x" id="pgX">${ICONE.chiudi}</button></div><div class="pg-corpo ${quieto ? '' : 'entra'}">${html}</div>`;
  if (quieto) $('.pg-corpo', p).scrollTop = sc;
  $('#pgX').onclick = () => { vibra(); chiudiPagina(); };
}

// ---------- notifiche (stessa iscrizione dell'app classica) ----------
async function attivaNotifiche() {
  try {
    if (typeof Notification === 'undefined' || !('PushManager' in window)) return toast('Su iPhone le notifiche funzionano dall’app installata sulla Home');
    const perm = await Notification.requestPermission(); // subito, dentro il tocco (iPhone)
    if (perm !== 'granted') return toast(perm === 'denied' ? 'Notifiche bloccate nelle impostazioni del telefono' : 'Permesso non dato: riprova');
    const { data: imp } = await sb.from('fv_impostazioni').select('valore').eq('chiave', 'notifiche').maybeSingle();
    const chiave = imp?.valore?.public_key; if (!chiave) return toast('Notifiche pronte dopo il prossimo giro degli agenti');
    await navigator.serviceWorker.register('../sw.js', { scope: '../' }); const reg = await navigator.serviceWorker.ready;
    const b64 = (x) => { const p = '='.repeat((4 - (x.length % 4)) % 4); const r = atob((x + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); };
    const abb = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(chiave) }));
    const j = abb.toJSON(); const { error } = await sb.from('fv_notifiche').upsert({ endpoint: j.endpoint, chiavi: j.keys, dispositivo: navigator.userAgent.slice(0, 120) }, { onConflict: 'endpoint' });
    if (error) throw error; toast('Notifiche attive', 'ok'); ridisegnaPannello();
  } catch (e) { toast('Non riesco ad attivarle: ' + (e.message || e)); }
}

// la prima volta: due righe che spiegano come muoversi
function benvenuto() {
  let visto = false; try { visto = localStorage.getItem('sede_guida') === '1'; } catch {}
  if (visto) return;
  const g = document.createElement('div'); g.className = 'guida'; g.innerHTML = `<div class="gd"><b>Benvenuto nella Sede</b><p>☝️ Un dito: ti muovi nell'ufficio<br>✌️ Due dita: avvicini e giri<br>👆 Tocca un reparto, un agente o il Cervello</p><button class="b oro">Entra</button></div>`;
  $('#ui').appendChild(g); requestAnimationFrame(() => g.classList.add('su'));
  $('button', g).onclick = () => { try { localStorage.setItem('sede_guida', '1'); } catch {} g.classList.remove('su'); setTimeout(() => g.remove(), 300); };
}

if (window.__SB_MOCK) window.__sede = { tocca, apri, vai, teatro, S, get mondo() { return mondo; }, applica, ticker };
const errore = (m) => { const a = $('#avvio .sotto'); if (a) { a.textContent = 'Qualcosa non va: ' + m; a.style.color = '#fca5a5'; } };
addEventListener('error', (e) => errore(e.message)); addEventListener('unhandledrejection', (e) => errore(e.reason?.message || e.reason));
avvio().catch((e) => { console.error(e); errore(e.message || e); });
