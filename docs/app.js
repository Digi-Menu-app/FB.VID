import { Sala } from './sala.js?v=21';
import { Sede } from './sede.js?v=31';
import { vistaOutput, DEMO } from './banco.js?v=21';

// Chiave pubblicabile: fatta per stare nel browser. I dati sono protetti dalle regole RLS del database.
const URL_SB = 'https://pwtevmagvvasteqtdpce.supabase.co';
const CHIAVE_SB = 'sb_publishable_9nwywHtWMOLkIrtCBafv-Q_IQJ28WbN';
const sb = window.__SB_MOCK ?? (await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm')).createClient(URL_SB, CHIAVE_SB);

// ---------- utilità ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ora = (d) => new Date(d).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
const attendi = (ms) => new Promise((r) => setTimeout(r, ms));
const slug = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'agente';
const toast = (t) => { const n = document.createElement('div'); n.className = 'toast'; n.textContent = t; document.body.appendChild(n); setTimeout(() => n.remove(), 2400); };

const I = {
  oggi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="m9 15 2 2 4-4"/></svg>',
  archivio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18M8 4v5M16 4v5"/><path d="M10.5 12.5v4.5l3.8-2.25z"/></svg>',
  ufficio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="12" width="18" height="8" rx="1.5"/><path d="M8 12V9a4 4 0 0 1 8 0v3"/><circle cx="12" cy="5" r="2"/></svg>',
  produzioni: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="10" rx="1.5"/><rect x="17" y="4" width="4" height="13" rx="1.5"/></svg>',
  idee: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>',
  agenti: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17.5" cy="9" r="2.4"/><path d="M15.5 14.5A5 5 0 0 1 21 19"/></svg>',
  impostazioni: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-2.7-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3.6 15H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.1-2.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 9.7 4.4V4a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7H21a2 2 0 1 1 0 4h-.1z"/></svg>',
  canali: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M10 9.5v5l4.5-2.5z"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
  stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  piu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  altro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><circle cx="16.75" cy="16.75" r="3.4"/></svg>',
  installa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
  esci: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4"/></svg>',
  giu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
};

// ---------- telefono e app installabile ----------
const MOB = matchMedia('(max-width: 760px)');
const vibra = (ms = 8) => { try { navigator.vibrate?.(ms); } catch {} };
const ORDINE_TAB = ['oggi', 'produzioni', 'archivio', 'idee'];
let promptInstalla = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); promptInstalla = e; $$('.installa').forEach((b) => b.classList.remove('nascosto')); });
window.addEventListener('appinstalled', () => { promptInstalla = null; $$('.installa').forEach((b) => b.classList.add('nascosto')); toast('FB.VID installata'); });
const installata = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const iOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function installa() {
  if (promptInstalla) { promptInstalla.prompt(); promptInstalla.userChoice.finally(() => (promptInstalla = null)); return; }
  modale(`<h2 class="serif">Installa FB.VID</h2>
    ${iOS() ? `<ol class="passi-inst"><li>Tocca il tasto <b>Condividi</b> di Safari (il quadrato con la freccia in su)</li><li>Scorri e scegli <b>Aggiungi alla schermata Home</b></li><li>Tocca <b>Aggiungi</b>: l'icona FB.VID compare tra le tue app</li></ol>`
      : `<ol class="passi-inst"><li>Su <b>Android</b>: menu ⋮ di Chrome → <b>Installa app</b></li><li>Su <b>PC</b>: icona di installazione a destra nella barra degli indirizzi di Chrome o Edge</li></ol>`}
    <p style="color:var(--mute)">Si apre a schermo intero come un'app vera e si aggiorna da sola.</p>
    <div class="azioni"><button class="btn oro" data-chiudi>Ho capito</button></div>`);
}
if ('serviceWorker' in navigator && !window.__SB_MOCK) navigator.serviceWorker.register('sw.js').catch(() => {});
// controllo versione: se sul server c'è un'app più nuova, si ricarica da sola (anche installata sul telefono)
const VERSIONE = new URL(import.meta.url).searchParams.get('v') || '0';
async function controllaVersione() {
  if (window.__SB_MOCK) return;
  try {
    const r = await fetch('versione.json?t=' + Date.now(), { cache: 'no-store' });
    const { v } = await r.json();
    if (v && String(v) !== VERSIONE && !mediaInUso(document.body)) location.reload();
  } catch { /* offline: si riprova dopo */ }
}
setTimeout(controllaVersione, 4000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') controllaVersione(); });

const FASI = {
  idea: 'Idea', progetto: 'Progetto', approvazione_progetto: 'Progetto da approvare', ricerca: 'Ricerca', copione: 'Copione', approvazione_copione: 'Copione da approvare', scene: 'Scene', voce: 'Voce',
  immagini: 'Immagini', montaggio: 'Montaggio', controllo: 'Controllo', approvazione_finale: 'Video da approvare',
  approvazione_storyboard: 'Storyboard da approvare', correzione: 'Correzione scene', immagini_da_capo: 'Immagini da capo', in_montaggio: 'In montaggio',
  pronto: 'Pronto', pubblicato: 'Pubblicato', errore: 'Errore', scartato: 'Scartato',
};
const COLONNE = [
  { nome: 'Idee', fasi: ['idea'] },
  { nome: 'In lavorazione', fasi: ['progetto', 'ricerca', 'copione', 'scene', 'voce', 'immagini', 'immagini_da_capo', 'correzione', 'montaggio', 'in_montaggio', 'controllo'] },
  { nome: 'Tocca a te', fasi: ['approvazione_progetto', 'approvazione_copione', 'approvazione_storyboard', 'approvazione_finale', 'errore'] },
  { nome: 'Pronti', fasi: ['pronto'] },
  { nome: 'Pubblicati', fasi: ['pubblicato'] },
];
const DOVE = { claude: 'Claude API · Supabase', github: 'GitHub Actions', manuale: 'Manuale' };
const STATO = { in_attesa: 'In attesa', al_lavoro: 'Al lavoro', fatto: 'Fatto', errore: 'Errore' };
const chipFase = (f) => `<span class="chip ${['approvazione_progetto', 'approvazione_copione', 'approvazione_storyboard', 'approvazione_finale'].includes(f) ? '' : f === 'errore' ? 'err' : ['pronto', 'pubblicato'].includes(f) ? 'ok' : f === 'idea' ? 'mute' : 'run'}"><i></i>${FASI[f]}</span>`;

// ---------- stato dell'app ----------
const S = { canali: [], canale: (() => { try { return localStorage.getItem('fbvid_canale'); } catch { return null; } })(), utente: null, agenti: [], video: [], lavori: [], pagina: 'ufficio', videoUfficio: null, agenteSel: null, demo: null, feedDemo: [], demoOut: {}, pin: null };
const REP = { youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram' };
let ufficio = null, statiPrecedenti = new Map();
const agente = (c) => S.agenti.find((a) => a.codice === c) || { codice: c, nome: c, ruolo: '', colore: '#888888' };

// ---------- avvio e accesso ----------
async function avvio() {
  document.body.classList.toggle('mobile', MOB.matches);
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return schermataLogin();
  S.utente = session.user;
  guscio();
  await caricaTutto();
  ascolta();
  vai(location.hash.slice(1) || 'oggi');
}

function schermataLogin() {
  $('#radice').innerHTML = `
    <div class="login"><div class="scheda">
      <h1 class="serif">FB<span>.</span>VID</h1>
      <p>Studio di produzione AI.</p>
      <input id="email" type="email" placeholder="Email" autocomplete="username">
      <input id="password" type="password" placeholder="Password" autocomplete="current-password">
      <button class="btn oro" style="width:100%;justify-content:center;margin-top:6px" id="entra">Entra</button>
      <div class="errore" id="err"></div>
    </div></div>`;
  const entra = async () => {
    $('#err').textContent = '';
    const { error } = await sb.auth.signInWithPassword({ email: $('#email').value.trim(), password: $('#password').value });
    if (error) return ($('#err').textContent = 'Email o password non corrette.');
    avvio();
  };
  $('#entra').onclick = entra;
  $('#password').addEventListener('keydown', (e) => { if (e.key === 'Enter') entra(); });
}

function guscio() {
  document.body.classList.toggle('mobile', MOB.matches);
  if (MOB.matches) return guscioMobile();
  const voci = [['oggi', 'Oggi'], ['ufficio', 'Sala di controllo'], ['produzioni', 'Produzioni'], ['archivio', 'Archivio video'], ['idee', 'Idee'], ['agenti', 'Agenti'], ['canali', 'Canali'], ['impostazioni', 'Impostazioni']];
  $('#radice').innerHTML = `
    <div class="app">
      <aside>
        <div class="marchio serif">FB<span>.</span>VID<small>AI PRODUCTION STUDIO</small></div>
        <div class="sel-canale"><label>Canale</label><select id="selCanale"></select></div>
        <nav class="nav">${voci.map(([k, t]) => `<button data-p="${k}">${I[k]}<span>${t}</span>${k === 'produzioni' ? '<b class="conta nascosto" id="contaTuo"></b>' : ''}</button>`).join('')}</nav>
        <a class="btn sm oro" href="sede/" style="margin:0 6px 10px;justify-content:center;text-decoration:none">✨ Apri La Sede (nuova)</a>
        <button class="btn sm installa ${promptInstalla ? '' : 'nascosto'}" id="installaPc" style="margin:0 6px 10px">${I.installa} Installa l'app</button>
        <div class="utente"><div class="av">${esc(S.utente.email[0].toUpperCase())}</div><div>${esc(S.utente.email)}</div><button class="btn sm ghost" id="esci" title="Esci">Esci</button></div>
      </aside>
      <main id="pagina"></main>
    </div>`;
  $$('.nav button').forEach((b) => (b.onclick = () => vai(b.dataset.p)));
  $('#selCanale').onchange = (e) => cambiaCanale(e.target.value);
  $('#esci').onclick = esci;
  $('#installaPc').onclick = installa;
  window.onhashchange = () => { const p = location.hash.slice(1); if (p && p !== S.pagina) vai(p); };
}

async function cambiaCanale(id) {
  S.canale = id; try { localStorage.setItem('fbvid_canale', S.canale); } catch {}
  fermaDemo(); S.videoUfficio = null; await caricaTutto(); vai(S.pagina, true);
}
async function esci() { await sb.auth.signOut(); location.hash = ''; location.reload(); }

// ---------- guscio per telefono ----------
function guscioMobile() {
  const tab = [['oggi', 'Oggi'], ['produzioni', 'Produzioni'], ['archivio', 'Archivio'], ['idee', 'Idee'], ['altro', 'Altro']];
  $('#radice').innerHTML = `
    <div class="mapp">
      <header class="mtesta">
        <div class="marchio serif">FB<span>.</span>VID</div>
        <button class="mcanale" id="mCanale"><i></i><span id="mCanaleNome">…</span>${I.giu}</button>
        <div class="mlive" id="mLive" title="Agenti al lavoro"><i></i><b>0</b></div>
      </header>
      <div class="mtira" id="mTira"><div></div></div>
      <main id="pagina"></main>
      <nav class="mtab" id="mTab"><span class="mluce" id="mLuce"></span>${tab.map(([k, t]) => `<button data-p="${k}">${I[k]}<span>${t}</span>${k === 'produzioni' ? '<b class="conta nascosto" id="contaTuo"></b>' : ''}</button>`).join('')}</nav>
    </div>`;
  $$('#mTab button').forEach((b) => (b.onclick = () => { vibra(); b.dataset.p === 'altro' ? foglioAltro() : vai(b.dataset.p); }));
  $('#mCanale').onclick = foglioCanali;
  $('#mLive').onclick = () => vai('ufficio');
  window.onhashchange = () => { const p = location.hash.slice(1); if (p && p !== S.pagina) vai(p); };
  gestiMobile();
}

function aggiornaTesta() {
  const c = S.canali.find((x) => x.id === S.canale);
  const n = $('#mCanaleNome'); if (n) { n.textContent = c?.nome || 'Canale'; $('#mCanale i').style.background = c?.colore || 'var(--oro)'; }
  const ids = new Set(S.video.map((v) => v.id));
  const lav = S.lavori.filter((l) => ids.has(l.video_id) && l.stato === 'al_lavoro').length;
  const L = $('#mLive'); if (L) { L.querySelector('b').textContent = lav; L.classList.toggle('on', lav > 0); }
}

function foglioCanali() {
  vibra();
  modale(`<div class="sezione">Canale</div><h2 class="serif">Su quale canale lavori?</h2>
    <div class="mlista">${S.canali.map((c) => `<button data-c="${c.id}" class="${c.id === S.canale ? 'on' : ''}"><i style="background:${c.colore || 'var(--oro)'}"></i><div><b>${esc(c.nome)}</b><span>${esc(c.nicchia || '')}</span></div><em>${c.stato === 'attivo' ? 'attivo' : 'in pausa'}</em></button>`).join('')}</div>`,
  (m, chiudi) => $$('[data-c]', m).forEach((b) => (b.onclick = () => { vibra(); chiudi(); cambiaCanale(b.dataset.c); })));
}

function foglioAltro() {
  modale(`<div class="mprofilo"><div class="av">${esc(S.utente.email[0].toUpperCase())}</div><div><b>${esc(S.utente.email)}</b><span>Amministratore</span></div></div>
    <div class="mlista">
      <a href="sede/" style="text-decoration:none">${I.ufficio}<div><b>✨ La Sede (nuova)</b><span>L'ufficio 3D: tutto da lì, gira il telefono</span></div></a>
      <button data-v="ufficio">${I.ufficio}<div><b>Sala di controllo</b><span>Gli agenti al lavoro, dal vivo</span></div></button>
      <button data-v="agenti">${I.agenti}<div><b>Agenti</b><span>La squadra e il lavoro di ognuno</span></div></button>
      <button data-v="canali">${I.canali}<div><b>Canali</b><span>I tuoi canali YouTube e le loro regole</span></div></button>
      <button data-v="impostazioni">${I.impostazioni}<div><b>Impostazioni</b><span>Voce, formato, manuale degli agenti</span></div></button>
      ${installata() ? '' : `<button id="mInst">${I.installa}<div><b>Installa l'app</b><span>Sulla schermata Home, a schermo intero</span></div></button>`}
      <button id="mEsci" class="rosso">${I.esci}<div><b>Esci</b></div></button>
    </div>`, (m, chiudi) => {
    $$('[data-v]', m).forEach((b) => (b.onclick = () => { vibra(); chiudi(); vai(b.dataset.v); }));
    $('#mInst', m) && ($('#mInst', m).onclick = () => { chiudi(); installa(); });
    $('#mEsci', m).onclick = esci;
  });
}

function muoviLuce(p) {
  const tab = ORDINE_TAB.includes(p) ? p : 'altro';
  const b = $(`#mTab [data-p="${tab}"]`), luce = $('#mLuce'); if (!b || !luce) return;
  $$('#mTab button').forEach((x) => x.classList.toggle('on', x === b));
  luce.style.transform = `translateX(${b.offsetLeft + b.offsetWidth / 2 - 22}px)`;
}

// trascina verso il basso per chiudere un foglio
function trascinaVia(el, chiudi, { soglia = 110 } = {}) {
  let y0 = null, dy = 0, t0 = 0;
  el.addEventListener('touchstart', (e) => {
    if (el.scrollTop > 2 || e.target.closest('input,textarea,select,.banco-tab,video,button,a')) return;
    if (e.touches[0].clientY - el.getBoundingClientRect().top > 90) return; // si trascina solo dalla maniglia in alto: scorrendo il contenuto il foglio non deve ballare
    y0 = e.touches[0].clientY; dy = 0; t0 = Date.now(); el.style.transition = 'none';
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    dy = e.touches[0].clientY - y0;
    if (dy < 0) { dy = 0; return; }
    el.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  el.addEventListener('touchend', () => {
    if (y0 === null) return;
    y0 = null; el.style.transition = '';
    const veloce = dy > 40 && Date.now() - t0 < 220;
    if (dy > soglia || veloce) { vibra(6); el.style.transform = 'translateY(110%)'; setTimeout(chiudi, 200); }
    else el.style.transform = '';
  });
}

// gesti: scorri a destra/sinistra per cambiare sezione, tira giù per aggiornare
function gestiMobile() {
  const main = $('#pagina'), tira = $('#mTira');
  let x0, y0, t0, blocca, pull = 0;
  main.addEventListener('touchstart', (e) => {
    const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); pull = 0;
    blocca = !!e.target.closest('input,textarea,select,canvas,.sala,.banco-tab,.colonne,.mdiretta,.tappe,video,.lato');
  }, { passive: true });
  main.addEventListener('touchmove', (e) => {
    if (x0 == null) return;
    const t = e.touches[0], dy = t.clientY - y0, dx = t.clientX - x0;
    if (window.scrollY <= 0 && dy > 0 && Math.abs(dy) > Math.abs(dx)) {
      pull = Math.min(110, dy * 0.5);
      tira.style.transform = `translateY(${pull}px)`;
      tira.style.opacity = Math.min(1, pull / 60);
      tira.firstElementChild.style.transform = `rotate(${pull * 4}deg)`;
      tira.classList.toggle('pronto', pull > 70);
    }
  }, { passive: true });
  main.addEventListener('touchend', async (e) => {
    if (x0 == null) return;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0, dt = Date.now() - t0;
    x0 = null;
    if (pull > 70) {
      vibra(12); tira.classList.add('gira');
      await caricaTutto(); vai(S.pagina, true);
      tira.classList.remove('gira', 'pronto');
    }
    tira.style.transform = ''; tira.style.opacity = '';
    if (pull) return;
    if (!blocca && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.7 && dt < 600 && !$('.velo') && !$('.cassetto')) {
      const i = ORDINE_TAB.indexOf(S.pagina);
      const j = i < 0 ? -1 : i + (dx < 0 ? 1 : -1);
      if (j >= 0 && j < ORDINE_TAB.length) { vibra(); vai(ORDINE_TAB[j]); }
    }
  });
  MOB.onchange = () => { guscio(); vai(S.pagina, true); aggiornaTesta(); };
}

function vai(p, ridisegna = false) {
  if (!PAGINE[p]) p = 'oggi';
  const prima = S.pagina;
  if (prima === 'ufficio' && p !== 'ufficio') fermaDemo();
  const fai = () => {
    S.pagina = p;
    history.replaceState(null, '', '#' + p);
    $$('.nav button').forEach((b) => b.classList.toggle('on', b.dataset.p === p));
    PAGINE[p]();
    const pag = $('#pagina');
    if (pag && !ridisegna) { pag.classList.remove('mentra'); void pag.offsetWidth; pag.classList.add('mentra'); clearTimeout(vai.t); vai.t = setTimeout(() => pag.classList.remove('mentra'), 900); }
    if (MOB.matches && !ridisegna) window.scrollTo(0, 0);
  };
  const lento = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (MOB.matches && prima !== p && !ridisegna && document.startViewTransition && !lento) {
    const a = ORDINE_TAB.indexOf(prima), b = ORDINE_TAB.indexOf(p);
    document.documentElement.dataset.dir = b >= a || a < 0 ? 'avanti' : 'indietro';
    document.startViewTransition(fai);
  } else fai();
  muoviLuce(p);
}

// ---------- dati ----------
async function caricaTutto() {
  const { data: canali } = await sb.from('fv_canali').select('*').order('ordine');
  S.canali = canali || [];
  if (!S.canali.find((c) => c.id === S.canale)) S.canale = (S.canali.find((c) => c.stato === 'attivo') || S.canali[0])?.id || null;
  const sel = $('#selCanale');
  if (sel) sel.innerHTML = S.canali.map((c) => `<option value="${c.id}" ${c.id === S.canale ? 'selected' : ''}>${esc(c.nome)}${c.stato === 'attivo' ? '' : ' (in pausa)'}</option>`).join('');
  let qv = sb.from('fv_video').select('*').order('creato_il', { ascending: false });
  if (S.canale) qv = qv.eq('canale_id', S.canale);
  const [a, v, l] = await Promise.all([
    sb.from('fv_agenti').select('*').order('ordine'),
    qv,
    sb.from('fv_agente_lavoro').select('*').order('ordine'),
  ]);
  if (v.error) { $('#pagina').innerHTML = '<div class="vuoto">Questo account non ha accesso a FB.VID.</div>'; return; }
  // i reparti TikTok/Instagram della prima versione non lavorano mai: Short, Reel e testi social li prepara il pacchetto di pubblicazione
  const social = (x) => /tiktok|instagram/i.test(`${x.nome || ''} ${x.codice || ''} ${x.reparto || ''}`);
  S.agenti = (a.data || []).filter((x) => !social(x)); S.video = v.data || [];
  const veri = new Set(S.agenti.map((x) => x.codice));
  S.lavori = (l.data || []).filter((x) => veri.has(x.agente));
  const tuo = S.video.filter((x) => ['approvazione_progetto', 'approvazione_copione', 'approvazione_storyboard', 'approvazione_finale', 'errore'].includes(x.fase)).length;
  const c = $('#contaTuo'); if (c) { c.textContent = tuo; c.classList.toggle('nascosto', !tuo); }
  aggiornaTesta();
}

// i cambiamenti arrivano a raffica (la tua modifica + gli eventi in tempo reale): si ridisegna una volta sola
let ricaricaT = null, aggiornaT = null;
function ricarica(dopo) {
  clearTimeout(ricaricaT);
  ricaricaT = setTimeout(async () => { await caricaTutto(); (dopo || aggiorna)(); }, 350);
}
function aggiornaPresto() { clearTimeout(aggiornaT); aggiornaT = setTimeout(aggiorna, 400); }
function ascolta() {
  sb.channel('fabbrica')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'fv_video' }, () => ricarica())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'fv_agenti' }, () => ricarica(() => { if (S.pagina === 'ufficio') PAGINE.ufficio(); else aggiorna(); }))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'fv_agente_lavoro' }, (p) => {
      const n = p.new; if (!n?.id) return;
      const i = S.lavori.findIndex((x) => x.id === n.id); i >= 0 ? (S.lavori[i] = n) : S.lavori.push(n);
      aggiornaTesta();
      aggiornaPresto();
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'fv_registro' }, (p) => {
      if (S.pagina === 'ufficio' && p.new.video_id === S.videoUfficio && !S.demo) {
        ufficio?.fumetto(p.new.agente, p.new.messaggio);
        caricaFeed();
      }
      if ($('.cassetto')) aggiornaPresto();
    })
    .subscribe();
}

function aggiorna() {
  if (S.pagina === 'ufficio') applicaStati();
  if (S.pagina === 'produzioni') PAGINE.produzioni();
  if (S.pagina === 'oggi' && !$('.velo') && !$('.cassetto')) { const y = window.scrollY; paginaOggi(); window.scrollTo(0, y); }
  if ($('.cassetto')) apriVideo($('.cassetto').dataset.id);
}

// ---------- finestre ----------
function modale(html, monta) {
  const v = document.createElement('div');
  v.className = 'velo';
  v.innerHTML = `<div class="modale">${MOB.matches ? '<div class="maniglia"></div>' : ''}${html}</div>`;
  document.body.appendChild(v);
  const chiudi = () => { v.classList.add('esce'); setTimeout(() => v.remove(), MOB.matches ? 220 : 0); };
  if (MOB.matches) trascinaVia($('.modale', v), () => v.remove());
  v.addEventListener('mousedown', (e) => e.target === v && chiudi());
  $$('[data-chiudi]', v).forEach((b) => (b.onclick = chiudi));
  monta?.(v, chiudi);
  if (!MOB.matches) $('input,textarea', v)?.focus();
  return chiudi;
}

// =====================================================================
// UFFICIO
// =====================================================================
function videoAttivi() { return S.video.filter((v) => v.fase !== 'pubblicato'); }

function paginaUfficio() {
  if (!S.videoUfficio || !S.video.find((v) => v.id === S.videoUfficio)) {
    const inCorso = S.video.find((v) => !['idea', 'pronto', 'pubblicato'].includes(v.fase));
    S.videoUfficio = (inCorso || videoAttivi()[0])?.id || null;
  }
  const v = S.video.find((x) => x.id === S.videoUfficio);
  $('#pagina').innerHTML = `
    <div class="testa-pag">
      <div><h1 class="serif">Sala di controllo</h1><p>Il Cervello coordina, gli agenti producono. Clicca su un agente o sul Cervello per vedere cosa sta facendo.</p></div>
    </div>
    <div class="ufficio-wrap">
      <div>
        <div class="palco">
          <div class="palco-barra">
            <select id="selVideo">${videoAttivi().map((x) => `<option value="${x.id}" ${x.id === S.videoUfficio ? 'selected' : ''}>${esc(x.titolo)}</option>`).join('') || '<option value="">Nessuna produzione</option>'}</select>
            <span id="faseUff">${v ? chipFase(v.fase) : ''}</span>
            <div class="dx">
              ${v ? '<button class="btn sm" id="apriVid">Scheda video</button>' : ''}
              <button class="btn sm ${S.demo ? '' : 'oro'}" id="demo">${S.demo ? I.stop + ' Ferma simulazione' : I.play + ' Simula una produzione'}</button>
            </div>
          </div>
          <div id="scena"></div>
          <div class="mdiretta" id="diretta"></div>
        </div>
        <div class="banco">
          <div class="banco-barra"><h3 class="serif">Banco di regia</h3><span class="chip mute" id="bancoModo"></span>
            <div class="dx"><button class="btn sm" id="segui">Segui in diretta</button></div></div>
          <div class="banco-tab" id="bancoTab"></div>
          <div class="banco-corpo" id="bancoCorpo"></div>
        </div>
        <div class="attivita"><div class="sezione" style="margin-bottom:10px">Attività</div><div class="feed" id="feed"></div></div>
      </div>
      <div class="lato" id="lato"></div>
    </div>`;
  ufficio?.distruggi?.();
  // la sede 3D dove il telefono la regge; altrimenti la sala 2D di sempre
  const webgl = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } })();
  const sceglie = (c) => { vibra(); S.agenteSel = c; ufficio.evidenzia(c); if (c !== 'cervello' && S.agenti.some((a) => a.codice === c)) S.pin = c; disegnaLato(); disegnaBanco(); };
  ufficio = webgl ? new Sede($('#scena'), { onSeleziona: sceglie }) : new Sala($('#scena'), { onSeleziona: sceglie });
  if (MOB.matches) trascinaVia($('#lato'), () => { S.agenteSel = null; ufficio?.evidenzia(null); disegnaLato(); $('#lato').style.transform = ''; }, { soglia: 90 });
  ufficio.imposta(S.agenti.filter((a) => a.attivo));
  statiPrecedenti = new Map();
  if (S.agenteSel) ufficio.evidenzia(S.agenteSel);
  $('#selVideo').onchange = (e) => { fermaDemo(); S.videoUfficio = e.target.value; paginaUfficio(); };
  $('#demo').onclick = () => (S.demo ? fermaDemo() : avviaDemo());
  $('#apriVid') && ($('#apriVid').onclick = () => apriVideo(S.videoUfficio));
  $('#segui').onclick = () => { S.pin = null; disegnaBanco(); };
  bancoFirma = '';
  applicaStati(true);
  disegnaBanco();
  caricaFeed();
  disegnaLato();
}

function applicaStati(iniziale = false) {
  if (!ufficio || S.demo) return;
  const v = S.video.find((x) => x.id === S.videoUfficio);
  $('#faseUff') && ($('#faseUff').innerHTML = v ? chipFase(v.fase) : '');
  const sede = ufficio instanceof Sede;
  const vivi = new Set(S.video.filter((x) => !['scartato', 'pubblicato'].includes(x.fase)).map((x) => x.id));
  const righe = sede ? S.lavori.filter((l) => vivi.has(l.video_id)) : S.lavori.filter((l) => l.video_id === S.videoUfficio);
  const partiti = [];
  for (const a of S.agenti) {
    // nella sede conta il lavoro più importante dell'agente su qualsiasi produzione: al lavoro > fermo > fatto
    const sue = righe.filter((x) => x.agente === a.codice);
    const r = sede ? (sue.find((x) => x.stato === 'al_lavoro') || sue.find((x) => x.stato === 'errore' && S.video.find((v) => v.id === x.video_id)?.fase === 'errore') || null) : sue[0];
    const stato = r?.stato || 'in_attesa';
    const prima = statiPrecedenti.get(a.codice);
    if (!iniziale && prima !== 'al_lavoro' && stato === 'al_lavoro') partiti.push(a);
    statiPrecedenti.set(a.codice, stato);
    const titolo = sede && r ? S.video.find((v) => v.id === r.video_id)?.titolo : '';
    ufficio.stato(a.codice, { stato, progresso: r?.progresso || 0, messaggio: stato === 'errore' ? r?.errore : sede && stato === 'al_lavoro' && titolo ? `Lavoro su “${titolo.split(':')[0]}”` : undefined });
  }
  if (sede) numeriSede();
  partiti.forEach((a) => ufficio.consegna(a.dipende_da || null, a.codice, `Passo il lavoro a ${a.nome}`));
  const attivi = righe.filter((r) => r.stato === 'al_lavoro');
  const att = attivi[0];
  if (!v) ufficio.pensiero('In ascolto', 'ascolto');
  else if (['approvazione_progetto', 'approvazione_copione', 'approvazione_storyboard', 'approvazione_finale'].includes(v.fase)) ufficio.pensiero('Aspetto la tua approvazione');
  else if (v.fase === 'errore') ufficio.pensiero('Produzione ferma: serve il tuo intervento');
  else if (attivi.length > 1) ufficio.pensiero(`Coordino ${attivi.length} agenti in parallelo`);
  else if (att) ufficio.pensiero(`Coordino · ${agente(att.agente).nome} al lavoro`);
  else if (['pronto', 'pubblicato'].includes(v.fase)) ufficio.pensiero('Produzione completata');
  else ufficio.pensiero('In ascolto', 'ascolto');
  if (S.agenteSel) disegnaLato();
  disegnaBanco();
}

// ---------- anteprime private: sb://anteprime/... diventa un link firmato valido un'ora ----------
const urlFirmati = new Map(), urlInArrivo = new Set();
const DURATA_LINK = 6 * 3600; // i link firmati valgono 6 ore e si rinnovano prima di scadere
// titolo, descrizione e tag pronti da copiare su YouTube (prima si vedeva il codice grezzo)
function schedaYoutube(v) {
  let yt = v.metadati?.youtube; if (typeof yt === 'string') { try { yt = JSON.parse(yt); } catch { yt = null; } }
  if (!yt?.titolo && !yt?.descrizione) return '';
  const tag = (yt.tag || []).join(', ');
  const riga = (nome, testo, k) => testo ? `<div style="margin-top:12px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-size:13px;color:var(--mute);text-transform:uppercase;letter-spacing:2px">${nome}</b><button class="btn ghost" style="padding:6px 12px;font-size:13px" data-copia="${k}">Copia</button></div><div style="white-space:pre-wrap;margin-top:6px;line-height:1.5">${esc(testo)}</div></div>` : '';
  const altri = (v.metadati?.titoli_proposti || []).length ? `<div style="margin-top:12px;color:var(--mute);font-size:14px">Altri titoli: ${v.metadati.titoli_proposti.map(esc).join(' · ')}</div>` : '';
  Object.assign(window.__copia ||= {}, { t: yt.titolo || '', d: yt.descrizione || '', g: tag });
  return `<div class="box" style="margin-top:16px"><h4>Titolo, descrizione e tag per YouTube</h4>${riga('Titolo', yt.titolo, 't')}${altri}${riga('Descrizione', yt.descrizione, 'd')}${riga('Tag', tag, 'g')}</div>`;
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest?.('[data-copia]'); if (!b) return;
  try { await navigator.clipboard.writeText(window.__copia?.[b.dataset.copia] || ''); toast('Copiato'); } catch { toast('Non riesco a copiare: tieni premuto sul testo'); }
});

function conUrl(o) {
  if (!o) return o;
  const json = JSON.stringify(o), RE = /sb:\/\/anteprime\/([^"\\]+)/g;
  const valido = (p) => { const x = urlFirmati.get(p); return x && x.scade > Date.now() + 10 * 60 * 1000; };
  const mancanti = [...new Set([...json.matchAll(RE)].map((m) => m[1]))].filter((p) => !valido(p) && !urlInArrivo.has(p));
  if (mancanti.length && sb.storage) { mancanti.forEach((p) => { urlInArrivo.add(p); daFirmare.add(p); }); firmaPresto(); }
  return JSON.parse(json.replace(RE, (_, p) => urlFirmati.get(p)?.url || ''));
}
// tutte le richieste di link dello stesso momento partono insieme (una sola chiamata) e alla fine si ridisegna UNA volta:
// prima partiva una chiamata per ogni scena dello storyboard e la scheda si ridisegnava 150 volte, bloccando il telefono
const daFirmare = new Set(); let firmaT = null;
function firmaPresto() {
  clearTimeout(firmaT);
  firmaT = setTimeout(async () => {
    const lista = [...daFirmare]; daFirmare.clear();
    let nuovi = 0;
    for (let k = 0; k < lista.length; k += 200) {
      const pezzo = lista.slice(k, k + 200);
      try {
        const { data } = await sb.storage.from('anteprime').createSignedUrls(pezzo, DURATA_LINK);
        (data || []).forEach((d) => { if (d.signedUrl) { urlFirmati.set(d.path, { url: d.signedUrl, scade: Date.now() + DURATA_LINK * 1000 }); nuovi++; } });
      } catch { /* si riprova al prossimo disegno */ }
      pezzo.forEach((p) => urlInArrivo.delete(p));
    }
    if (!nuovi) return; // niente di nuovo: nessun ridisegno (evita i giri a vuoto)
    disegnaBanco(true);
    const c = $('.cassetto'); if (c) apriVideo(c.dataset.id);
  }, 60);
}

// un video che stai guardando (o a schermo intero) non si tocca: il ridisegno aspetta che lo metti in pausa
function mediaInUso(el) {
  const vids = el ? [...el.querySelectorAll('video')] : [];
  return !!(document.fullscreenElement || document.webkitFullscreenElement || vids.some((v) => (!v.paused && !v.ended) || v.webkitDisplayingFullscreen));
}
function quandoLibero(el, fn) {
  if (el._attesa) return; el._attesa = true;
  const riprova = () => { if (mediaInUso(el)) return; el._attesa = false; ['pause', 'ended', 'webkitendfullscreen'].forEach((e) => el.removeEventListener(e, riprova, true)); document.removeEventListener('fullscreenchange', riprova); fn(); };
  ['pause', 'ended', 'webkitendfullscreen'].forEach((e) => el.addEventListener(e, riprova, true));
  document.addEventListener('fullscreenchange', riprova);
}

// ---------- banco di regia ----------
let bancoFirma = '';
function statoDi(codice) {
  if (S.demo) return S.demo.stati[codice] || 'in_attesa';
  return S.lavori.find((x) => x.video_id === S.videoUfficio && x.agente === codice)?.stato || 'in_attesa';
}
function outputDi(codice) {
  if (S.demo) return S.demoOut[codice];
  return S.lavori.find((x) => x.video_id === S.videoUfficio && x.agente === codice)?.output;
}
function disegnaDiretta() {
  const d = $('#diretta'); if (!d) return;
  const att = S.agenti.filter((a) => a.attivo);
  const prog = (c) => S.demo ? (statoDi(c) === 'fatto' ? 100 : 50) : S.lavori.find((x) => x.video_id === S.videoUfficio && x.agente === c)?.progresso || 0;
  const fatti = att.filter((a) => statoDi(a.codice) === 'fatto').length;
  const lav = att.filter((a) => statoDi(a.codice) === 'al_lavoro');
  const err = att.filter((a) => statoDi(a.codice) === 'errore');
  const firma = JSON.stringify([fatti, lav.map((a) => [a.codice, prog(a.codice)]), err.map((a) => a.codice)]);
  if (d.dataset.f === firma) return; d.dataset.f = firma;
  const tot = att.length || 1, C = 2 * Math.PI * 15;
  d.innerHTML = `<div class="md-tot"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15"/><circle cx="18" cy="18" r="15" class="v" style="stroke-dasharray:${C};stroke-dashoffset:${C * (1 - fatti / tot)}"/></svg><div><b>${fatti}/${tot}</b><span>completati</span></div></div>
    ${[...err, ...lav].map((a) => { const p = statoDi(a.codice) === 'errore' ? 100 : prog(a.codice); return `<button class="md-ag ${statoDi(a.codice)}" data-a="${a.codice}" style="--c:${a.colore}"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15"/><circle cx="18" cy="18" r="15" class="v" style="stroke-dasharray:${C};stroke-dashoffset:${C * (1 - p / 100)}"/></svg><i>${esc(a.nome[0])}</i><div><b>${esc(a.nome)}</b><span>${statoDi(a.codice) === 'errore' ? 'errore' : p + '%'}</span></div></button>`; }).join('')
    || `<div class="md-quiete">${fatti === tot ? 'Tutti gli agenti hanno finito' : 'Nessun agente al lavoro'}</div>`}`;
  $$('[data-a]', d).forEach((b) => (b.onclick = () => { vibra(); S.agenteSel = b.dataset.a; S.pin = b.dataset.a; ufficio?.evidenzia(b.dataset.a); disegnaLato(); disegnaBanco(); }));
}

function disegnaBanco(forza = false) {
  disegnaDiretta();
  const corpo = $('#bancoCorpo'); if (!corpo) return;
  const att = S.agenti.filter((a) => a.attivo);
  const conMateriale = att.filter((a) => outputDi(a.codice) || statoDi(a.codice) !== 'in_attesa');
  const lavora = att.filter((a) => statoDi(a.codice) === 'al_lavoro');
  const scelto = S.pin ? agente(S.pin) : lavora.at(-1) || [...conMateriale].reverse().find((a) => outputDi(a.codice)) || null;
  $('#bancoModo').textContent = S.pin ? 'Fissato su ' + (scelto?.nome || '') : 'In diretta';
  $('#bancoModo').className = 'chip ' + (S.pin ? 'mute' : 'run');
  $('#segui').classList.toggle('nascosto', !S.pin);
  $('#bancoTab').innerHTML = conMateriale.map((a) => `<button data-b="${a.codice}" class="${a.codice === scelto?.codice ? 'on' : ''} ${statoDi(a.codice) === 'al_lavoro' ? 'lav' : ''}" style="--c:${a.colore}"><i></i>${esc(a.nome)}</button>`).join('');
  $$('#bancoTab [data-b]').forEach((b) => (b.onclick = () => { S.pin = b.dataset.b; disegnaBanco(); }));
  const out = scelto ? outputDi(scelto.codice) : null;
  const firma = JSON.stringify([scelto?.codice, statoDi(scelto?.codice || ''), out]);
  if (firma === bancoFirma && !forza) return;
  if (mediaInUso(corpo)) return quandoLibero(corpo, () => disegnaBanco(true));
  bancoFirma = firma;
  if (!scelto) { corpo.innerHTML = `<div class="b-vuoto">${S.videoUfficio || S.demo ? 'Gli agenti non hanno ancora prodotto materiale per questa produzione.' : 'Nessuna produzione selezionata.'}<br>Premi <b>Simula una produzione</b> per vedere come funziona.</div>`; return; }
  corpo.innerHTML = `
    <div class="banco-testa" style="--c:${scelto.colore}"><div class="av">${esc(scelto.nome[0])}</div>
      <div><b>${esc(scelto.nome)}</b><span>${esc(scelto.ruolo)} · ${esc(REP[scelto.reparto] || '')} · ${STATO[statoDi(scelto.codice)]}</span></div></div>
    ${vistaOutput(conUrl(out))}`;
}

async function caricaFeed() {
  const f = $('#feed'); if (!f) return;
  let righe;
  if (S.demo) righe = S.feedDemo;
  else if (!S.videoUfficio) righe = [];
  else ({ data: righe } = await sb.from('fv_registro').select('*').eq('video_id', S.videoUfficio).order('creato_il', { ascending: false }).limit(80));
  f.innerHTML = (righe || []).map((r) => `<div class="r"><span class="ora">${ora(r.creato_il)}</span><span><span class="chi" style="color:${agente(r.agente).colore}">${esc(agente(r.agente).nome)}</span><span class="${r.livello}">${esc(r.messaggio)}</span></span></div>`).join('')
    || `<div class="vuoto" style="padding:22px">${S.videoUfficio ? 'Nessuna attività per questa produzione.' : 'Crea una produzione o premi “Simula una produzione”.'}</div>`;
}

function disegnaLato() {
  disegnaLatoBase();
  const l = $('#lato'); if (l) l.classList.toggle('aperto', !!S.agenteSel);
}
function disegnaLatoBase() {
  const l = $('#lato'); if (!l) return;
  if (!S.agenteSel) {
    l.innerHTML = `
      <div class="sezione">Come funziona</div>
      <h3 class="serif">Il sistema</h3>
      <p class="desc">Al centro c'è il <b>Cervello</b>: assegna il lavoro, controlla ogni fase e decide a chi passarlo. Intorno, gli agenti specializzati. Quando uno finisce, il risultato torna al Cervello come un impulso di luce e lui lo instrada al prossimo. Tu intervieni solo quando la produzione arriva in <b>Tocca a te</b>.</p>
      ${Object.entries(REP).map(([r, n]) => { const g = S.agenti.filter((a) => a.attivo && (a.reparto || 'youtube') === r); return g.length ? `<div class="sezione">${n}</div><div class="kv">${g.map((a) => `<span style="color:${a.colore}">●</span><div><b>${esc(a.nome)}</b> · <span style="color:var(--mute)">${esc(a.ruolo)}</span></div>`).join('')}</div>` : ''; }).join('')}
      <button class="btn sm" id="vaiAgenti">${I.piu} Aggiungi un agente</button>`;
    $('#vaiAgenti').onclick = () => vai('agenti');
    return;
  }
  if (S.agenteSel === 'cervello') return latoCervello(l);
  const a = agente(S.agenteSel);
  const r = S.lavori.find((x) => x.video_id === S.videoUfficio && x.agente === a.codice);
  const stato = S.demo ? S.demo.stati[a.codice] || 'in_attesa' : r?.stato || 'in_attesa';
  const mess = S.demo ? S.feedDemo.filter((x) => x.agente === a.codice).slice(0, 8) : null;
  l.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center"><div class="sezione">Agente</div><button class="btn sm ghost" id="chiudiLato">Chiudi</button></div>
    <div style="display:flex;gap:12px;align-items:center"><div style="width:46px;height:46px;border-radius:14px;background:${a.colore}33;color:${a.colore};display:grid;place-items:center;font-weight:800;font-size:18px">${esc(a.nome[0])}</div>
      <div><h3 class="serif">${esc(a.nome)}</h3><div class="ruolo">${esc(a.ruolo)}</div></div></div>
    <p class="desc">${esc(a.descrizione || '')}</p>
    <div class="kv">
      <span>Stato</span><div>${STATO[stato]}${stato === 'al_lavoro' && r ? ` · ${r.progresso}%` : ''}</div>
      <span>Lavora su</span><div>${esc(DOVE[a.dove_gira] || a.dove_gira)}</div>
      <span>Posizione</span><div>${a.ordine}° nella catena</div>
      ${r?.iniziato_il ? `<span>Iniziato</span><div>${ora(r.iniziato_il)}</div>` : ''}
      ${r?.finito_il ? `<span>Finito</span><div>${ora(r.finito_il)}</div>` : ''}
    </div>
    ${r?.errore ? `<div class="avviso" style="color:var(--err);border-color:var(--err);background:#2a1512">${esc(r.errore)}</div>` : ''}
    <div class="sezione">Ultimi messaggi</div>
    <div class="feed" id="feedAg">${mess ? mess.map((m) => `<div class="r"><span class="ora">${ora(m.creato_il)}</span><span class="${m.livello}">${esc(m.messaggio)}</span></div>`).join('') || '<div style="color:var(--mute);font-size:13px">Ancora niente.</div>' : '<div style="color:var(--mute);font-size:13px">Carico…</div>'}</div>`;
  $('#chiudiLato').onclick = () => { S.agenteSel = null; ufficio.evidenzia(null); disegnaLato(); };
  if (!mess && S.videoUfficio) sb.from('fv_registro').select('*').eq('video_id', S.videoUfficio).eq('agente', a.codice).order('creato_il', { ascending: false }).limit(8).then(({ data }) => {
    const f = $('#feedAg'); if (f) f.innerHTML = (data || []).map((m) => `<div class="r"><span class="ora">${ora(m.creato_il)}</span><span class="${m.livello}">${esc(m.messaggio)}</span></div>`).join('') || '<div style="color:var(--mute);font-size:13px">Ancora niente.</div>';
  });
}

function latoCervello(l) {
  const v = S.video.find((x) => x.id === S.videoUfficio);
  const righe = S.lavori.filter((x) => x.video_id === S.videoUfficio);
  const att = S.agenti.filter((a) => a.attivo);
  const fatti = S.demo ? Object.values(S.demo.stati).filter((x) => x === 'fatto').length : righe.filter((r) => r.stato === 'fatto').length;
  const ora_ = S.demo ? att.find((a) => S.demo.stati[a.codice] === 'al_lavoro') : agente(righe.find((r) => r.stato === 'al_lavoro')?.agente || '');
  l.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center"><div class="sezione">Orchestratore</div><button class="btn sm ghost" id="chiudiLato">Chiudi</button></div>
    <h3 class="serif">Il Cervello</h3>
    <p class="desc">Coordina tutta la produzione: decide l'ordine del lavoro, controlla il risultato di ogni agente, rimanda indietro quello che non va e ti chiama solo quando serve la tua decisione.</p>
    <div class="kv">
      <span>Produzione</span><div>${v ? esc(v.titolo) : '—'}</div>
      <span>Fase</span><div>${v ? FASI[v.fase] : '—'}</div>
      <span>Avanzamento</span><div>${fatti} di ${att.length} agenti</div>
      <span>Ora lavora</span><div>${ora_?.nome && ora_.ruolo !== '' ? esc(ora_.nome) : 'nessuno'}</div>
    </div>
    <div style="height:6px;background:var(--line2);border-radius:4px;overflow:hidden"><div style="height:100%;width:${att.length ? (fatti / att.length) * 100 : 0}%;background:linear-gradient(90deg,var(--oro2),var(--oro))"></div></div>
    <div class="sezione">Cosa controlla</div>
    <div class="kv"><span>✓</span><div>Ordine e passaggi tra agenti</div><span>✓</span><div>Qualità di ogni consegna</div><span>✓</span><div>Errori e ripetizioni</div><span>✓</span><div>Quando chiamarti</div></div>
    <div class="avviso">Oggi il Cervello segue la catena degli agenti. Nella prossima fase diventa un agente vero: sceglie da solo le storie, riassegna il lavoro e impara dai risultati del canale.</div>`;
  $('#chiudiLato').onclick = () => { S.agenteSel = null; ufficio.evidenzia(null); disegnaLato(); };
}

// ---------- simulazione (solo visiva, non scrive nel database) ----------
const COPIONI_DEMO = {
  ricercatore: ['Cerco fonti sulla storia…', 'Trovate 14 fonti affidabili', 'Verifico date e luoghi', 'Dossier pronto: 22 fatti chiave'],
  sceneggiatore: ['Leggo il dossier', 'Scrivo il gancio dei primi 30 secondi', 'Atto 2: la svolta', 'Copione pronto: 2.340 parole, 15 minuti'],
  regista: ['Divido il copione in scene', 'Scena 12: mappa animata Alba → Germania', 'Scelgo la musica per ogni atto', '68 scene e 3 momenti per gli Short'],
  voce: ['Genero la voce del narratore', 'Capitolo 2 di 4', 'Allineo le parole ai sottotitoli', 'Voce pronta: 15 min 12 s'],
  archivista: ["Cerco foto d'archivio", 'Scaricate 18 foto su 41', 'Controllo le licenze', '41 immagini e 9 filmati pronti'],
  photo_editor: ['Guardo i candidati della scena 2', 'Scartata: foto generica, non è Alba', 'Scena 4: ritratto ufficiale approvato', '38 immagini approvate su 41 scene'],
  montatore: ['Preparo le grafiche', 'Montaggio 34%', 'Montaggio 78%', 'Video lungo e 3 Short esportati'],
  controllo: ['Guardo il video a velocità doppia', 'Controllo date e nomi', 'Tutto corretto: video approvato'],
  tiktok_editor: ['Scelgo i 3 momenti più forti', 'Clip pronte: teaser, riassunto, curiosità'],
  tiktok_copy: ['Studio hashtag e suoni di tendenza', 'Pacchetto TikTok pronto con link al canale'],
  insta_editor: ['Taglio un Reel più curato e un carosello', 'Reel e carosello pronti'],
  insta_copy: ['Scrivo didascalia e testo delle Storie', 'Pacchetto Instagram pronto con link al canale'],
};

async function avviaDemo() {
  const lista = S.agenti.filter((a) => a.attivo);
  if (!lista.length) return;
  const id = Symbol();
  S.demo = { id, stati: {} };
  S.feedDemo = []; S.demoOut = {}; S.pin = null;
  paginaUfficio();
  const vivo = () => S.demo?.id === id;
  const log = (c, m, livello = 'info') => { S.feedDemo.unshift({ agente: c, messaggio: m, livello, creato_il: new Date().toISOString() }); caricaFeed(); if (S.agenteSel === c) disegnaLato(); };
  const pensa = () => {
    const att = lista.filter((a) => S.demo?.stati[a.codice] === 'al_lavoro');
    ufficio.pensiero(att.length > 1 ? `Coordino ${att.length} agenti in parallelo: ${att.map((a) => a.nome).join(' e ')}` : att.length ? `Coordino · ${att[0].nome} al lavoro` : 'In ascolto');
  };
  const out = (c, k) => { const o = DEMO[c]; if (!o) return; S.demoOut[c] = o[Math.min(k, o.length - 1)]; disegnaBanco(); };
  lista.forEach((a) => ufficio.stato(a.codice, { stato: 'in_attesa' }));
  ufficio.pensiero('Nuova produzione: preparo il piano');
  await attendi(1400);
  let rifatto = false;
  const fatto = {};
  const corri = async (a) => {
    const dip = a.dipende_da && fatto[a.dipende_da] ? a.dipende_da : null;
    if (dip) await fatto[dip];
    if (!vivo()) return;
    await ufficio.consegna(dip, a.codice, `Assegno il lavoro a ${a.nome}`);
    if (!vivo()) return;
    S.demo.stati[a.codice] = 'al_lavoro'; pensa();
    const frasi = COPIONI_DEMO[a.codice] || ['Ricevo il lavoro', 'Al lavoro…', 'Fatto'];
    const passi = Math.max(frasi.length, DEMO[a.codice]?.length || 0);
    for (let k = 0; k < passi && vivo(); k++) {
      const ultima = k === passi - 1, frase = frasi[Math.min(k, frasi.length - 1)];
      ufficio.stato(a.codice, { stato: 'al_lavoro', progresso: Math.round(((k + 1) / passi) * 100), messaggio: frase });
      if (k < frasi.length) log(a.codice, frase, ultima ? 'ok' : 'info');
      out(a.codice, k);
      await attendi(ultima ? 1000 : 1600);
      if (a.codice === 'controllo' && k === 1 && !rifatto && lista.some((x) => x.codice === 'montatore')) {
        rifatto = true;
        S.demo.stati.controllo = 'errore';
        ufficio.stato('controllo', { stato: 'errore', messaggio: 'Scena 14: la data è sbagliata' });
        log('controllo', 'Scena 14: la data è sbagliata, rimando al Montatore', 'errore');
        ufficio.pensiero('Errore rilevato: decido di rimandare al Montatore');
        await attendi(1800); if (!vivo()) return;
        await ufficio.consegna('controllo', 'montatore', 'Rimando la scena 14 al Montatore');
        S.demo.stati.montatore = 'al_lavoro'; S.pin = null;
        ufficio.stato('montatore', { stato: 'al_lavoro', progresso: 60, messaggio: 'Correggo la scena 14' });
        log('montatore', 'Correggo la scena 14');
        S.demoOut.montatore = DEMO.montatore[4]; disegnaBanco();
        await attendi(2000); if (!vivo()) return;
        S.demo.stati.montatore = 'fatto';
        S.demoOut.montatore = DEMO.montatore.at(-1); disegnaBanco();
        ufficio.stato('montatore', { stato: 'fatto', messaggio: 'Scena 14 corretta' });
        log('montatore', 'Scena 14 corretta', 'ok');
        await ufficio.consegna('montatore', 'controllo', 'Correzione fatta: torna al Controllo');
        S.demo.stati.controllo = 'al_lavoro';
        ufficio.stato('controllo', { stato: 'al_lavoro', progresso: 70, messaggio: 'Ricontrollo la scena 14' });
        await attendi(1400);
      }
    }
    if (!vivo()) return;
    S.demo.stati[a.codice] = 'fatto'; pensa();
    ufficio.stato(a.codice, { stato: 'fatto' });
    disegnaBanco();
    setTimeout(() => vivo() && ufficio.fumetto(a.codice, null), 1600);
  };
  lista.forEach((a) => (fatto[a.codice] = corri(a)));
  await Promise.all(Object.values(fatto));
  if (vivo()) {
    ufficio.pensiero('Produzione completata · video e pacchetti social pronti');
    log(lista.at(-1).codice, 'Produzione completata: tocca a te approvare', 'avviso');
    toast('Simulazione completata');
  }
}

function fermaDemo() {
  if (!S.demo) return;
  S.demo = null; S.feedDemo = []; S.demoOut = {}; S.pin = null;
  if (S.pagina === 'ufficio' && $('#scena')) paginaUfficio();
}

// =====================================================================
// PRODUZIONI
// =====================================================================
// Redazione automatica: magazzino, spesa del mese, stato
// numeri veri per il pannello del Cervello (al massimo una lettura al minuto)
let numeriLetti = 0;
async function numeriSede() {
  if (!(ufficio instanceof Sede)) return;
  const conta = (f) => S.video.filter(f).length;
  const base = { inLavoro: conta((v) => ['progetto', 'ricerca', 'copione', 'scene', 'voce', 'immagini', 'immagini_da_capo', 'correzione', 'montaggio', 'in_montaggio', 'controllo'].includes(v.fase)),
    daGuardare: conta((v) => String(v.fase).startsWith('approvazione')), pronti: conta((v) => v.fase === 'pronto'), spesa: '–', budget: '–', controllo: '–' };
  ufficio.dati({ ...(ufficio.numeri || {}), ...base, ...(ufficio._extra || {}) });
  if (Date.now() - numeriLetti < 60000) return;
  numeriLetti = Date.now();
  const inizio = new Date(); inizio.setUTCDate(1); inizio.setUTCHours(0, 0, 0, 0);
  const [{ data: sp }, { data: imp }, { data: sup }] = await Promise.all([
    sb.from('fv_spese').select('usd').gte('creato_il', inizio.toISOString()),
    sb.from('fv_impostazioni').select('valore').eq('chiave', 'redazione').maybeSingle(),
    sb.from('fv_impostazioni').select('valore').eq('chiave', 'supervisore').maybeSingle()]);
  const min = sup?.valore?.ultimo_controllo ? Math.round((Date.now() - new Date(sup.valore.ultimo_controllo)) / 60000) : null;
  ufficio._extra = { spesa: (sp || []).reduce((a, x) => a + Number(x.usd), 0).toFixed(2).replace('.', ','), budget: imp?.valore?.budget_mese_usd || 20, controllo: min === null ? 'in attesa' : min < 2 ? 'adesso' : min < 60 ? `${min} min fa` : `${Math.round(min / 60)} h fa` };
  ufficio.dati({ ...base, ...ufficio._extra });
}

async function disegnaRedazione() {
  const box = $('#redazione'); if (!box) return;
  const { data: imp } = await sb.from('fv_impostazioni').select('valore').eq('chiave', 'redazione').maybeSingle();
  const { data: sup } = await sb.from('fv_impostazioni').select('valore').eq('chiave', 'supervisore').maybeSingle();
  const R = { attiva: true, magazzino: 3, budget_mese_usd: 20, ...(imp?.valore || {}) };
  const ctrl = sup?.valore?.ultimo_controllo ? new Date(sup.valore.ultimo_controllo) : null;
  const minFa = ctrl ? Math.round((Date.now() - ctrl) / 60000) : null;
  const inizio = new Date(); inizio.setUTCDate(1); inizio.setUTCHours(0, 0, 0, 0);
  const { data: sp } = await sb.from('fv_spese').select('usd').gte('creato_il', inizio.toISOString());
  const spesa = (sp || []).reduce((a, x) => a + Number(x.usd), 0);
  const mag = S.video.filter((v) => v.automatico && !['pronto', 'pubblicato', 'scartato'].includes(v.fase)).length;
  const lav = S.video.find((v) => v.automatico && !['pronto', 'pubblicato', 'scartato', 'approvazione_finale', 'approvazione_progetto', 'errore'].includes(v.fase));
  const daApprovare = S.video.filter((v) => v.fase === 'approvazione_progetto').length;
  const pct = Math.min(100, (spesa / R.budget_mese_usd) * 100);
  const mese = new Date().toLocaleDateString('it-IT', { month: 'long' });
  box.innerHTML = `
    <div class="rd-stato ${R.attiva ? 'on' : ''}"><i></i><div><b>Redazione automatica ${R.attiva ? 'attiva' : 'in pausa'}</b><span>${R.attiva ? (lav ? `Sta preparando “${esc(lav.titolo)}”` : daApprovare ? `${daApprovare === 1 ? 'Un progetto aspetta' : daApprovare + ' progetti aspettano'} la tua approvazione prima di spendere crediti` : mag >= R.magazzino ? 'Magazzino pieno: aspetta le tue scelte' : 'Cerca la prossima storia') : 'Riattivala dalle Impostazioni'}</span></div></div>
    <div class="rd-dato"><b>${mag}/${R.magazzino}</b><span>video in magazzino</span></div>
    <div class="rd-sup ${minFa !== null && minFa > 90 ? 'fermo' : ''}"><i></i><span><b>Supervisore</b> · ${minFa === null ? 'in attesa del primo controllo' : `${esc(sup.valore.esito || 'tutto regolare')} · controllo ${minFa < 2 ? 'adesso' : minFa < 60 ? minFa + ' min fa' : 'alle ' + ctrl.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`}</span></div>
    <div class="rd-dato"><b>${spesa.toFixed(2).replace('.', ',')} $</b><span>spesi a ${esc(mese)} su ${R.budget_mese_usd} $</span><div class="rd-barra"><i style="width:${pct}%"></i></div></div>`;
}

function paginaProduzioni() {
  $('#pagina').innerHTML = `
    <div class="testa-pag"><div><h1 class="serif">Produzioni</h1><p>Tutti i video, dalla prima idea alla pubblicazione.</p></div>
      <div class="dx"><button class="btn oro" id="nuovo">${I.piu} Nuovo video</button></div></div>
    <div class="redazione" id="redazione"></div>
    <div class="colonne">${COLONNE.map((c) => {
      const lista = S.video.filter((x) => c.fasi.includes(x.fase));
      setTimeout(disegnaRedazione, 0);
      return `<div class="col"><h3>${c.nome}<span>${lista.length}</span></h3>${lista.map((x) => {
        const ag = S.lavori.filter((l) => l.video_id === x.id).sort((a, b) => a.ordine - b.ordine);
        const att = ag.find((l) => l.stato === 'al_lavoro');
        return `<div class="card" data-id="${x.id}"><b>${esc(x.titolo)}</b>${chipFase(x.fase)}
          <div class="tacche">${ag.map((a) => `<i class="${a.stato}" title="${esc(agente(a.agente).nome)}"></i>`).join('')}</div>
          ${att ? `<div class="sub">${esc(agente(att.agente).nome)} al lavoro · ${att.progresso}%</div>` : ''}</div>`;
      }).join('') || '<div style="color:var(--mute2);font-size:13px;padding:4px">Vuoto</div>'}</div>`;
    }).join('')}</div>`;
  $('#nuovo').onclick = nuovoVideo;
  $$('.card').forEach((c) => (c.onclick = () => apriVideo(c.dataset.id)));
}

function nuovoVideo(prefill = {}) {
  modale(`
    <h2 class="serif">Nuova produzione</h2>
    <label>Titolo di lavoro</label><input id="t" placeholder="Es. La storia di Ferrero" value="${esc(prefill.titolo || '')}">
    <label>Azienda, brand o persona</label><input id="a" placeholder="Es. Ferrero, Michele Ferrero" value="${esc(prefill.argomento || '')}">
    <div class="azioni"><button class="btn" data-chiudi>Annulla</button><button class="btn oro" id="ok">Crea</button></div>`,
  (v, chiudi) => {
    $('#ok', v).onclick = async () => {
      const titolo = $('#t', v).value.trim(); if (!titolo) return $('#t', v).focus();
      const { data, error } = await sb.from('fv_video').insert({ titolo, argomento: $('#a', v).value.trim() || null, canale_id: S.canale }).select().single();
      if (error) return toast('Errore: ' + error.message);
      chiudi(); await caricaTutto(); aggiorna(); apriVideo(data.id); toast('Produzione creata');
      prefill.dopo?.(data);
    };
  });
}

// scheda del progetto: quello che Sule approva prima che si spendano crediti
function schedaProgetto(p) {
  if (!p) return '';
  const lista = (a) => (a || []).map((x) => `<li>${esc(typeof x === 'string' ? x : `${x.atto}: ${x.contenuto}`)}</li>`).join('');
  return `<div class="box progetto"><h4>Il progetto</h4>
    ${p.in_breve ? `<p class="pr-breve">${esc(p.in_breve)}</p>` : ''}
    ${p.gancio ? `<div class="pr-gancio">“${esc(p.gancio)}”</div>` : ''}
    ${p.esempi?.length ? `<div class="sezione" style="margin-top:14px">Foto che esistono già (esempi)</div><div class="pr-foto">${p.esempi.map((e) => `<a href="${esc(e.pagina || e.url)}" target="_blank" rel="noopener"><img src="${esc(e.url)}" alt="" loading="lazy"></a>`).join('')}</div>` : ''}
    <div class="pr-materiale ${p.materiale_ok === false ? 'scarso' : ''}">${esc(p.materiale || '')}</div>
    ${p.struttura?.length ? `<div class="sezione" style="margin-top:14px">Struttura</div><ol class="pr-lista">${lista(p.struttura)}</ol>` : ''}
    ${p.momenti_forti?.length ? `<div class="sezione" style="margin-top:14px">Momenti forti</div><ul class="pr-lista">${lista(p.momenti_forti)}</ul>` : ''}
    ${p.persone?.length ? `<div class="sezione" style="margin-top:14px">Persone</div><ul class="pr-lista">${lista(p.persone)}</ul>` : ''}
    ${p.immagini ? `<div class="sezione" style="margin-top:14px">Cosa si vedrà</div><p>${esc(p.immagini)}</p>` : ''}
    ${p.short?.length ? `<div class="sezione" style="margin-top:14px">Short e Reel</div><ul class="pr-lista">${lista(p.short)}</ul>` : ''}
    ${p.rischi ? `<div class="sezione" style="margin-top:14px">Rischi</div><p>${esc(p.rischi)}</p>` : ''}
    ${p.costo_stimato ? `<div class="nota-costo" style="margin-top:12px">Costo se approvi: ${esc(p.costo_stimato)}</div>` : ''}
  </div>`;
}
async function apriVideo(id) {
  const v = S.video.find((x) => x.id === id); if (!v) return $('.cassetto')?.remove();
  const ag = S.lavori.filter((l) => l.video_id === v.id).sort((a, b) => a.ordine - b.ordine);
  let c = $('.cassetto');
  if (!c) {
    c = document.createElement('div'); c.className = 'cassetto'; document.body.appendChild(c);
    if (MOB.matches) { vibra(); trascinaVia(c, () => c.remove(), { soglia: 140 }); }
  }
  c.dataset.id = id;
  const segnate = (v.piano || []).filter((s) => s.rifare).length;
  const ripresa = v.metadati?.ripresa && v.metadati.ripresa !== 'ricerca' ? v.metadati.ripresa : null;
  const azioni = {
    idea: '<button class="btn oro" data-fase="progetto">Prepara il progetto</button><button class="btn" data-fase="ricerca">Produci subito</button>',
    approvazione_progetto: '<button class="btn oro" data-fase="ricerca">Approva e produci</button><button class="btn" data-fase="progetto">Rifai il progetto</button><button class="btn ghost rosso" data-fase="scartato">Scarta</button>',
    approvazione_copione: '<button class="btn oro" data-fase="scene">Approva copione e continua</button><button class="btn" data-fase="copione">Rifai il copione</button>',
    approvazione_storyboard: `<button class="btn oro" data-fase="montaggio">Approva e monta</button><button class="btn" data-fase="correzione" ${segnate ? '' : 'disabled'}>${segnate === 1 ? 'Correggi la scena segnata' : segnate ? `Correggi ${segnate} scene segnate` : 'Correggi scene segnate'}</button>`,
    approvazione_finale: `<button class="btn oro" data-fase="pronto">Approva il video</button>${v.piano?.length ? '<button class="btn" data-fase="approvazione_storyboard">Correggi delle scene</button>' : '<button class="btn" data-fase="montaggio" data-costo="1">Rifai immagini e montaggio</button>'}<button class="btn ghost rosso" data-fase="scartato">Scarta</button>`,
    approvazione_storyboard_extra: '',
    pronto: '<button class="btn oro" data-fase="pubblicato">Segna come pubblicato</button>',
    errore: v.metadati?.budget
      ? `<button class="btn oro" id="piuBudget">Aggiungi 2 $ e continua</button>`
      : `${ripresa ? `<button class="btn oro" data-fase="${ripresa}">Riprendi da dove si è fermato</button>` : ''}<button class="btn ${ripresa ? '' : 'oro'}" data-fase="ricerca">Ricomincia da capo</button>`,
  }[v.fase] || '';
  const costi = {
    approvazione_progetto: 'Finora la scheda è costata pochi centesimi. Se approvi, gli agenti fanno tutto il resto da soli (ricerca, copione, voce, immagini, montaggio e Short): circa 4,5 $ di Claude più la voce ElevenLabs. Se scarti, non si spende altro.',
    approvazione_storyboard: segnate ? `Correggere ${segnate === 1 ? '1 scena' : segnate + ' scene'} costa circa ${(0.03 * segnate + 0.05).toFixed(2).replace('.', ',')} $ e qualche minuto. Il montaggio non costa nulla in API.` : 'Tocca una scena per segnarla da rifare o cambiarne i testi. Il montaggio non costa nulla in API.',
    approvazione_finale: (v.automatico ? 'Video preparato dalla redazione automatica. ' : '') + 'Approva per metterlo tra i pronti, oppure scartalo: in entrambi i casi gli agenti ne preparano un altro.' + (v.piano?.length ? ' Puoi anche correggere solo le scene che non ti piacciono.' : ''),
  }[v.fase] || '';
  const file = Object.entries(conUrl(v.output) || {}).filter(([, u]) => u).map(([k, u]) => `<a class="btn sm" href="${esc(u)}" target="_blank" rel="noopener">${esc(k)}</a>`).join(' ');
  const scritto = $('#copione', c)?.value;
  const html = `
    <button class="btn sm chiudi" id="chiudiC">Chiudi</button>
    <div class="sezione">Produzione</div>
    <h1 class="serif" style="margin:6px 0 8px;font-size:32px">${esc(v.titolo)}</h1>
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${chipFase(v.fase)}<span style="color:var(--mute)">${esc(v.argomento || '')}</span></div>
    <div class="tappe">${ag.map((a) => `<div class="${a.stato}"><i></i>${esc(agente(a.agente).nome)}</div>`).join('')}</div>
    ${v.errore ? `<div class="avviso" style="color:var(--err);border-color:var(--err);background:#2a1512;margin-bottom:14px">${esc(v.errore)}</div>` : ''}
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:18px">${azioni}<button class="btn" id="guarda">${I.ufficio} Apri nella Sala</button><button class="btn ghost rosso" id="elimina" style="margin-left:auto">Elimina</button></div>
    ${costi ? `<div class="nota-costo">${esc(costi)}</div>` : ''}
    ${schedaProgetto(v.metadati?.progetto)}
    ${(() => { const o = conUrl(v.output) || {}; const mt = conUrl(ag.find((x) => x.agente === 'montatore')?.output) || {}; const src = o['Anteprima per telefono'] || mt.video; const hd = o['Video completo HD (per YouTube)'] || o['Video completo'] || mt.download;
      return src || hd ? `<div class="box video-top"><h4>Il video${mt.durata ? ` · ${esc(mt.durata)}` : ''}</h4>
        ${src ? `<video src="${esc(src)}" controls playsinline preload="metadata" ${mt.poster ? `poster="${esc(mt.poster)}"` : ''}></video>` : '<div class="nota-costo">L\'anteprima si sta caricando…</div>'}
        ${hd ? `<a class="btn sm" href="${esc(hd)}" target="_blank" rel="noopener" style="margin-top:10px">${I.installa} Scarica il video HD (per YouTube)</a>` : ''}</div>` : ''; })()}
    ${v.piano?.length ? `<div class="box"><h4>Storyboard · ${v.piano.length} scene ${segnate ? `<span class="chip"><i></i>${segnate} da correggere</span>` : ''}</h4>
      <div class="storyboard">${v.piano.map((s, i) => { const u = conUrl(s.anteprima); return `<button class="sb-scena ${s.rifare ? 'segnata' : ''}" data-sc="${i}">${u ? `<img src="${esc(u)}" loading="lazy" alt="">` : '<div class="b-ph"></div>'}<b>${i + 1}</b>${s.rifare ? '<em>da rifare</em>' : ''}</button>`; }).join('')}</div></div>` : ''}
    <div class="box"><h4>Copione</h4>
      <textarea id="copione" style="min-height:240px" placeholder="Il copione arriverà dallo Sceneggiatore…">${esc(scritto ?? v.copione ?? '')}</textarea>
      <h4 style="margin-top:16px">La tua frase personale</h4>
      <textarea id="frase" style="min-height:70px" placeholder="La scrivono gli agenti nel tuo stile: puoi lasciarla o cambiarla">${esc(v.frase_sule || '')}</textarea>
      <div style="margin-top:12px"><button class="btn" id="salva">Salva</button></div></div>
    <div class="sezione" style="margin-top:22px">Passaggi</div>
    <div class="passaggi">${ag.map((r) => { const a = agente(r.agente); return `
      <details class="passo" style="--c:${a.colore}" ${r.stato === 'al_lavoro' ? 'open' : ''}>
        <summary><div class="av">${esc(a.nome[0])}</div><div><b>${esc(a.nome)}</b><div style="font-size:12px;color:var(--mute)">${esc(a.ruolo)} · ${esc(REP[a.reparto] || '')}</div></div>
          <span class="dx chip ${r.stato === 'fatto' ? 'ok' : r.stato === 'al_lavoro' ? 'run' : r.stato === 'errore' ? 'err' : 'mute'}"><i></i>${STATO[r.stato]}${r.stato === 'al_lavoro' ? ' ' + r.progresso + '%' : ''}</span></summary>
        <div class="corpo">${vistaOutput(conUrl(r.output))}</div>
      </details>`; }).join('')}</div>
    ${file ? `<div class="box" style="margin-top:16px"><h4>File pronti</h4>${file}</div>` : ''}
    ${schedaYoutube(v)}`;
  // si ridisegna solo se qualcosa è cambiato, e mai mentre guardi il video
  if (c._html === html) return;
  if (c._html && mediaInUso(c)) return quandoLibero(c, () => apriVideo(id));
  const scroll = c.scrollTop, aperti = $$('details.passo', c).map((d) => d.open);
  c._html = html;
  c.innerHTML = html;
  if (aperti.length) $$('details.passo', c).forEach((d, k) => { if (aperti[k] !== undefined) d.open = aperti[k]; });
  c.scrollTop = scroll;
  $('#chiudiC', c).onclick = () => { if (!MOB.matches) return c.remove(); c.style.transform = 'translateY(110%)'; setTimeout(() => c.remove(), 220); };
  $('#guarda', c).onclick = () => { c.remove(); S.videoUfficio = v.id; vai('ufficio'); };
  const salva = () => sb.from('fv_video').update({ copione: $('#copione', c).value, frase_sule: $('#frase', c).value }).eq('id', v.id);
  $('#salva', c).onclick = async () => { const { error } = await salva(); toast(error ? 'Errore nel salvataggio' : 'Salvato'); };
  $('#elimina', c).onclick = () => modale(`<h2 class="serif">Eliminare “${esc(v.titolo)}”?</h2><p style="color:var(--mute)">Si cancellano anche il lavoro degli agenti e il registro. Non si può annullare.</p><div class="azioni"><button class="btn" data-chiudi>Annulla</button><button class="btn oro" id="si">Elimina</button></div>`,
    (m, chiudi) => ($('#si', m).onclick = async () => { await sb.from('fv_video').delete().eq('id', v.id); chiudi(); c.remove(); await caricaTutto(); aggiorna(); toast('Produzione eliminata'); }));
  $$('[data-sc]', c).forEach((b) => (b.onclick = () => schedaScena(v, +b.dataset.sc)));
  $('#piuBudget', c) && ($('#piuBudget', c).onclick = async () => {
    const m = { ...(v.metadati || {}), budget_extra: Number(v.metadati?.budget_extra || 0) + 2, budget: false };
    await sb.from('fv_video').update({ fase: v.metadati?.ripresa || 'ricerca', errore: null, metadati: m }).eq('id', v.id);
    await caricaTutto(); aggiorna(); toast('Budget aumentato: gli agenti ripartono');
  });
  $$('[data-fase]', c).forEach((b) => (b.onclick = async () => {
    if (b.dataset.fase === 'ricerca' && v.fase === 'errore' && !confirm('Ricominciare da capo rifà ricerca e copione (circa 1,5 $). Continuare?')) return;
    if (b.dataset.costo && !confirm('Questo video non ha lo storyboard salvato: gli agenti rifanno tutte le immagini (circa 1,5 $) e il montaggio. Continuare?')) return;
    if (b.dataset.fase === 'scartato' && !confirm('Scartare questo video? Gli agenti ne prepareranno un altro al suo posto.')) return;
    if (b.dataset.fase === 'scene') await salva();
    if (c._occupato) return; c._occupato = true;
    $$('[data-fase]', c).forEach((x) => (x.disabled = true)); b.textContent = 'Un attimo…'; vibra();
    const { error } = await sb.from('fv_video').update({ fase: b.dataset.fase, errore: null }).eq('id', v.id);
    c._occupato = false;
    if (error) { toast('Non riuscito: riprova'); $$('[data-fase]', c).forEach((x) => (x.disabled = false)); c._html = ''; return apriVideo(v.id); }
    const fatto = { pronto: 'Approvato: è tra i pronti', pubblicato: 'Segnato come pubblicato', scartato: 'Scartato', ricerca: 'Approvato: gli agenti partono', scene: 'Copione approvato: si continua', montaggio: 'Approvato: si monta' }[b.dataset.fase];
    const v2 = S.video.find((x) => x.id === v.id); if (v2) v2.fase = b.dataset.fase; // subito, senza aspettare il server
    if (fatto) { toast(fatto); c.remove(); }
    ricarica();
  }));
}

// Una scena dello storyboard: anteprima grande, testi modificabili, "rifai immagine" con un'indicazione
function schedaScena(v, i) {
  const s = v.piano[i]; const u = conUrl(s.anteprima);
  const tipi = { foto: 'Foto', citazione: 'Cartello', numero: 'Numero', mappa: 'Mappa', timeline: 'Timeline', giornale: 'Giornale', capitolo: 'Capitolo', intro: 'Titolo' };
  modale(`<div class="sezione">Scena ${i + 1} di ${v.piano.length} · ${esc(tipi[s.tipo] || s.tipo)}${s.video ? ' · filmato' : ''}</div>
    ${u ? `<img src="${esc(u)}" style="width:100%;border-radius:12px;margin:10px 0" alt="">` : ''}
    <p style="color:var(--mute);font-size:14px;line-height:1.5">«${esc(s.voce || '')}»</p>
    ${s.tipo === 'foto' ? `<label>Didascalia (luogo, anno)</label><input id="did" value="${esc(s.didascalia || '')}" placeholder="Nessuna">
      <label>Nome a schermo</label><input id="nom" value="${esc(s.nome || '')}" placeholder="Nessuno">` : ''}
    <label>Cosa vorresti vedere invece? (facoltativo)</label>
    <textarea id="nota" placeholder="Es. mani che lavorano il cioccolato, una fabbrica degli anni '50…">${esc(s.rifare?.nota || '')}</textarea>
    <div class="azioni"><button class="btn ghost" data-chiudi>Chiudi</button>${s.rifare ? '<button class="btn" id="annulla">Togli segnalazione</button>' : ''}${s.tipo === 'foto' ? '<button class="btn" id="testi">Salva solo i testi</button>' : ''}<button class="btn oro" id="rifai">Rifai questa immagine</button></div>`,
  (m, chiudi) => {
    const salvaPiano = async (cambia, msg) => {
      const piano = structuredClone(v.piano); cambia(piano[i]);
      const { error } = await sb.from('fv_video').update({ piano }).eq('id', v.id);
      if (error) return toast('Errore nel salvataggio');
      v.piano = piano; chiudi(); vibra(); toast(msg); apriVideo(v.id);
    };
    $('#rifai', m).onclick = () => salvaPiano((x) => (x.rifare = { immagine: true, nota: $('#nota', m).value.trim() }), 'Scena segnata da rifare');
    $('#testi', m) && ($('#testi', m).onclick = () => salvaPiano((x) => {
      const d = $('#did', m).value.trim(), n = $('#nom', m).value.trim();
      if (d) x.didascalia = d; else delete x.didascalia;
      if (n) x.nome = n; else { delete x.nome; delete x.ruolo; }
      x.rifare = { ...(x.rifare || {}), testi: true };
    }, 'Testi salvati: l\'anteprima si aggiorna con la correzione'));
    $('#annulla', m) && ($('#annulla', m).onclick = () => salvaPiano((x) => delete x.rifare, 'Segnalazione tolta'));
  });
}

// =====================================================================
// ARCHIVIO: tutti i video finiti, da guardare subito
// =====================================================================
const FILTRI_ARCH = [['guardare', 'Da guardare', ['approvazione_finale']], ['short', 'Short e Reel', 'short'], ['pronti', 'Pronti', ['pronto']], ['pubblicati', 'Pubblicati', ['pubblicato']], ['scartati', 'Scartati', ['scartato']], ['tutti', 'Tutti', null]];
function videoDi(v) {
  const o = conUrl(v.output) || {}; const mt = conUrl(S.lavori.find((x) => x.video_id === v.id && x.agente === 'montatore')?.output) || {};
  return { src: o['Anteprima per telefono'] || mt.video, hd: o['Video completo HD (per YouTube)'] || o['Video completo'] || mt.download, poster: mt.fotogrammi?.[Math.min(2, (mt.fotogrammi?.length || 1) - 1)] || mt.poster, durata: mt.durata };
}
// tutti gli Short/Reel montati, da tutti i video
const tuttiShort = () => S.video.flatMap((v) => (conUrl(v.metadati?.shorts) || []).map((x) => ({ ...x, video_id: v.id, titolo: v.titolo })));
function paginaShort() {
  const lista = tuttiShort();
  $('#arch-contenuto').innerHTML = `<div class="arch-griglia short-griglia">${lista.map((x, i) => `
      <button class="arch-video" data-sh="${i}">
        <div class="arch-cop short-cop">${x.poster ? `<img src="${esc(x.poster)}" alt="" loading="lazy">` : '<div class="b-ph"></div>'}<i>${I.archivio}</i>${x.durata ? `<em>${esc(x.durata)}</em>` : ''}</div>
        <b>${esc(x.gancio || 'Short ' + x.n)}</b><div class="arch-sotto"><span class="arch-auto">${esc(x.titolo)}</span></div>
      </button>`).join('') || '<div class="vuoto">Nessuno Short ancora: quando gli agenti ne montano uno arriva qui.</div>'}</div>`;
  $$('[data-sh]').forEach((b) => (b.onclick = () => guardaShort(lista[+b.dataset.sh])));
}
function guardaShort(x) {
  modale(`<div class="sezione">Short / Reel · ${esc(x.durata || '')}</div>
    <h2 class="serif" style="margin-bottom:6px">${esc(x.gancio || 'Short ' + x.n)}</h2><p class="nota-costo" style="margin-bottom:12px">da “${esc(x.titolo)}”</p>
    ${x.video ? `<video class="arch-player short-player" src="${esc(x.video)}" ${x.poster ? `poster="${esc(x.poster)}"` : ''} controls playsinline autoplay></video>` : ''}
    ${x.hd ? `<a class="btn sm" href="${esc(x.hd)}" target="_blank" rel="noopener" style="margin-top:10px">${I.installa} Scarica HD per Reel e Shorts</a>` : ''}`, () => {});
}
function paginaArchivio() {
  S.filtroArch = S.filtroArch || 'guardare';
  const finiti = S.video.filter((v) => ['approvazione_finale', 'pronto', 'pubblicato', 'scartato'].includes(v.fase) && (v.output && Object.keys(v.output).length));
  const conta = (f) => (f === 'short' ? tuttiShort().length : finiti.filter((v) => !f || f.includes(v.fase)).length);
  const filtro = FILTRI_ARCH.find((x) => x[0] === S.filtroArch);
  const lista = filtro[2] === 'short' ? [] : finiti.filter((v) => !filtro[2] || filtro[2].includes(v.fase));
  $('#pagina').innerHTML = `
    <div class="testa-pag"><div><h1 class="serif">Archivio</h1><p>Tutti i video montati. Tocca per guardarlo e decidere.</p></div></div>
    <div class="arch-filtri">${FILTRI_ARCH.map(([k, n, f]) => `<button data-f="${k}" class="${k === S.filtroArch ? 'on' : ''}">${n}<b>${conta(f)}</b></button>`).join('')}</div>
    <div id="arch-contenuto"><div class="arch-griglia">${lista.map((v) => { const x = videoDi(v); return `
      <button class="arch-video" data-v="${v.id}">
        <div class="arch-cop">${x.poster ? `<img src="${esc(x.poster)}" alt="" loading="lazy">` : '<div class="b-ph"></div>'}<i>${I.archivio}</i>${x.durata ? `<em>${esc(x.durata)}</em>` : ''}</div>
        <b>${esc(v.titolo)}</b><div class="arch-sotto">${chipFase(v.fase)}${v.automatico ? '<span class="arch-auto">redazione</span>' : ''}</div>
      </button>`; }).join('') || `<div class="vuoto">${S.filtroArch === 'guardare' ? 'Nessun video da guardare: quando gli agenti ne finiscono uno arriva qui.' : 'Nessun video in questa sezione.'}</div>`}</div></div>`;
  if (filtro[2] === 'short') paginaShort();
  $$('[data-f]').forEach((b) => (b.onclick = () => { vibra(); S.filtroArch = b.dataset.f; paginaArchivio(); }));
  $$('[data-v]', $('#pagina')).forEach((b) => (b.onclick = () => guardaVideo(b.dataset.v)));
}
function guardaVideo(id) {
  const v = S.video.find((x) => x.id === id); if (!v) return;
  const x = videoDi(v);
  const az = {
    approvazione_finale: `<button class="btn oro" data-a="pronto">Approva</button>${v.piano?.length ? '<button class="btn" data-a="correggi">Correggi scene</button>' : ''}<button class="btn ghost rosso" data-a="scartato">Scarta</button>`,
    pronto: '<button class="btn oro" data-a="pubblicato">Segna come pubblicato</button><button class="btn" data-a="approvazione_finale">Rimetti da guardare</button>',
    pubblicato: '<button class="btn" data-a="pronto">Non ancora pubblicato</button>',
    scartato: '<button class="btn" data-a="approvazione_finale">Recupera</button>',
  }[v.fase] || '';
  modale(`<div class="sezione">${esc(FASI[v.fase])}${x.durata ? ' · ' + esc(x.durata) : ''}</div>
    <h2 class="serif" style="margin-bottom:12px">${esc(v.titolo)}</h2>
    ${x.src ? `<video class="arch-player" src="${esc(x.src)}" ${x.poster ? `poster="${esc(x.poster)}"` : ''} controls playsinline autoplay></video>` : '<div class="nota-costo">Anteprima non disponibile</div>'}
    ${['in_corso', undefined, null].includes(v.metadati?.shorts_stato) && v.metadati?.pacchetto ? '<div class="nota-costo" style="margin-top:12px">Pacchetto in preparazione: Short e testi nuovi in arrivo…</div>' : v.metadati?.pacchetto ? '<button class="btn oro" data-a="pacchetto" style="margin-top:12px;width:100%">📦 Pacchetto pubblicazione: video, Short e testi</button>' : v.metadati?.shorts_stato === 'in_corso' ? '<div class="nota-costo" style="margin-top:12px">Pacchetto in preparazione…</div>' : ''}
    ${x.hd ? `<a class="btn sm" href="${esc(x.hd)}" target="_blank" rel="noopener" style="margin-top:10px">${I.installa} Scarica HD per YouTube</a>` : ''}
    ${(() => { const sh = conUrl(v.metadati?.shorts) || []; if (v.metadati?.shorts_stato === 'in_corso') return '<div class="nota-costo" style="margin-top:14px">Short e Reel in montaggio…</div>'; return sh.length ? `<div class="sezione" style="margin-top:16px">Short e Reel</div><div class="short-fila">${sh.map((x, i) => `<button class="short-mini" data-shv="${i}">${x.poster ? `<img src="${esc(x.poster)}" alt="">` : ''}<span>${esc(x.durata || '')}</span></button>`).join('')}</div>` : ''; })()}
    ${v.metadati?.titoli_proposti?.length ? `<div class="sezione" style="margin-top:16px">Titoli proposti</div><ul class="arch-titoli">${v.metadati.titoli_proposti.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    ${v.piano?.length && ['approvazione_finale', 'pronto'].includes(v.fase) ? '<button class="btn" data-a="revisione" style="margin-top:12px;width:100%">🔍 Ripassa dal controllo qualità</button><div class="nota-costo">Rifà solo le scene fuori regola, poi rimonta video, Short e pacchetto. Circa 0,30 $</div>' : ''}
    <div class="azioni">${az}<button class="btn ghost" data-a="scheda">Scheda completa</button></div>`,
  (m, chiudi) => { $$('[data-shv]', m).forEach((b) => (b.onclick = () => { const x = (conUrl(v.metadati?.shorts) || [])[+b.dataset.shv]; chiudi(); guardaShort({ ...x, titolo: v.titolo }); })); $$('[data-a]', m).forEach((b) => (b.onclick = async () => {
    const a = b.dataset.a;
    if (a === 'scheda') { chiudi(); return apriVideo(v.id); }
    if (a === 'pacchetto') { chiudi(); return apriPacchetto(v.id); }
    if (a === 'revisione') {
      if (!confirm('Ripassare il video dal controllo qualità? Si rifanno solo le scene che non seguono le regole, poi si rimonta.')) return;
      const { error } = await sb.from('fv_video').update({ fase: 'correzione', errore: null, metadati: { ...(v.metadati || {}), revisione: true } }).eq('id', v.id);
      if (error) return toast('Non riuscito: riprova');
      chiudi(); toast('Mandato al controllo qualità: ti avviso quando è rimontato'); return ricarica(() => { if (S.pagina === 'archivio') paginaArchivio(); else aggiorna(); });
    }
    if (a === 'correggi') { await sb.from('fv_video').update({ fase: 'approvazione_storyboard' }).eq('id', v.id); chiudi(); await caricaTutto(); return apriVideo(v.id); }
    if (a === 'scartato' && !confirm('Scartare questo video? Gli agenti ne prepareranno un altro al suo posto.')) return;
    if (m._occupato) return; m._occupato = true; $$('[data-a]', m).forEach((x) => (x.disabled = true)); b.textContent = 'Un attimo…';
    const { error } = await sb.from('fv_video').update({ fase: a, errore: null }).eq('id', v.id);
    m._occupato = false;
    if (error) { $$('[data-a]', m).forEach((x) => (x.disabled = false)); return toast('Non riuscito: riprova'); }
    v.fase = a;
    vibra(); chiudi(); toast({ pronto: 'Approvato: è tra i pronti', pubblicato: 'Segnato come pubblicato', scartato: 'Scartato', approvazione_finale: 'Rimesso da guardare' }[a] || 'Fatto');
    if (S.pagina === 'archivio') paginaArchivio();
    ricarica(() => { if (S.pagina === 'archivio') paginaArchivio(); else aggiorna(); });
  })); });
}

// Pacchetto di pubblicazione: per ogni posto il file da scaricare e i testi da copiare, niente altri passaggi
function apriPacchetto(id) {
  const v = S.video.find((x) => x.id === id); const pk = conUrl(v?.metadati?.pacchetto); if (!pk) return;
  const cp = window.__copia ||= {};
  let k = 0;
  const testo = (nome, t) => { if (!t) return ''; const key = 'pk' + (k++); cp[key] = t; return `<div style="margin-top:10px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-size:12px;color:var(--mute);text-transform:uppercase;letter-spacing:2px">${nome}</b><button class="btn ghost" style="padding:6px 14px;font-size:13px" data-copia="${key}">Copia</button></div><div style="white-space:pre-wrap;margin-top:4px;line-height:1.45;font-size:15px;max-height:9.5em;overflow:auto">${esc(t)}</div></div>`; };
  const scarica = (u, nome) => u ? `<a class="btn sm" href="${esc(u)}" target="_blank" rel="noopener" download style="margin-top:8px">${I.installa} ${nome}</a>` : '';
  const posto = (titolo, corpo) => `<div class="box" style="margin-top:14px"><h4>${titolo}</h4>${corpo}</div>`;
  const yt = pk.youtube || {};
  // copertine del Grafico: la migliore per prima, ognuna da scaricare; Instagram: copertina + carosello + didascalia
  const scaricaImg = (u, nome) => u ? `${esc(u)}${u.includes('?') ? '&' : '?'}download=${encodeURIComponent(nome)}` : '';
  const cop = pk.copertine;
  const bloccoCopertine = cop?.youtube?.length ? posto('🖼️ Copertine YouTube', `<p style="color:var(--mute);font-size:13px;margin:4px 0 10px">La prima è la preferita dal direttore creativo. Scaricala e caricala come miniatura.</p>
    ${cop.youtube.map((c, k) => `<div style="margin-top:${k ? 14 : 0}px"><img src="${esc(c.url)}" alt="" style="width:100%;border-radius:12px;display:block"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px"><span style="font-size:13px;color:var(--mute)">${k === 0 ? '⭐ Consigliata · ' : ''}voto ${c.voto || '–'}/10${c.problema ? ' · ' + esc(c.problema) : ''}</span><a class="btn sm" href="${c.hd ? esc(c.hd) : scaricaImg(c.url, `copertina-${k + 1}.jpg`)}" target="_blank" rel="noopener">${I.installa} Scarica</a></div></div>`).join('')}`) : '';
  const igImg = [cop?.instagram?.copertina, ...(cop?.instagram?.carosello || [])].filter(Boolean);
  const bloccoInstagram = igImg.length ? posto('📷 Post Instagram (carosello)', `<div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:6px">${igImg.map((u, k) => `<a href="${cop.instagram.hd?.[k] ? esc(cop.instagram.hd[k]) : scaricaImg(u, `instagram-${k + 1}.jpg`)}" target="_blank" rel="noopener" style="flex:0 0 46%"><img src="${esc(u)}" alt="" style="width:100%;border-radius:10px;display:block"></a>`).join('')}</div><p style="color:var(--mute);font-size:13px;margin:6px 0 0">Tocca un'immagine per scaricarla. Pubblicale in quest'ordine.</p>${testo('Didascalia', cop.instagram.didascalia)}`) : '';
  const html = `<div class="sezione">Pacchetto pubblicazione</div><h2 class="serif" style="margin-bottom:6px">${esc(v.titolo)}</h2>
    <p style="color:var(--mute);font-size:14px;margin:0">Per ogni posto: scarica il video, copia i testi, pubblica.</p>
    ${posto('▶️ YouTube · video lungo', scarica(yt.video, 'Scarica il video HD') + testo('Titolo', yt.titolo) + testo('Descrizione', yt.descrizione) + testo('Tag', yt.tag))}
    ${bloccoCopertine}
    ${bloccoInstagram}
    ${(pk.shorts || []).map((s) => posto(`📱 Short ${s.n}${s.durata ? ' · ' + esc(s.durata) : ''}`,
      `${s.poster ? `<img src="${esc(s.poster)}" alt="" style="width:96px;border-radius:10px;float:right;margin:0 0 8px 10px">` : ''}${scarica(s.hd || s.video, 'Scarica lo Short')}${s.hd && s.video ? scarica(s.video, 'versione leggera') : ''}<div style="clear:both"></div>
      <div class="sezione" style="margin-top:12px">YouTube Shorts</div>${testo('Titolo', s.youtube_titolo)}${testo('Descrizione', s.youtube_descrizione)}
      <div class="sezione" style="margin-top:12px">TikTok</div>${testo('Didascalia', s.tiktok)}
      <div class="sezione" style="margin-top:12px">Instagram Reel</div>${testo('Didascalia', s.instagram)}`)).join('')}
    <div class="azioni"><button class="btn ghost" data-chiudi>Chiudi</button><button class="btn oro" id="pubblicato">Segna come pubblicato</button></div>`;
  modale(html, (m, chiudi) => ($('#pubblicato', m).onclick = async () => {
    const { error } = await sb.from('fv_video').update({ fase: 'pubblicato' }).eq('id', v.id);
    if (error) return toast('Non riuscito: riprova');
    v.fase = 'pubblicato'; chiudi(); toast('Segnato come pubblicato'); if (S.pagina === 'archivio') paginaArchivio();
  }));
}

// =====================================================================
// OGGI: la prima pagina. Solo tre cose: cosa aspetta te, cosa fanno gli agenti, quanto hai speso
// =====================================================================
const MINUTI_FASE = { progetto: 3, ricerca: 8, copione: 10, scene: 8, voce: 6, immagini: 15, immagini_da_capo: 15, correzione: 12, controllo: 5, montaggio: 35, in_montaggio: 30 };
function paginaOggi() {
  const vs = S.video.filter((v) => v.fase !== 'scartato');
  const tuoi = [], lavoro = [];
  for (const v of vs) {
    if (v.fase === 'approvazione_progetto') tuoi.push({ v, perche: 'Progetto da approvare prima di spendere', bottone: 'Guarda il progetto', fa: 'scheda' });
    else if (v.fase === 'approvazione_copione') tuoi.push({ v, perche: 'Copione da leggere', bottone: 'Leggi', fa: 'scheda' });
    else if (v.fase === 'approvazione_storyboard') tuoi.push({ v, perche: 'Storyboard da guardare', bottone: 'Guarda le scene', fa: 'scheda' });
    else if (v.fase === 'approvazione_finale') tuoi.push({ v, perche: 'Video montato: guardalo e approvalo', bottone: 'Guarda', fa: 'guarda' });
    else if (v.fase === 'errore') tuoi.push({ v, perche: `Fermo: ${String(v.errore || '').slice(0, 90)}`, bottone: 'Vedi', fa: 'scheda', rosso: true });
    else if (v.fase === 'pronto') tuoi.push({ v, perche: v.metadati?.pacchetto && v.metadati?.shorts_stato === 'fatto' ? 'Pronto da pubblicare: video, Short e testi' : 'Pronto (pacchetto in preparazione)', bottone: v.metadati?.pacchetto && v.metadati?.shorts_stato === 'fatto' ? '📦 Pubblica' : 'Guarda', fa: v.metadati?.pacchetto && v.metadati?.shorts_stato === 'fatto' ? 'pacchetto' : 'guarda' });
    else if (MINUTI_FASE[v.fase] || (v.metadati?.shorts_stato === 'in_corso')) lavoro.push(v);
  }
  // in lavorazione anche gli Short di un video già approvato
  vs.filter((v) => ['pronto', 'approvazione_finale'].includes(v.fase) && v.metadati?.shorts_stato === 'in_corso' && !lavoro.includes(v)).forEach((v) => lavoro.push(v));
  const ora = new Date(), giorno = ora.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  const notOk = typeof Notification !== 'undefined' && Notification.permission === 'granted';
  const copertina = (v) => { const x = videoDi(v); return x.poster ? `<img src="${esc(x.poster)}" alt="" loading="lazy">` : `<span>${I.archivio}</span>`; };
  const stima = (v) => {
    if (v.metadati?.shorts_stato === 'in_corso' && !MINUTI_FASE[v.fase]) return 'Short e pacchetto · circa 10 min';
    const att = S.lavori.find((l) => l.video_id === v.id && l.stato === 'al_lavoro');
    const da = Math.max(0, Math.round((Date.now() - new Date(v.aggiornato_il)) / 60000));
    const resto = Math.max(1, (MINUTI_FASE[v.fase] || 10) - da);
    return `${esc(FASI[v.fase] || v.fase)}${att ? ' · ' + esc(agente(att.agente).nome) + (att.progresso ? ` ${att.progresso}%` : '') : ''} · ${da > (MINUTI_FASE[v.fase] || 10) * 2 ? 'ci sta mettendo più del solito' : 'circa ' + resto + ' min'}`;
  };
  $('#pagina').innerHTML = `
    <div class="testa-pag"><div><h1 class="serif">Oggi</h1><p>${esc(giorno.charAt(0).toUpperCase() + giorno.slice(1))}</p></div></div>
    ${notOk ? '' : `<button class="oggi-avviso" id="oggiNot"><b>🔔 Attiva le notifiche</b><span>Così ti avviso io quando un video è pronto o qualcosa si ferma: non devi più venire a controllare.</span></button>`}
    <div class="sezione">Tocca a te ${tuoi.length ? `· ${tuoi.length}` : ''}</div>
    <div class="oggi-lista">${tuoi.length ? tuoi.map((t, i) => `
      <div class="oggi-voce ${t.rosso ? 'rosso' : ''}" data-t="${i}"><div class="oggi-cop">${copertina(t.v)}</div>
        <div class="oggi-testo"><b>${esc(t.v.titolo)}</b><span>${esc(t.perche)}</span></div>
        <button class="btn ${t.rosso ? '' : 'oro'} sm" data-t="${i}">${t.bottone}</button></div>`).join('') : '<div class="vuoto" style="padding:22px">Niente da fare per te adesso. Ti avviso io quando serve.</div>'}</div>
    <div class="sezione" style="margin-top:22px">Agenti al lavoro ${lavoro.length ? `· ${lavoro.length}` : ''}</div>
    <div class="oggi-lista">${lavoro.length ? lavoro.map((v) => `
      <div class="oggi-voce" data-v="${v.id}"><div class="oggi-cop lavora"><i></i></div>
        <div class="oggi-testo"><b>${esc(v.titolo)}</b><span>${stima(v)}</span></div></div>`).join('') : '<div class="vuoto" style="padding:22px">Nessun video in lavorazione in questo momento.</div>'}</div>
    <div class="sezione" style="margin-top:22px">Redazione</div>
    <div class="redazione" id="redazione"></div>`;
  $('#oggiNot') && ($('#oggiNot').onclick = attivaNotifiche);
  $$('[data-t]').forEach((el) => (el.onclick = (e) => {
    e.stopPropagation(); vibra();
    const t = tuoi[+el.dataset.t];
    if (t.fa === 'guarda') guardaVideo(t.v.id); else if (t.fa === 'pacchetto') apriPacchetto(t.v.id); else apriVideo(t.v.id);
  }));
  $$('[data-v]', $('#pagina')).forEach((el) => (el.onclick = () => { vibra(); apriVideo(el.dataset.v); }));
  disegnaRedazione();
}

// =====================================================================
// IDEE
// =====================================================================
async function paginaIdee() {
  $('#pagina').innerHTML = `
    <div class="testa-pag"><div><h1 class="serif">Idee</h1><p>Le storie da raccontare. Lo scout ne trova di nuove ogni giorno e le valuta; gli agenti producono da sole quelle col punteggio più alto. Metti in priorità quelle che vuoi prima.</p></div>
      <div class="dx"><button class="btn oro" id="nuova">${I.piu} Nuova idea</button></div></div>
    <div class="arch-filtri" id="filtriIdee">${[['dafare', 'Da fare'], ['fatte', 'Fatte'], ['scartate', 'Scartate']].map(([k, t]) => `<button data-fi="${k}" class="${(S.filtroIdee || 'dafare') === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div id="statoIdee" class="nota-costo" style="margin:10px 0 4px"></div>
    <div id="lista"><div class="vuoto">Carico…</div></div>`;
  $$('[data-fi]').forEach((b) => (b.onclick = () => { S.filtroIdee = b.dataset.fi; vibra(); paginaIdee(); }));
  $('#nuova').onclick = () => modale(`
    <h2 class="serif">Nuova idea</h2>
    <label>Storia</label><input id="t" placeholder="Es. Come è nata Zara">
    <label>Perché funziona</label><textarea id="d" placeholder="Cosa la rende interessante, il colpo di scena…"></textarea>
    <div class="azioni"><button class="btn" data-chiudi>Annulla</button><button class="btn oro" id="ok">Salva</button></div>`,
  (m, chiudi) => ($('#ok', m).onclick = async () => {
    const titolo = $('#t', m).value.trim(); if (!titolo) return;
    await sb.from('fv_idee').insert({ titolo, descrizione: $('#d', m).value.trim() || null, stato: 'approvata', origine: 'sule', canale_id: S.canale || null }); chiudi(); paginaIdee(); toast('Idea in priorità: sarà la prossima prodotta');
  }));
  let q = sb.from('fv_idee').select('*').order('punteggio', { ascending: false, nullsFirst: false }).order('creato_il', { ascending: false });
  if (S.canale) q = q.or(`canale_id.eq.${S.canale},canale_id.is.null`);
  const { data } = await q;
  const ordine = { approvata: 0, proposta: 1, in_produzione: 2, fatta: 3 };
  // le storie già fatte e quelle scartate non restano in mezzo: ognuna nella sua scheda
  const gruppo = { dafare: ['approvata', 'proposta', 'in_produzione'], fatte: ['fatta'], scartate: ['scartata'] }[S.filtroIdee || 'dafare'];
  const inLista = (data || []).filter((i) => ['approvata', 'proposta'].includes(i.stato)).length;
  const { data: red } = await sb.from('fv_impostazioni').select('valore').eq('chiave', 'redazione').maybeSingle();
  const minime = red?.valore?.idee_minime || 5;
  $('#statoIdee').textContent = `${inLista} storie in attesa di produzione. Lo scout ne cerca di nuove da solo quando scendono sotto ${minime} (al massimo una volta al giorno, se c'è budget nel mese).`;
  const lista = (data || []).filter((i) => gruppo.includes(i.stato)).sort((a, b) => (ordine[a.stato] ?? 9) - (ordine[b.stato] ?? 9));
  const stato = { approvata: '<span class="chip"><i></i>In priorità</span>', in_produzione: '<span class="chip run"><i></i>In produzione</span>', fatta: '<span class="chip ok"><i></i>Fatta</span>', scartata: '<span class="chip mute"><i></i>Scartata</span>' };
  $('#lista').innerHTML = lista.map((i) => `
    <div class="idea">${i.punteggio ? `<div class="punteggio" style="--p:${i.punteggio}"><b>${i.punteggio}</b></div>` : ''}<div style="flex:1;min-width:0"><b>${esc(i.titolo)}</b>${i.descrizione ? `<p>${esc(i.descrizione)}</p>` : ''}${i.motivo ? `<p class="motivo">${esc(i.motivo)}</p>` : ''}<span class="origine">${i.origine === 'scout' ? 'Trovata dallo scout' : 'Tua idea'}</span></div>
      <div class="azioni-idea">${i.stato === 'proposta' ? `<button class="btn oro sm" data-ok="${i.id}">Metti in priorità</button><button class="btn sm ghost" data-no="${i.id}">Scarta</button>` : i.stato === 'approvata' ? `${stato.approvata}<button class="btn sm ghost" data-no="${i.id}">Scarta</button>` : stato[i.stato] || ''}</div>
    </div>`).join('') || `<div class="vuoto">${{ dafare: 'Nessuna storia in attesa: lo scout ne porterà di nuove entro un giorno.', fatte: 'Nessuna storia ancora prodotta.', scartate: 'Nessuna storia scartata.' }[S.filtroIdee || 'dafare']}</div>`;
  $$('[data-ok]').forEach((b) => (b.onclick = async () => { await sb.from('fv_idee').update({ stato: 'approvata' }).eq('id', b.dataset.ok); vibra(); toast('In priorità: sarà tra le prossime prodotte'); paginaIdee(); }));
  $$('[data-no]').forEach((b) => (b.onclick = async () => { await sb.from('fv_idee').update({ stato: 'scartata' }).eq('id', b.dataset.no); paginaIdee(); }));
}

// =====================================================================
// AGENTI
// =====================================================================
function paginaAgenti() {
  $('#pagina').innerHTML = `
    <div class="testa-pag"><div><h1 class="serif">Agenti</h1><p>La squadra coordinata dal Cervello. Ogni agente nuovo entra nella Sala di controllo e lavora nelle prossime produzioni.</p></div>
      <div class="dx"><button class="btn oro" id="nuovo">${I.piu} Nuovo agente</button></div></div>
    ${Object.entries(REP).map(([r, n]) => { const g = S.agenti.filter((a) => (a.reparto || 'youtube') === r); return g.length ? `<div class="sezione" style="margin:22px 0 12px">Reparto ${n}</div>
    <div class="griglia-ag">${g.map((a) => `
      <div class="ag ${a.attivo ? '' : 'spento'}" style="--c:${a.colore}">
        <div class="top"><div class="av">${a.ordine}</div><div><h4>${esc(a.nome)}</h4><div class="ruolo">${esc(a.ruolo)}</div></div>
          <button class="interr ${a.attivo ? 'on' : ''}" data-attiva="${a.codice}" title="${a.attivo ? 'Attivo' : 'Spento'}" aria-label="Attiva o spegni"></button></div>
        <p>${esc(a.descrizione || '')}</p>
        <div class="piede"><span class="chip mute">${esc(DOVE[a.dove_gira])}</span>${a.dipende_da ? `<span class="chip mute">dopo ${esc(agente(a.dipende_da).nome)}</span>` : ''}<button class="btn sm ghost" data-mod="${a.codice}" style="margin-left:auto">Modifica</button></div>
      </div>`).join('')}</div>` : ''; }).join('')}
    <div class="avviso" style="margin-top:18px">Un agente nuovo compare subito nella Sala di controllo e nelle prossime produzioni. Per farlo lavorare davvero serve il suo programma: lo scriviamo insieme quando lo crei.</div>`;
  $('#nuovo').onclick = () => schedaAgente();
  $$('[data-mod]').forEach((b) => (b.onclick = () => schedaAgente(agente(b.dataset.mod))));
  $$('[data-attiva]').forEach((b) => (b.onclick = async () => {
    const a = agente(b.dataset.attiva);
    await sb.from('fv_agenti').update({ attivo: !a.attivo }).eq('codice', a.codice);
    await caricaTutto(); paginaAgenti();
  }));
}

function schedaAgente(a = null) {
  const nuovo = !a;
  const colori = ['#5b9bd5', '#c77dba', '#d4a24c', '#e07b53', '#5fb37a', '#7c8cf0', '#4fb8b0', '#e0c35a', '#d0634e'];
  const posizioni = S.agenti.map((x) => `<option value="${x.ordine + 1}">Dopo ${esc(x.nome)}</option>`).join('');
  modale(`
    <h2 class="serif">${nuovo ? 'Nuovo agente' : 'Modifica ' + esc(a.nome)}</h2>
    <div class="riga"><div><label>Nome</label><input id="n" value="${esc(a?.nome || '')}" placeholder="Es. Traduttore"></div>
      <div><label>Ruolo in breve</label><input id="r" value="${esc(a?.ruolo || '')}" placeholder="Es. Traduce i sottotitoli"></div></div>
    <label>Cosa fa, nel dettaglio</label><textarea id="d" placeholder="Descrivi il compito come lo spiegheresti a un collaboratore">${esc(a?.descrizione || '')}</textarea>
    <div class="riga">
      <div><label>Reparto</label><select id="rep">${Object.entries(REP).map(([k, t]) => `<option value="${k}" ${(a?.reparto || 'youtube') === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div><label>Riceve il lavoro da</label><select id="dip"><option value="">Dal Cervello (nessuno)</option>${S.agenti.filter((x) => x.codice !== a?.codice).map((x) => `<option value="${x.codice}" ${a?.dipende_da === x.codice ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></div>
    </div>
    <div class="riga">
      <div><label>Posizione nella catena</label><select id="o">${nuovo ? `<option value="1">All'inizio</option>${posizioni}` : `<option value="${a.ordine}">${a.ordine}° (attuale)</option>`}</select></div>
      <div><label>Lavora su</label><select id="g">${Object.entries(DOVE).map(([k, t]) => `<option value="${k}" ${a?.dove_gira === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    </div>
    <label>Colore</label><div style="display:flex;gap:8px;flex-wrap:wrap" id="col">${colori.map((c) => `<button type="button" data-c="${c}" style="width:30px;height:30px;border-radius:9px;border:2px solid ${c === (a?.colore || colori[0]) ? '#fff' : 'transparent'};background:${c}"></button>`).join('')}</div>
    <div class="azioni"><button class="btn" data-chiudi>Annulla</button><button class="btn oro" id="ok">${nuovo ? 'Assumi agente' : 'Salva'}</button></div>`,
  (m, chiudi) => {
    let colore = a?.colore || colori[0];
    if (nuovo) { $('#o', m).value = String(Math.max(0, ...S.agenti.map((x) => x.ordine)) + 1); const ult = [...S.agenti].sort((p, q) => q.ordine - p.ordine)[0]; if (ult) $('#dip', m).value = ult.codice; }
    $$('[data-c]', m).forEach((b) => (b.onclick = () => { colore = b.dataset.c; $$('[data-c]', m).forEach((x) => (x.style.borderColor = x === b ? '#fff' : 'transparent')); }));
    $('#ok', m).onclick = async () => {
      const nome = $('#n', m).value.trim(), ruolo = $('#r', m).value.trim();
      if (!nome || !ruolo) return toast('Servono nome e ruolo');
      const dati = { nome, ruolo, descrizione: $('#d', m).value.trim() || null, dove_gira: $('#g', m).value, colore, reparto: $('#rep', m).value, dipende_da: $('#dip', m).value || null };
      let error;
      if (nuovo) {
        let codice = slug(nome); if (S.agenti.some((x) => x.codice === codice)) codice += '_' + Date.now().toString(36).slice(-3);
        const ordine = Number($('#o', m).value);
        for (const x of [...S.agenti].filter((x) => x.ordine >= ordine).sort((p, q) => q.ordine - p.ordine)) await sb.from('fv_agenti').update({ ordine: x.ordine + 1 }).eq('codice', x.codice);
        ({ error } = await sb.from('fv_agenti').insert({ ...dati, codice, ordine }));
      } else ({ error } = await sb.from('fv_agenti').update(dati).eq('codice', a.codice));
      if (error) return toast('Errore: ' + error.message);
      chiudi(); await caricaTutto(); paginaAgenti(); toast(nuovo ? `${nome} è entrato in squadra` : 'Salvato');
    };
  });
}

// =====================================================================
// IMPOSTAZIONI
// =====================================================================
const ETICHETTE = { canale: 'Canale', formato: 'Formato dei video', voce: 'Voce narrante', lingua: 'Lingua', nicchia: 'Nicchia', principio: 'Principio guida', durata_min: 'Durata minima (min)', durata_max: 'Durata massima (min)', short_per_video: 'Short per video', video_a_settimana: 'Video a settimana', provider: 'Servizio', voice_id: 'ID voce ElevenLabs', redazione: 'Redazione automatica', attiva: 'Attiva (true / false)', magazzino: 'Video in magazzino', budget_mese_usd: 'Budget mensile Claude ($)', idee_minime: 'Idee minime in lista', budget: 'Tetto di spesa per video', usd_per_video: 'Dollari per video', manuale: 'Manuale di stile degli agenti' };
// Notifiche push: il telefono si iscrive con la chiave pubblica generata dal server degli agenti
async function attivaNotifiche() {
  try {
    if (typeof Notification === 'undefined' || !('PushManager' in window)) return toast('Su iPhone le notifiche funzionano solo dall\'app installata: apri FB.VID dall\'icona sulla schermata Home');
    // il permesso va chiesto SUBITO, dentro il tocco: su iPhone, se prima si aspetta il server, il sistema rifiuta la richiesta
    const permesso = await Notification.requestPermission();
    if (permesso !== 'granted') return toast(permesso === 'denied' ? 'Notifiche bloccate: Impostazioni del telefono → Notifiche → FB.VID → Consenti' : 'Permesso non dato: riprova');
    const { data: imp } = await sb.from('fv_impostazioni').select('valore').eq('chiave', 'notifiche').maybeSingle();
    const chiave = imp?.valore?.public_key;
    if (!chiave) return toast('Le notifiche saranno pronte dopo il prossimo giro degli agenti (entro un\'ora)');
    const reg = await navigator.serviceWorker.ready;
    const b64 = (x) => { const p = '='.repeat((4 - (x.length % 4)) % 4); const r = atob((x + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); };
    const abb = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(chiave) }));
    const j = abb.toJSON();
    const { error } = await sb.from('fv_notifiche').upsert({ endpoint: j.endpoint, chiavi: j.keys, dispositivo: navigator.userAgent.slice(0, 120) }, { onConflict: 'endpoint' });
    if (error) throw error;
    vibra(); toast('Notifiche attive su questo dispositivo');
  } catch (e) { toast('Non riesco ad attivare le notifiche: ' + (e.message || e)); }
}

async function paginaImpostazioni() {
  $('#pagina').innerHTML = `<div class="testa-pag"><div><h1 class="serif">Impostazioni</h1><p>Le regole della casa di produzione.</p></div></div><div id="imp"><div class="vuoto">Carico…</div></div>
    <div class="avviso" style="margin-top:18px">Le chiavi segrete (ElevenLabs, Pexels, Claude) non si scrivono qui: vanno nei Secrets di GitHub e di Supabase, dove nessuno può leggerle.</div>`;
  const { data } = await sb.from('fv_impostazioni').select('*').order('chiave');
  const notifiche = 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
  $('#imp').innerHTML = `<div class="box" style="margin-bottom:14px"><h4>Notifiche sul telefono</h4>
      <p style="color:var(--mute);font-size:14px;margin:0 0 12px">${notifiche ? 'Ricevi un avviso quando un video è pronto, quando gli agenti si fermano o finisce il budget.' : 'Su iPhone le notifiche funzionano solo con l\'app installata sulla schermata Home (Condividi → Aggiungi alla schermata Home), poi aprila da lì.'}</p>
      ${notifiche ? `<button class="btn oro sm" id="attivaNot">${Notification.permission === 'granted' ? 'Notifiche attive su questo dispositivo · riattiva' : 'Attiva le notifiche su questo dispositivo'}</button>` : ''}</div>` + (data || []).filter((s) => !['notifiche', 'supervisore'].includes(s.chiave)).map((s) => `
    <div class="box" style="margin-bottom:14px" data-k="${esc(s.chiave)}"><h4>${esc(ETICHETTE[s.chiave] || s.chiave)}</h4>
      ${s.chiave === 'manuale' ? `<ol class="manuale">${(s.valore?.regole || []).map((r) => `<li>${esc(r)}</li>`).join('')}</ol>` : `<div class="campi">${Object.entries(s.valore || {}).filter(([, v]) => v === null || typeof v !== 'object').map(([k, v]) => (typeof v === 'boolean' ? `<div><label>${esc((ETICHETTE[k] || k).replace(' (true / false)', ''))}</label><select data-campo="${esc(k)}" data-tipo="boolean"><option value="true" ${v ? 'selected' : ''}>Sì</option><option value="false" ${v ? '' : 'selected'}>No</option></select></div>` : `<div><label>${esc(ETICHETTE[k] || k)}</label><input data-campo="${esc(k)}" data-tipo="${typeof v}" value="${esc(v ?? '')}"></div>`)).join('')}</div>
      <div style="margin-top:12px"><button class="btn sm" data-salva>Salva</button></div>`}</div>`).join('');
  $('#attivaNot') && ($('#attivaNot').onclick = attivaNotifiche);
  $$('[data-salva]').forEach((b) => (b.onclick = async () => {
    const box = b.closest('[data-k]'); const valore = {};
    $$('[data-campo]', box).forEach((i) => { const t = i.dataset.tipo, x = i.value.trim(); valore[i.dataset.campo] = t === 'number' ? Number(x) : t === 'boolean' ? x === 'true' : x === '' ? null : x; });
    const { error } = await sb.from('fv_impostazioni').update({ valore }).eq('chiave', box.dataset.k);
    toast(error ? 'Errore nel salvataggio' : 'Salvato');
  }));
}

// =====================================================================
// CANALI
// =====================================================================
function paginaCanali() {
  $('#pagina').innerHTML = `
    <div class="testa-pag"><div><h1 class="serif">Canali</h1><p>Gli stessi agenti lavorano per tutti i canali. Ogni canale ha la sua nicchia, la sua voce e il suo manuale di stile.</p></div>
      <div class="dx"><button class="btn oro" id="nuovoC">${I.piu} Nuovo canale</button></div></div>
    <div class="griglia-ag">${S.canali.map((c) => `
      <div class="ag ${c.stato === 'attivo' ? '' : 'spento'}" style="--c:${c.colore}">
        <div class="top"><div class="av">${esc(c.nome[0])}</div><div><h4>${esc(c.nome)}</h4><div class="ruolo">${esc(c.handle || 'handle da definire')}</div></div></div>
        <p>${esc(c.nicchia)}</p>
        ${c.note ? `<p style="color:var(--mute);font-size:12px">${esc(c.note)}</p>` : ''}
        <div class="piede"><span class="chip ${c.stato === 'attivo' ? 'ok' : 'mute'}"><i></i>${c.stato === 'attivo' ? 'Attivo' : 'In pausa'}</span>${c.monetizzato ? '<span class="chip">Monetizzato</span>' : ''}<span class="chip mute">${c.voice_id ? 'Voce impostata' : 'Voce da scegliere'}</span>
          <button class="btn sm ghost" data-c="${c.id}" style="margin-left:auto">Modifica</button></div>
      </div>`).join('')}</div>`;
  $('#nuovoC').onclick = () => schedaCanale();
  $$('[data-c]').forEach((b) => (b.onclick = () => schedaCanale(S.canali.find((c) => c.id === b.dataset.c))));
}

function schedaCanale(c = null) {
  modale(`
    <h2 class="serif">${c ? 'Modifica ' + esc(c.nome) : 'Nuovo canale'}</h2>
    <div class="riga"><div><label>Nome</label><input id="n" value="${esc(c?.nome || '')}"></div><div><label>Handle</label><input id="h" value="${esc(c?.handle || '')}" placeholder="@nome"></div></div>
    <label>Nicchia</label><textarea id="ni" style="min-height:70px">${esc(c?.nicchia || '')}</textarea>
    <div class="riga"><div><label>Stato</label><select id="st"><option value="attivo" ${c?.stato === 'attivo' ? 'selected' : ''}>Attivo</option><option value="in_pausa" ${c?.stato !== 'attivo' ? 'selected' : ''}>In pausa</option></select></div>
      <div><label>Monetizzato</label><select id="mo"><option value="si" ${c?.monetizzato ? 'selected' : ''}>Sì</option><option value="no" ${!c?.monetizzato ? 'selected' : ''}>No</option></select></div></div>
    <div class="riga"><div><label>Voice ID ElevenLabs</label><input id="vo" value="${esc(c?.voice_id || '')}"></div><div><label>Colore</label><input id="co" type="color" value="${esc(c?.colore || '#d4a24c')}" style="height:42px;padding:4px"></div></div>
    <label>Regole di stile del canale (una per riga)</label><textarea id="ma">${esc((c?.manuale || []).join('\n'))}</textarea>
    <label>Note</label><textarea id="no" style="min-height:60px">${esc(c?.note || '')}</textarea>
    <div class="azioni"><button class="btn" data-chiudi>Annulla</button><button class="btn oro" id="ok">Salva</button></div>`,
  (m, chiudi) => ($('#ok', m).onclick = async () => {
    const dati = { nome: $('#n', m).value.trim(), handle: $('#h', m).value.trim() || null, nicchia: $('#ni', m).value.trim(), stato: $('#st', m).value, monetizzato: $('#mo', m).value === 'si', voice_id: $('#vo', m).value.trim() || null, colore: $('#co', m).value, manuale: $('#ma', m).value.split('\n').map((x) => x.trim()).filter(Boolean), note: $('#no', m).value.trim() || null };
    if (!dati.nome || !dati.nicchia) return toast('Servono nome e nicchia');
    const { error } = c ? await sb.from('fv_canali').update(dati).eq('id', c.id) : await sb.from('fv_canali').insert({ ...dati, ordine: S.canali.length + 1 });
    if (error) return toast('Errore: ' + error.message);
    chiudi(); await caricaTutto(); paginaCanali(); toast('Canale salvato');
  }));
}

const PAGINE = { oggi: paginaOggi, ufficio: paginaUfficio, produzioni: paginaProduzioni, archivio: paginaArchivio, idee: paginaIdee, agenti: paginaAgenti, canali: paginaCanali, impostazioni: paginaImpostazioni };
avvio();
