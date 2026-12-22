// FB.VID — agenti di produzione: Voce → Archivista → Montatore.
// Gira su GitHub Actions. Prende la prima produzione in fase "voce" e la porta fino a "approvazione_finale",
// aggiornando in tempo reale fv_agente_lavoro e fv_registro (la Sala di controllo li mostra dal vivo).
//
// Segreti richiesti (GitHub → Settings → Secrets): SUPABASE_SERVICE_KEY, ELEVENLABS_API_KEY, PIXABAY_API_KEY.
// Variabili fornite da GitHub: GITHUB_REPOSITORY, GH_TOKEN (per le release con i video finali).

import { createClient } from '@supabase/supabase-js';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition, openBrowser } from '@remotion/renderer';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, statSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chiedi, estraiJSON, MODELLI, costoStimato, limite, controllaBudget } from './claude.mjs';
import { agenteRicercatore, agenteSceneggiatore, agenteRegista, agenteScout, agenteProgetto } from './scrittura.mjs';
import webpush from 'web-push';

const QUI = path.dirname(fileURLToPath(import.meta.url));
const MOTORE = path.resolve(QUI, '..');
const PUB = path.join(MOTORE, 'public');
const OUT = path.join(MOTORE, 'out');
const UA = 'FB.VID/1.0 (https://github.com/Digi-Menu-app/FB.VID)';

const need = (k) => { const v = process.env[k]; if (!v) throw new Error(`Manca il segreto ${k}`); return v; };
const sb = createClient(process.env.SUPABASE_URL || 'https://pwtevmagvvasteqtdpce.supabase.co', need('SUPABASE_SERVICE_KEY'), { auth: { persistSession: false } });

// ---------- strumenti comuni ----------
let VID = null, CANALE = null;
const log = async (agente, messaggio, livello = 'info') => {
  console.log(`[${agente}] ${messaggio}`);
  await sb.from('fv_registro').insert({ video_id: VID, agente, livello, messaggio });
};
const agente = async (codice, campi) => {
  const { error } = await sb.from('fv_agente_lavoro').update(campi).eq('video_id', VID).eq('agente', codice);
  if (error) console.error('aggiornamento agente', codice, error.message);
};
const inizia = (c) => agente(c, { stato: 'al_lavoro', progresso: 0, iniziato_il: new Date().toISOString(), errore: null });
const finisci = (c, output) => agente(c, { stato: 'fatto', progresso: 100, finito_il: new Date().toISOString(), ...(output ? { output } : {}) });
const fase = (f, extra = {}) => sb.from('fv_video').update({ fase: f, ...extra }).eq('id', VID);
const carica = async (percorso, file, tipo) => {
  const { error } = await sb.storage.from('anteprime').upload(`${VID}/${percorso}`, readFileSync(file), { contentType: tipo, upsert: true });
  if (error) throw new Error('upload anteprima: ' + error.message);
  return `sb://anteprime/${VID}/${percorso}`;
};
const ffmpeg = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' });
const durataAudio = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());
const minuti = (s) => `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`;

// ---------- AGENTE VOCE: ElevenLabs con il tempo di ogni parola ----------
async function agenteVoce(v, scene) {
  await inizia('voce');
  const { data: imp } = await sb.from('fv_impostazioni').select('valore').eq('chiave', 'voce').single();
  const voiceId = CANALE?.voice_id || imp?.valore?.voice_id;
  if (!voiceId) throw new Error('Manca il Voice ID nelle impostazioni');
  mkdirSync(path.join(PUB, 'voce'), { recursive: true });
  const conVoce = scene.filter((s) => s.voce?.trim());
  await log('voce', `Registro ${conVoce.length} parti di narrazione`);
  const trascrizione = [];
  let fatto = 0, totale = 0, riusate = 0, nuove = 0;
  const KEY = need('ELEVENLABS_API_KEY');
  const storico = await storicoElevenLabs(KEY, voiceId);
  let restanti = Infinity;
  try {
    const r = await fetch('https://api.elevenlabs.io/v1/user/subscription', { headers: { 'xi-api-key': KEY } });
    if (r.ok) { const j = await r.json(); restanti = (j.character_limit ?? Infinity) - (j.character_count ?? 0); }
  } catch { /* se non risponde si prova comunque */ }
  for (const [i, s] of scene.entries()) {
    if (!s.voce?.trim()) continue;
    const nome = `voce/s${String(i + 1).padStart(2, '0')}.mp3`;
    const file = path.join(PUB, nome);
    const chiave = createHash('sha1').update(voiceId + '|' + s.voce.trim()).digest('hex').slice(0, 20);
    let parole = null;
    // 1) memoria di FB.VID: stessa frase, stessa voce → si riusa senza spendere
    const mem = await sb.storage.from('anteprime').download(`voce-cache/${chiave}.json`);
    if (!mem.error) {
      const aud = await sb.storage.from('anteprime').download(`voce-cache/${chiave}.mp3`);
      if (!aud.error) { writeFileSync(file, Buffer.from(await aud.data.arrayBuffer())); parole = JSON.parse(await mem.data.text()); riusate++; }
    }
    // 2) cronologia di ElevenLabs: frase già registrata in passato → si scarica gratis
    if (!parole && storico.has(s.voce.trim())) {
      const r = await fetch(`https://api.elevenlabs.io/v1/history/${storico.get(s.voce.trim())}/audio`, { headers: { 'xi-api-key': KEY } });
      if (r.ok) { writeFileSync(file, Buffer.from(await r.arrayBuffer())); parole = paroleStimate(s.voce, durataAudio(file)); riusate++; }
    }
    // 3) registrazione nuova (solo se bastano i crediti: meglio fermarsi che rompersi a metà)
    if (!parole && s.voce.length > restanti) {
      const e = new Error(`Crediti ElevenLabs finiti: ne restano ${Math.max(0, restanti)} caratteri, ne servono altri. Le parti già registrate sono salvate: quando ricarichi i crediti premi "Riprendi" e si continua da qui senza spendere di nuovo.`);
      e.crediti = true; throw e;
    }
    if (!parole) {
      restanti -= s.voce.length;
      const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_128`, {
        method: 'POST',
        headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: s.voce, model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true } }),
      });
      if (!r.ok) throw new Error(`ElevenLabs ${r.status}: ${(await r.text()).slice(0, 200)}`);
      const j = await r.json();
      writeFileSync(file, Buffer.from(j.audio_base64, 'base64'));
      // parole con il loro istante di inizio (per i sottotitoli parola per parola)
      const al = j.alignment || j.normalized_alignment;
      parole = []; let w = '', t0 = null;
      al.characters.forEach((ch, k) => {
        if (/\s/.test(ch)) { if (w) parole.push({ w, t: +t0.toFixed(3) }); w = ''; t0 = null; }
        else { if (t0 === null) t0 = al.character_start_times_seconds[k]; w += ch; }
      });
      if (w) parole.push({ w, t: +t0.toFixed(3) });
      nuove++;
    }
    // salva in memoria per le prossime rimonte
    await sb.storage.from('anteprime').upload(`voce-cache/${chiave}.mp3`, readFileSync(file), { contentType: 'audio/mpeg', upsert: true });
    await sb.storage.from('anteprime').upload(`voce-cache/${chiave}.json`, JSON.stringify(parole), { contentType: 'application/json', upsert: true });
    const dur = durataAudio(file);
    totale += dur;
    s.audio = nome;
    s.durataAudio = +dur.toFixed(2);
    s.parole = parole;
    s.durata = Math.max(s.durata || 0, +(dur + 0.8).toFixed(2)); // respiro dopo la frase (copre anche la dissolvenza)
    trascrizione.push(s.voce);
    fatto++;
    await agente('voce', { progresso: Math.round((fatto / conVoce.length) * 100), output: { tipo: 'audio', voce: 'Narratore', capitolo: `Parte ${fatto} di ${conVoce.length}`, trascrizione: trascrizione.slice(-4), live: true } });
    if (fatto === 1 || fatto % 5 === 0) await log('voce', `Parte ${fatto} di ${conVoce.length} registrata`);
  }
  // anteprima: le prime parti unite in un file breve
  const prime = scene.filter((s) => s.audio).slice(0, 4).map((s) => path.join(PUB, s.audio));
  const lista = path.join(OUT, 'lista.txt'); mkdirSync(OUT, { recursive: true });
  writeFileSync(lista, prime.map((f) => `file '${f}'`).join('\n'));
  const anteprima = path.join(OUT, 'voce-anteprima.mp3');
  ffmpeg('-f', 'concat', '-safe', '0', '-i', lista, '-c', 'copy', anteprima);
  const url = await carica('voce/anteprima.mp3', anteprima, 'audio/mpeg');
  await finisci('voce', { tipo: 'audio', url, voce: 'Narratore', durata: minuti(totale), trascrizione: scene.filter((s) => s.voce).map((s) => s.voce) });
  await log('voce', `Voce pronta: ${minuti(totale)} (${riusate} parti riusate senza costi, ${nuove} registrate ora)`, 'ok');
}

// frasi già registrate su ElevenLabs con questa voce (testo → id)
async function storicoElevenLabs(key, voiceId) {
  const m = new Map();
  try {
    let dopo = null;
    for (let p = 0; p < 10; p++) {
      const u = new URL('https://api.elevenlabs.io/v1/history');
      u.searchParams.set('page_size', '1000'); u.searchParams.set('voice_id', voiceId);
      if (dopo) u.searchParams.set('start_after_history_item_id', dopo);
      const r = await fetch(u, { headers: { 'xi-api-key': key } });
      if (!r.ok) break;
      const j = await r.json();
      for (const x of j.history || []) if (x.text && !m.has(x.text.trim())) m.set(x.text.trim(), x.history_item_id);
      if (!j.has_more) break;
      dopo = j.last_history_item_id;
    }
  } catch { /* senza cronologia si registra normalmente */ }
  return m;
}

// tempi delle parole stimati sulla durata (per audio ripresi dalla cronologia, frasi brevi)
function paroleStimate(testo, dur) {
  const ws = testo.trim().split(/\s+/), pesi = ws.map((w) => w.length + 2), tot = pesi.reduce((a, b) => a + b, 0);
  const parlato = Math.max(0.3, dur - 0.35);
  let t = 0.12;
  return ws.map((w, k) => { const o = { w, t: +t.toFixed(3) }; t += (pesi[k] / tot) * parlato; return o; });
}

// ---------- AGENTE ARCHIVISTA 2.0: ritratti veri da Wikidata, candidati da Wikimedia Commons e Pixabay ----------
const diagnosi = [];
const apiCommons = (par) => { const u = new URL('https://commons.wikimedia.org/w/api.php'); Object.entries({ format: 'json', formatversion: '2', ...par }).forEach(([k, v]) => u.searchParams.set(k, v)); return fetch(u, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA, Accept: 'application/json' } }); };
const pulisci = (x) => String(x?.value || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

async function infoCommons(titoli) {
  if (!titoli.length) return [];
  const r = await apiCommons({ action: 'query', titles: titoli.join('|'), prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '2000' });
  if (!r.ok) return [];
  const pagine = (await r.json()).query?.pages || [];
  return titoli.map((t) => pagine.find((p) => p.title === t)).filter((p) => p?.imageinfo?.[0]).map((p) => {
    const ii = p.imageinfo[0], m = ii.extmetadata || {};
    return { url: ii.thumburl || ii.url, w: ii.width, h: ii.height, titolo: p.title.replace(/^File:/, ''), descrizione: pulisci(m.ImageDescription).slice(0, 200), fonte: 'Wikimedia Commons', autore: pulisci(m.Artist).slice(0, 80), licenza: pulisci(m.LicenseShortName), pagina: ii.descriptionurl };
  }).filter((c) => c.w >= 700 && /\.(jpe?g|png|webp|tiff?)$/i.test(c.titolo));
}

async function cercaCommons(q, quanti = 4) {
  let j;
  for (let t = 0; t < 4; t++) {
    const r = await apiCommons({ action: 'query', list: 'search', srsearch: q, srnamespace: '6', srlimit: '10' });
    if (!r.ok) { diagnosi.push(`Wikimedia ${r.status} per “${q}”`); return []; }
    j = await r.json();
    if (!/too-busy/.test(j.error?.code || '')) break;
    await new Promise((ok) => setTimeout(ok, 2500 * (t + 1)));
  }
  const titoli = (j.query?.search || []).map((x) => x.title).filter((t) => /\.(jpe?g|png|webp|tiff?)$/i.test(t));
  return (await infoCommons(titoli)).slice(0, quanti);
}

// Ritratto ufficiale di una persona: Wikidata (proprietà P18 = immagine) → file su Commons
const cacheRitratti = new Map();
async function ritrattoWikidata(nome) {
  if (cacheRitratti.has(nome)) return cacheRitratti.get(nome);
  const wd = (par) => { const u = new URL('https://www.wikidata.org/w/api.php'); Object.entries({ format: 'json', ...par }).forEach(([k, v]) => u.searchParams.set(k, v)); return fetch(u, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA } }).then((r) => (r.ok ? r.json() : {})); };
  let ris = [];
  try {
    const s = await wd({ action: 'wbsearchentities', search: nome, language: 'it', uselang: 'it', type: 'item', limit: '4' });
    for (const e of s.search || []) {
      if (/(azienda|company|famiglia|family|film|album|nave)/i.test(e.description || '')) continue;
      const c = await wd({ action: 'wbgetclaims', entity: e.id, property: 'P18' });
      const files = (c.claims?.P18 || []).map((x) => 'File:' + x.mainsnak?.datavalue?.value).filter(Boolean);
      if (files.length) { ris = (await infoCommons(files)).map((x) => ({ ...x, ritratto: true, descrizione: `Ritratto ufficiale (Wikidata ${e.id}): ${e.label} — ${e.description || ''}` })); break; }
    }
  } catch (e) { diagnosi.push(`Wikidata: errore per ${nome}`); }
  if (!ris.length) diagnosi.push(`Wikidata: nessun ritratto per ${nome}`);
  cacheRitratti.set(nome, ris);
  return ris;
}

// Pixabay: massimo ~100 richieste al minuto → coda con una richiesta ogni 0,7 s e un nuovo tentativo se rifiuta
let codaPixabay = Promise.resolve();
const pixabay = (u) => {
  const turno = codaPixabay.then(() => new Promise((r) => setTimeout(r, 700)));
  codaPixabay = turno;
  return turno.then(async () => {
    let r = await fetch(u);
    if (r.status === 429) { await new Promise((x) => setTimeout(x, 30000)); r = await fetch(u); }
    return r;
  });
};

async function cercaPixabay(q, quanti = 3) {
  const u = new URL('https://pixabay.com/api/');
  Object.entries({ key: need('PIXABAY_API_KEY'), q: q.slice(0, 99), image_type: 'photo', per_page: '6', safesearch: 'true' }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await pixabay(u);
  if (!r.ok) return [];
  return ((await r.json()).hits || []).slice(0, quanti).map((h) => ({ url: h.largeImageURL, w: h.imageWidth, h: h.imageHeight, titolo: h.tags, descrizione: `Pixabay, tag: ${h.tags}`, fonte: 'Pixabay', autore: h.user, licenza: 'Pixabay Content License', pagina: h.pageURL }));
}

// Openverse: milioni di foto libere (Flickr, musei, archivi) con licenza che permette uso commerciale e modifica
let openverseFermo = false;
async function cercaOpenverse(q, quanti = 3) {
  if (openverseFermo) return [];
  try {
    const u = new URL('https://api.openverse.org/v1/images/');
    Object.entries({ q: q.slice(0, 120), license_type: 'commercial,modification', page_size: '8', mature: 'false' }).forEach(([k, v]) => u.searchParams.set(k, v));
    const r = await fetch(u, { headers: { 'User-Agent': UA } });
    if (r.status === 429) { openverseFermo = true; diagnosi.push('Openverse: limite giornaliero raggiunto'); return []; }
    if (!r.ok) return [];
    return ((await r.json()).results || []).filter((x) => x.url && (x.width || 1200) >= 900).slice(0, quanti).map((x) => ({
      url: x.url, w: x.width, h: x.height, titolo: x.title || '', descrizione: `Openverse (${x.source || x.provider}): ${x.title || ''}`,
      fonte: `Openverse · ${x.source || x.provider}`, autore: x.creator, licenza: `${(x.license || '').toUpperCase()} ${x.license_version || ''}`.trim(), pagina: x.foreign_landing_url,
    }));
  } catch { return []; }
}

async function cercaPixabayVideo(q, quanti = 2) {
  const u = new URL('https://pixabay.com/api/videos/');
  Object.entries({ key: need('PIXABAY_API_KEY'), q: q.slice(0, 99), per_page: '6', safesearch: 'true' }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await pixabay(u);
  if (!r.ok) return [];
  return ((await r.json()).hits || []).filter((h) => h.duration >= 6).slice(0, quanti).map((h) => {
    const f = h.videos?.large?.url && h.videos.large.width >= 1920 ? h.videos.large : h.videos?.medium;
    return f?.url && { url: f.thumbnail || h.videos?.medium?.thumbnail, videoUrl: f.url, durataVideo: h.duration, w: f.width, h: f.height, titolo: h.tags, descrizione: `FILMATO Pixabay (${h.duration} s), tag: ${h.tags}`, fonte: 'Pixabay video', autore: h.user, licenza: 'Pixabay Content License', pagina: h.pageURL };
  }).filter((x) => x && x.url);
}

const conLimite = async (lista, n, fn) => { const q = [...lista.entries()]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) { const [i, x] = q.shift(); await fn(x, i); } })); };

async function evocazioni(v, foto) {
  const mappa = new Map();
  for (let k = 0; k < foto.length; k += 60) {
    const blocco = foto.slice(k, k + 60);
    try {
      const testo = await chiedi({ model: MODELLI.lavora, max_tokens: 12000, content: `Documentario su “${v.titolo}”. Per ogni scena scrivi 2 ricerche IN INGLESE per trovare su archivi stock (Pixabay) un FILMATO o una FOTO di atmosfera che illustri in modo coerente ciò che dice il narratore, anche se non mostra la persona vera. Esempio: «Pietro sperimenta nuove ricette» → "chocolatier hands mixing chocolate", "vintage pastry kitchen". Pensa all'epoca (anni '40 = vintage, bianco e nero, artigianale) e al senso della frase. Niente nomi propri di persone. 2-4 parole per ricerca.
${blocco.map(([s, i]) => `${i}: «${(s.voce || '').slice(0, 200)}» (soggetto: ${s.soggetto || s.cerca?.[0] || ''})${s.nota ? ` — indicazione di Sule: ${s.nota}` : ''}`).join('\n')}
Rispondi SOLO con \`\`\`json {"scena": ["query 1", "query 2"], ...} usando il numero di scena come chiave.` });
      const j = estraiJSON(testo);
      for (const [n, q] of Object.entries(j || {})) if (Array.isArray(q)) mappa.set(+n, q.filter((x) => typeof x === 'string').slice(0, 2));
    } catch (e) { diagnosi.push('Evocazioni: ' + String(e.message).slice(0, 60)); }
  }
  return mappa;
}

async function agenteArchivista(v, scene) {
  await inizia('archivista');
  const foto = scene.map((s, i) => [s, i]).filter(([s]) => s.tipo === 'foto' && !s.src);
  const evoca = await evocazioni(v, foto);
  await log('archivista', `Ricerche di atmosfera pronte per ${evoca.size} scene (filmati e foto coerenti con il racconto)`);
  mkdirSync(path.join(OUT, 'cand'), { recursive: true });
  await log('archivista', `Cerco candidati per ${foto.length} scene: ritratti ufficiali, archivi e foto`);
  const galleria = []; let fatte = 0;
  await conLimite(foto, 3, async ([s, i]) => {
    const cerca = Array.isArray(s.cerca) ? s.cerca : [s.cerca, ...(s.alternative || [])].filter(Boolean);
    let cand = [];
    if (s.persona) cand.push(...(await ritrattoWikidata(s.persona)));
    for (const q of cerca.slice(0, 3)) { cand.push(...(await cercaCommons(q, 3))); if (cand.length >= 8) break; }
    for (const q of cerca.slice(0, 2)) cand.push(...(await cercaOpenverse(q, 3)));
    for (const q of cerca.slice(0, 2)) cand.push(...(await cercaPixabay(q, 2)));
    if (!s.persona) for (const q of cerca.slice(0, 1)) cand.push(...(await cercaPixabayVideo(q, 2)));
    // atmosfera: filmati e foto che illustrano la frase (es. mani che lavorano il cioccolato)
    for (const q of evoca.get(i) || []) {
      cand.push(...(await cercaPixabayVideo(q, 2)).map((c) => ({ ...c, illustrativa: true })));
      cand.push(...(await cercaPixabay(q, 1)).map((c) => ({ ...c, illustrativa: true })));
    }
    const visti = new Set(); cand = cand.filter((c) => !visti.has(c.url) && visti.add(c.url)).slice(0, 12);
    s._cand = [];
    for (const [k, c] of cand.entries()) {
      try {
        const r = await fetch(c.url, { headers: { 'User-Agent': UA } });
        if (!r.ok) continue;
        const grezzo = path.join(OUT, 'cand', `s${i}_${k}.raw`), mini = path.join(OUT, 'cand', `s${i}_${k}.jpg`);
        writeFileSync(grezzo, Buffer.from(await r.arrayBuffer()));
        ffmpeg('-i', grezzo, '-vf', 'scale=512:512:force_original_aspect_ratio=decrease', '-q:v', '5', mini);
        if (!existsSync(mini) || statSync(mini).size < 1500) continue; // miniatura rotta: si salta
        s._cand.push({ ...c, grezzo, mini });
      } catch { /* candidato illeggibile: si salta */ }
    }
    fatte++;
    if (s._cand[0] && galleria.length < 30) galleria.push({ url: await carica(`candidati/s${String(i + 1).padStart(3, '0')}.jpg`, s._cand[0].mini, 'image/jpeg'), fonte: `Scena ${i + 1} · ${s._cand.length} candidati` });
    await agente('archivista', { progresso: Math.round((fatte / foto.length) * 100), output: { tipo: 'immagini', totale: foto.length, immagini: galleria, live: true } });
    if (fatte % 10 === 0) await log('archivista', `${fatte} scene su ${foto.length}: candidati raccolti`);
  });
  const tot = foto.reduce((a, [s]) => a + (s._cand?.length || 0), 0);
  if (diagnosi.length) await log('archivista', 'Note: ' + [...new Set(diagnosi)].slice(0, 8).join(' · '), 'avviso');
  await finisci('archivista', { tipo: 'immagini', totale: foto.length, immagini: galleria });
  await log('archivista', `${tot} immagini candidate per ${foto.length} scene, passo al Photo Editor`, 'ok');
}

// ogni grafica ha dietro la foto più vicina del racconto (sfocata): tutto resta nello stesso mondo visivo
function sfondiContesto(scene) {
  scene.forEach((s, i) => {
    if (s.tipo === 'foto') { delete s.sfondo; return; }
    for (let d = 1; d < scene.length; d++) {
      const x = [scene[i - d], scene[i + d]].find((y) => y && y.tipo === 'foto' && y.src);
      if (x) { s.sfondo = x.piano || x.src; break; }
    }
  });
}

// ---------- MATERIALI: foto, filmati e voce scelti restano salvati (release GitHub), così si corregge un pezzo senza rifare tutto ----------
const TAG_MAT = () => `materiali-${VID.slice(0, 8)}`;
async function salvaMateriali(v, scene) {
  await sb.from('fv_video').update({ piano: scene }).eq('id', VID);
  if (!process.env.GH_TOKEN || !process.env.GITHUB_REPOSITORY) return;
  for (const d of ['img', 'voce']) mkdirSync(path.join(PUB, d), { recursive: true });
  const tar = path.join(OUT, 'materiali.tar.gz');
  mkdirSync(OUT, { recursive: true });
  execFileSync('tar', ['-czf', tar, '-C', PUB, 'img', 'voce']);
  let esiste = true;
  try { execFileSync('gh', ['release', 'view', TAG_MAT()], { stdio: 'ignore' }); } catch { esiste = false; }
  if (esiste) execFileSync('gh', ['release', 'upload', TAG_MAT(), tar, '--clobber'], { stdio: 'inherit' });
  else execFileSync('gh', ['release', 'create', TAG_MAT(), tar, '--title', `Materiali · ${v.titolo}`, '--notes', 'Foto, filmati e voce scelti dagli agenti: servono per correggere singole scene senza rifare tutto.', '--prerelease'], { stdio: 'inherit' });
}
async function caricaMateriali() {
  for (const d of ['voce', 'img']) if (existsSync(path.join(PUB, d))) rmSync(path.join(PUB, d), { recursive: true });
  mkdirSync(OUT, { recursive: true });
  execFileSync('gh', ['release', 'download', TAG_MAT(), '-p', 'materiali.tar.gz', '-D', OUT, '--clobber'], { stdio: 'inherit' });
  execFileSync('tar', ['-xzf', path.join(OUT, 'materiali.tar.gz'), '-C', PUB]);
}

// ---------- STORYBOARD: un fotogramma per scena prima del montaggio lungo (costa pochi secondi, evita rimonte inutili) ----------
async function agenteStoryboard(v, scene, soloIndici = null) {
  await inizia('controllo');
  sfondiContesto(scene);
  const video = { titolo: v.titolo, scene, musiche: [] };
  const serveUrl = await bundle({ entryPoint: path.join(MOTORE, 'src/index.ts') });
  const comp = await selectComposition({ serveUrl, id: 'Documentario', inputProps: { video } });
  const browser = await openBrowser('chrome');
  const fps = comp.fps;
  let t = 0;
  const inizi = scene.map((s) => { const a = t; t += Math.round(s.durata * fps) - 12; return a; });
  const da = (soloIndici ? [...soloIndici] : scene.map((_, i) => i)).sort((a, b) => a - b);
  await log('controllo', `Storyboard: preparo ${da.length} fotogrammi`);
  mkdirSync(path.join(OUT, 'sb'), { recursive: true });
  const lista = [];
  for (const [k, i] of da.entries()) {
    const s = scene[i];
    const frame = Math.min(comp.durationInFrames - 1, inizi[i] + Math.round(Math.round(s.durata * fps) * 0.62));
    const file = path.join(OUT, 'sb', `s${i}.jpg`);
    await renderStill({ composition: comp, serveUrl, inputProps: { video }, frame, output: file, imageFormat: 'jpeg', jpegQuality: 72, scale: 0.25, puppeteerInstance: browser });
    s.anteprima = await carica(`storyboard/s${String(i + 1).padStart(3, '0')}-${Date.now().toString(36)}.jpg`, file, 'image/jpeg');
    if (lista.length < 40) lista.push({ n: i + 1, tipo: s.tipo, descrizione: (s.voce || '').slice(0, 80), anteprima: s.anteprima });
    if (k % 10 === 9 || k === da.length - 1) await agente('controllo', { progresso: Math.round(((k + 1) / da.length) * 100), output: { tipo: 'scene', totale: scene.length, scene: lista, live: true } });
  }
  await browser.close({ silent: true });
  scene.forEach((s) => delete s.sfondo);
  await finisci('controllo', { tipo: 'scene', totale: scene.length, scene: lista });
}

// ---------- PROFONDITÀ 2.5D: il soggetto si stacca dallo sfondo (scontorno + sfondo ricostruito) ----------
async function profondita(scene) {
  const lista = [];
  const viste = new Map();
  scene.forEach((s) => {
    if (s.tipo !== 'foto' || !s.src || s.video || s.dettaglio || s.layout === 'ritratto' || s.primoPiano || s._fissa) return;
    if (!viste.has(s.src)) { const base = path.join(PUB, s.src.replace(/\.jpg$/, '')); viste.set(s.src, base); lista.push([path.join(PUB, s.src), base]); }
  });
  if (!lista.length) return;
  try {
    const file = path.join(OUT, 'scontorni.json');
    writeFileSync(file, JSON.stringify(lista));
    const ris = JSON.parse(execFileSync(process.env.PYTHON_FB || path.join(process.env.HOME || '', 'venv-fb/bin/python'), [path.join(QUI, 'scontorna.py'), '--lotto', file], { maxBuffer: 1 << 24 }).toString().trim().split('\n').pop());
    let n = 0;
    scene.forEach((s) => {
      const base = viste.get(s.src);
      if (!base || !(ris[base] > 0) || s.tipo !== 'foto' || s.video || s.dettaglio || s.layout === 'ritratto') return;
      s.primoPiano = path.relative(PUB, base + '_fg.png');
      s.piano = path.relative(PUB, base + '_bg.jpg');
      n++;
    });
    await log('photo_editor', `Profondità 2.5D: soggetto staccato dallo sfondo in ${n} scene`, 'ok');
  } catch (e) { await log('photo_editor', `Profondità non disponibile (${String(e.message).slice(0, 80)}): foto normali`, 'avviso'); }
}

// ---------- REGIA VISIVA: per le scene senza foto sceglie grafica o dettaglio, mai la stessa foto di fila ----------
// testo a schermo: niente fonti tra parentesi, niente istruzioni interne, niente nomi da soli ("Enzo Ferrari nel 1963")
const testoSchermo = (t) => String(t || '').replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
const sensato = (t) => {
  const x = testoSchermo(t);
  if (x.split(' ').length < 3) return false;
  if (/\b(foto|fotografia|immagine|ritratto|inquadratura|scena|diversa dalla|repertorio)\b/i.test(x)) return false;
  // descrizioni di un'immagine che non c'è ("Veduta aerea dello stabilimento...", "X a Monza negli anni Settanta"): non dicono niente
  if (/^(veduta|vista|panoramica|panorama|esterno|esterni|interno|interni|facciata|ingresso|dettaglio|primo piano|particolare|logo|insegna|scorcio)\b/i.test(x)) return false;
  if (/\b(in posa|sullo sfondo|in primo piano|vista dall'alto|ripres[oa])\b/i.test(x)) return false;
  if (/\b(negli|nei primi|alla fine degli) anni\s+[\w'’]+$/i.test(x)) return false; // "X a Monza negli anni Settanta": didascalia, non notizia
  if (/^[A-ZÀ-Ý][\p{L}.'’-]*(\s+[A-ZÀ-Ý][\p{L}.'’-]*){0,3}\s+(nel|negli|nei|anni)\b[\s\d'’]*$/u.test(x)) return false;
  return true;
};

async function regiaVisiva(v, scene) {
  const orfane = scene.map((s, i) => [s, i]).filter(([s]) => s.tipo === 'foto' && !s.src);
  if (!orfane.length) return;
  const proprie = scene.map((s, i) => [s, i]).filter(([s]) => s.tipo === 'foto' && s.src).map(([s, i]) => ({ scena: i, mostra: s.soggetto || s.didascalia || s.cerca?.[0] || '', persona: s.persona || undefined }));
  await log('photo_editor', `Regia visiva: ${orfane.length} scene senza foto propria, scelgo grafiche e dettagli`);
  // a gruppi di 20 scene: una risposta mancata (o rifiutata) tocca solo il suo gruppo, e si riprova una volta
  let piano = [];
  const gruppi = []; for (let k = 0; k < orfane.length; k += 20) gruppi.push(orfane.slice(k, k + 20));
  for (const gruppo of gruppi) for (let tent = 1; tent <= 2; tent++) {
  try {
    // secondo tentativo con l'altro modello: un rifiuto per errore di un modello non blocca il gruppo
    const testo = await chiedi({ model: tent === 1 ? MODELLI.lavora : MODELLI.ragiona, max_tokens: 8000, content: `Sei il regista visivo di un documentario professionale su “${v.titolo}”. Alcune scene non hanno una foto propria. Per ognuna scegli la soluzione visiva migliore, varia e coerente con ciò che dice il narratore. Le foto già usate NON si ripetono: per queste scene si usano grafiche create da noi, eleganti e piene di contenuto (numeri, dati, date, luoghi, frasi chiave), come in un documentario d'autore.

Foto disponibili (scena → cosa mostra):
${proprie.map((p) => `${p.scena}: ${p.mostra}${p.persona ? ' [' + p.persona + ']' : ''}`).join('\n')}

Scene da risolvere:
${gruppo.map(([s, i]) => `${i}: narratore «${(s.voce || '').slice(0, 220)}» — doveva mostrare: ${s.soggetto || s.cerca?.[0] || ''}${s.persona ? ' — persona: ' + s.persona : ''}`).join('\n')}

Per ogni scena una sola di queste soluzioni:
- {"scena": n, "tipo": "numero", "valore": numero, "prefisso": "", "suffisso": "", "etichetta": "cosa misura, con contesto (es. giorni di trattativa tra Ford e Ferrari)"} → se la frase contiene una cifra importante; il numero compare quando il narratore lo pronuncia, prima si legge l'etichetta
- {"scena": n, "tipo": "timeline", "titolo": "", "eventi": [{"anno": "1946", "testo": "breve"}]} → per date in sequenza (2-4 eventi)
- {"scena": n, "tipo": "mappa", "zona": "italia|europa|mondo", "punti": [{"nome": "", "lat": 0, "lon": 0, "anno": ""}], "percorso": false} → per luoghi o espansione
- {"scena": n, "tipo": "giornale", "testata": "", "data": "", "titolo": "", "sottotitolo": "", "ricostruzione": true} → per un evento pubblico (è una ricostruzione grafica, non un vero articolo)
- {"scena": n, "tipo": "cartello", "testo": "4-9 parole", "autore": "nome della persona di cui si parla, se c'è"} → una frase chiave in tipografia
REGOLA D'ORO DEL TESTO A SCHERMO: chi guarda senza audio deve capire. Il cartello NON descrive l'immagine che manca (vietato: "Veduta aerea dello stabilimento Ferrari", "Enzo Ferrari a Monza negli anni Settanta"): scrive un FATTO che colpisce, come un titolo di giornale, con un verbo. Ogni cartello dice chi, cosa e quando (es. "Enzo Ferrari accetta di trattare con Ford, 1963"), mai un nome da solo o un'etichetta vuota ("Enzo Ferrari nel 1963"), mai descrizioni di immagini o istruzioni interne ("seconda foto", "ritratto diverso"), mai fonti tra parentesi.
Timeline: "anno" cortissimo ("1963" o "10 apr 1963", max 11 caratteri), "testo" di 3-6 parole, titolo che dice l'argomento (es. "La trattativa Ford-Ferrari").
Usa solo fatti presenti nella frase o certi. Alterna le soluzioni: non più di 2 scene di fila dello stesso tipo.
Rispondi SOLO con \`\`\`json [ ... ]` });
    let r = estraiJSON(testo);
    if (!Array.isArray(r)) r = r.scene || [];
    piano.push(...r); break;
  } catch (e) { if (tent === 2) await log('photo_editor', `Regia visiva: un gruppo di ${gruppo.length} scene non riuscito (${String(e.message).slice(0, 80)}): per quelle uso una frase del narratore`, 'avviso'); }
  }

  const usi = new Map();
  scene.forEach((s) => s.src && usi.set(s.src, (usi.get(s.src) || 0) + 1));
  const perScena = new Map(piano.filter((p) => Number.isInteger(p?.scena)).map((p) => [p.scena, p]));
  const conteggio = {};
  for (const [s, i] of orfane) {
    const p = perScena.get(i) || {};
    const prima = scene[i - 1], dopo = scene[i + 1];
    const testi = () => { delete s.didascalia; delete s.video; delete s.nome; delete s.ruolo; };
    let fatto = false;
    if (false) {
      const src = scene[p.foto].src;
      if (prima?.src !== src && dopo?.src !== src && (usi.get(src) || 0) < 3) {
        testi();
        Object.assign(s, { src, layout: 'pieno', dettaglio: true, fuoco: p.fuoco && typeof p.fuoco.x === 'number' ? p.fuoco : { x: 0.5, y: 0.45 }, movimento: scene[p.foto].movimento === 'zoom-in' ? 'pan-dx' : 'zoom-in' });
        usi.set(src, (usi.get(src) || 0) + 1); fatto = true;
      }
    } else if (p.tipo === 'numero' && Number.isFinite(+p.valore) && p.etichetta) {
      Object.assign(s, { tipo: 'numero', valore: +p.valore, prefisso: p.prefisso || '', suffisso: p.suffisso || '', etichetta: testoSchermo(p.etichetta).slice(0, 70) }); fatto = true;
    } else if (p.tipo === 'timeline' && Array.isArray(p.eventi) && p.eventi.length >= 2) {
      Object.assign(s, { tipo: 'timeline', titolo: testoSchermo(p.titolo), eventi: p.eventi.slice(0, 4).map((e) => ({ anno: String(e.anno), testo: testoSchermo(e.testo).slice(0, 60) })) }); fatto = true;
    } else if (p.tipo === 'mappa' && Array.isArray(p.punti) && p.punti.length && p.punti.every((x) => Number.isFinite(+x.lat) && Number.isFinite(+x.lon))) {
      Object.assign(s, { tipo: 'mappa', zona: ['italia', 'europa', 'mondo'].includes(p.zona) ? p.zona : 'europa', punti: p.punti.slice(0, 6).map((x) => ({ nome: x.nome, lat: +x.lat, lon: +x.lon, ...(x.anno ? { anno: String(x.anno) } : {}) })), percorso: !!p.percorso }); fatto = true;
    } else if (p.tipo === 'giornale' && p.titolo && p.testata) {
      Object.assign(s, { tipo: 'giornale', testata: p.testata, data: p.data || '', titolo: p.titolo, sottotitolo: p.sottotitolo || '', ricostruzione: true }); fatto = true;
    } else if (p.tipo === 'cartello' && sensato(p.testo)) {
      Object.assign(s, { tipo: 'citazione', testo: testoSchermo(p.testo), autore: p.autore || s.persona || '', virgolette: false, regia: true }); fatto = true;
    }
    if (!fatto) {
      // mai il "soggetto" (istruzione interna di ricerca) né un nome da solo: una frase che si capisce anche senza audio
      const narr = String(s.voce || '').split(/(?<=[.!?])\s+/)[0].split(/\s+/).slice(0, 9).join(' ').replace(/[,;:]$/, '');
      const frase = [s.titolo_schermo, narr].find(sensato) || s.persona || ' ';
      Object.assign(s, { tipo: 'citazione', testo: testoSchermo(frase), autore: frase === s.persona ? (s.ruolo || '') : (s.persona || ''), virgolette: false, riserva: true });
    }
    conteggio[s.tipo + (s.dettaglio ? '-dettaglio' : '')] = (conteggio[s.tipo + (s.dettaglio ? '-dettaglio' : '')] || 0) + 1;
  }
  await log('photo_editor', 'Regia visiva: ' + Object.entries(conteggio).map(([k, n]) => `${n} ${k}`).join(', '), 'ok');
}

// ---------- CONTROLLO QUALITÀ: le regole di Sule, scena per scena. Si rifà SOLO ciò che non le rispetta ----------
// 1) mai la stessa immagine due volte  2) quando manca la foto, una grafica nostra con numeri, date, luoghi, fatti
// 3) niente cartelli di ripiego, niente testi interni o descrizioni di immagini, niente virgolette finte
function difettiScene(scene) {
  const dif = [], usi = new Map();
  scene.forEach((s, i) => {
    if (s.tipo === 'foto' && (s.src || s.video)) {
      const u = s.fonteUrl || s.src || s.video;
      if (usi.has(u)) dif.push({ i, motivo: `stessa immagine della scena ${usi.get(u) + 1}` }); else usi.set(u, i);
    }
    if (s.tipo === 'citazione') {
      const vera = s.autore && s.virgolette !== false; // frase vera di una persona: si tiene
      if (s.riserva || (s.virgolette === false && !s.regia)) dif.push({ i, motivo: 'cartello di ripiego' });
      else if (!vera && !sensato(s.testo)) dif.push({ i, motivo: `testo che non si capisce: «${String(s.testo).slice(0, 50)}»` });
      else if (s.soggetto && testoSchermo(s.testo) === testoSchermo(s.soggetto)) dif.push({ i, motivo: 'testo interno di ricerca' });
    }
    for (const k of ['didascalia', 'etichetta']) if (s[k] && /\b(foto|immagine|ritratto|diversa dalla|repertorio)\b/i.test(s[k])) dif.push({ i, motivo: `${k} con testo interno` });
  });
  return [...new Map(dif.map((d) => [d.i, d])).values()];
}
// controllo visivo: il modello rapido guarda ogni foto scelta accanto alla frase del narratore e segnala solo gli errori evidenti
// (epoca sbagliata, soggetto diverso, marchio di un'altra azienda). Costo: pochi centesimi a video
async function controlloVisivo(v, scene) {
  const foto = scene.map((s, i) => [s, i]).filter(([s]) => s.tipo === 'foto' && s.src && existsSync(path.join(PUB, s.src)));
  if (!foto.length || !process.env.ANTHROPIC_API_KEY) return [];
  mkdirSync(path.join(OUT, 'qv'), { recursive: true });
  const gruppi = []; for (let k = 0; k < foto.length; k += 8) gruppi.push(foto.slice(k, k + 8));
  const fuori = [];
  await conLimite(gruppi, 2, async (g) => {
    const content = [{ type: 'text', text: `Sei il controllo qualità di un documentario su “${v.titolo}”. Per ogni immagine c'è la frase che il narratore dice mentre si vede. Segnala SOLO gli errori evidenti: epoca chiaramente sbagliata (es. auto moderna in una scena degli anni '60), soggetto diverso da quello di cui si parla (es. un fiume mentre si parla di un calciatore), marchio di un'altra azienda in primo piano, immagine vuota o rovinata. Un'immagine di atmosfera coerente va bene.` }];
    for (const [s, i] of g) {
      const mini = path.join(OUT, 'qv', `q${i}.jpg`);
      try { ffmpeg('-y', '-i', path.join(PUB, s.src), '-vf', 'scale=384:-2', '-q:v', '5', mini); } catch { continue; }
      content.push({ type: 'text', text: `Immagine ${i}: il narratore dice «${String(s.voce || '').slice(0, 200)}»${s.persona ? ` (persona: ${s.persona})` : ''}` });
      content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: readFileSync(mini).toString('base64') } });
    }
    content.push({ type: 'text', text: 'Rispondi SOLO con ```json [{"immagine": numero, "motivo": "breve"}] elencando solo le immagini sbagliate (lista vuota se vanno tutte bene).' });
    try {
      const r = estraiJSON(await chiedi({ model: MODELLI.rapido, max_tokens: 800, content }));
      (Array.isArray(r) ? r : []).forEach((x) => { const i = Number(x.immagine); if (g.some(([, k]) => k === i)) fuori.push({ i, motivo: `immagine fuori tema: ${String(x.motivo || '').slice(0, 60)}` }); });
    } catch (e) { console.log('Controllo visivo non riuscito per un gruppo:', e.message); }
  });
  // se segnala troppe foto (oltre un terzo) è più probabile che sbagli lui: in quel caso non si tocca niente
  if (fuori.length > foto.length / 3) { await log('controllo', `Controllo visivo: ${fuori.length} foto segnalate su ${foto.length}, troppe per fidarsi: le lascio`, 'avviso'); return []; }
  if (fuori.length) await log('controllo', `Controllo visivo: ${fuori.length} foto fuori tema su ${foto.length}`, 'avviso');
  return fuori;
}
async function controlloQualita(v, scene) {
  const visivi = await controlloVisivo(v, scene).catch(() => []);
  const dif = [...new Map([...difettiScene(scene), ...visivi].map((d) => [d.i, d])).values()];
  if (!dif.length) { await log('controllo', 'Controllo qualità: tutte le scene rispettano le regole', 'ok'); return []; }
  await log('controllo', `Controllo qualità: ${dif.length} scene da migliorare (${dif.slice(0, 4).map((d) => `scena ${d.i + 1}: ${d.motivo}`).join(' · ')}${dif.length > 4 ? ' …' : ''}). Il resto resta com'è`, 'avviso');
  const orig = v.scene?.scene || v.scene || [];
  for (const { i } of dif) {
    const s = scene[i], o = orig[i] || {};
    const tieni = { durata: s.durata, audio: s.audio, parole: s.parole, durataAudio: s.durataAudio, voce: s.voce, sfondo: s.sfondo };
    scene[i] = { ...o, ...tieni, tipo: 'foto' };
    for (const k of ['src', 'video', 'layout', 'fuoco', 'primoPiano', 'piano', 'testo', 'autore', 'virgolette', 'riserva', 'regia', 'didascalia', 'etichetta', 'fonteUrl']) delete scene[i][k];
  }
  await regiaVisiva(v, scene);
  const restano = difettiScene(scene).filter((d) => dif.some((x) => x.i === d.i));
  await log('controllo', `Controllo qualità: ${dif.length - restano.length} scene migliorate con grafiche nostre${restano.length ? `, ${restano.length} restano con una frase del narratore` : ''}`, 'ok');
  return dif.map((d) => d.i);
}

// ---------- AGENTE PHOTO EDITOR: Claude guarda i candidati e sceglie (o scarta tutto) ----------
async function agentePhotoEditor(v, scene) {
  await inizia('photo_editor');
  mkdirSync(path.join(PUB, 'img'), { recursive: true });
  const foto = scene.map((s, i) => [s, i]).filter(([s]) => s.tipo === 'foto' && !s.src);
  await log('photo_editor', `Valuto le immagini di ${foto.length} scene`);
  const scelte = [], crediti = [], scartate = []; let fatte = 0, rapide = 0, attente = 0;
  await conLimite(foto, 3, async ([s, i]) => {
    const cand = s._cand || [];
    let scelta = null;
    if (cand.length) {
      const content = [{ type: 'text', text: `Scena ${i + 1} di un documentario su “${v.titolo}”.
Il narratore dice: «${s.voce || ''}»
Cosa deve mostrare l'immagine: ${s.soggetto || s.cerca}${s.nota ? `\nINDICAZIONE DI SULE (priorità assoluta): ${s.nota}` : ''}${s.persona ? `\nPersona: ${s.persona} (deve essere proprio lei/lui)` : ''}${s.didascalia ? `\nDidascalia a schermo: ${s.didascalia}` : ''}
Ecco ${cand.length} candidati (alcuni sono FILMATI: vedi il fotogramma). Lavora come il photo editor di un documentario professionale:
1) Prima cerca un DOCUMENTO: un'immagine che mostra davvero il soggetto (persona, luogo, prodotto giusti). Una cosa simile ma diversa non è un documento (un vigneto NON è un noccioleto, una via qualsiasi NON è una persona).
2) Se non c'è, va bene un'immagine ILLUSTRATIVA: un filmato o una foto di atmosfera che rende in modo coerente il senso della frase (es. «Pietro sperimenta» → mani che lavorano il cioccolato in un laboratorio). Deve essere coerente con epoca e contesto: niente oggetti moderni in una scena degli anni '40, niente marchi di altre aziende, niente cose che contraddicono il racconto.
3) Se nemmeno questo c'è, rispondi null.
A parità di qualità preferisci un FILMATO: dà movimento.
Poi verifica il testo a schermo: "didascalia_ok" è true solo se la didascalia descrive esattamente ciò che si vede nell'immagine scelta; "nome_ok" è true solo se la persona indicata è davvero quella ritratta.` }];
      cand.forEach((c, k) => {
        content.push({ type: 'text', text: `Candidato ${k}: ${c.fonte} — “${c.titolo}”. ${c.descrizione || ''}` });
        content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: readFileSync(c.mini).toString('base64') } });
      });
      content.push({ type: 'text', text: 'Rispondi SOLO con ```json {"scelta": numero o null, "genere": "documento" o "illustrativa", "qualita": 1-10, "fuoco": {"x": 0-1, "y": 0-1}, "didascalia_ok": true/false, "nome_ok": true/false, "motivo": "breve"}. "fuoco" è il punto più importante da tenere in quadro (per esempio il volto).' });
      try {
        // prima scrematura col modello rapido (20 volte più economico). Si fida solo se è sicuro: documento vero, qualità alta.
        // Persone da riconoscere, indicazioni di Sule e casi incerti passano al modello migliore.
        let j = null;
        if (!s.persona && !s.nota) {
          try {
            const r = estraiJSON(await chiedi({ model: MODELLI.rapido, max_tokens: 700, content }));
            if (Number.isInteger(r.scelta) && cand[r.scelta] && (r.qualita ?? 0) >= 8 && r.genere === 'documento') { j = r; rapide++; }
          } catch { /* si passa al modello migliore */ }
        }
        if (!j) { j = estraiJSON(await chiedi({ model: MODELLI.lavora, max_tokens: 700, content })); attente++; }
        if (Number.isInteger(j.scelta) && cand[j.scelta] && (j.qualita ?? 10) >= 6) scelta = { ...cand[j.scelta], fuoco: j.fuoco, motivo: j.motivo, illustrativa: j.genere === 'illustrativa', didascaliaOk: j.didascalia_ok !== false && j.genere !== 'illustrativa', nomeOk: j.nome_ok !== false && j.genere !== 'illustrativa' };
        else scartate.push(`${i + 1}: ${j.motivo || 'nessun candidato adatto'}`);
      } catch (e) { scartate.push(`${i + 1}: errore di valutazione (${String(e.message || e).slice(0, 140)})`); console.error('Photo Editor scena', i + 1, e); }
    } else scartate.push(`${i + 1}: nessun candidato`);

    if (scelta?.videoUrl) {
      // filmato scelto: si scarica solo adesso; se è più corto della scena si usa un suo fotogramma
      try {
        const r = await fetch(scelta.videoUrl);
        if (!r.ok) throw new Error('download');
        const nv = `img/s${String(i + 1).padStart(3, '0')}.mp4`;
        writeFileSync(path.join(PUB, nv), Buffer.from(await r.arrayBuffer()));
        const durV = durataAudio(path.join(PUB, nv));
        scelta.grezzo = path.join(OUT, 'cand', `s${i}_fotogramma.jpg`);
        ffmpeg('-ss', String(Math.min(1, durV / 3)), '-i', path.join(PUB, nv), '-frames:v', '1', '-q:v', '2', scelta.grezzo);
        if (durV >= (s.durata || 5) + 0.6) s.video = nv; else rmSync(path.join(PUB, nv));
      } catch { scelta = null; scartate.push(`${i + 1}: filmato non scaricabile`); }
    }
    if (scelta) {
      if (!scelta.didascaliaOk) delete s.didascalia;
      if (!scelta.nomeOk) { delete s.nome; delete s.ruolo; }
      const nome = `img/s${String(i + 1).padStart(3, '0')}.jpg`;
      ffmpeg('-i', scelta.grezzo, '-vf', "scale='min(2400,iw)':-2", '-q:v', '3', path.join(PUB, nome));
      const [w, h] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path.join(PUB, nome)]).toString().trim().split(',').map(Number);
      s.src = nome;
      s._url = s.fonteUrl = scelta.videoUrl || scelta.url;
      s.layout = s.video ? 'pieno' : h > w * 0.95 ? 'ritratto' : 'pieno';
      // ritratto: la metà sinistra non resta mai vuota, ci va una frase che si capisce anche senza audio
      if (s.layout === 'ritratto') {
        const narr = String(s.voce || '').split(/(?<=[.!?])\s+/)[0].split(/\s+/).slice(0, 10).join(' ').replace(/[,;:]$/, '');
        const frase = [s.titolo_schermo, narr].find(sensato);
        if (frase) s.titolo_schermo = testoSchermo(frase); else delete s.titolo_schermo;
        if (!s.nome && !s.titolo_schermo && s.persona && scelta.nomeOk) { s.nome = s.persona; s.ruolo = s.ruolo || ''; }
      }
      if (scelta.fuoco && typeof scelta.fuoco.x === 'number') s.fuoco = { x: Math.min(1, Math.max(0, scelta.fuoco.x)), y: Math.min(1, Math.max(0, scelta.fuoco.y)) };
      if (scelte.length < 40) scelte.push({ url: await carica(`scelte/s${String(i + 1).padStart(3, '0')}.jpg`, scelta.mini, 'image/jpeg'), fonte: `Scena ${i + 1} · ${scelta.motivo || scelta.fonte}`.slice(0, 90) });
      crediti.push({ scena: i + 1, fonte: scelta.fonte, autore: scelta.autore, licenza: scelta.licenza, pagina: scelta.pagina });
    }
    fatte++;
    await agente('photo_editor', { progresso: Math.round((fatte / foto.length) * 100), output: { tipo: 'immagini', totale: foto.length, immagini: scelte, live: true } });
    if (fatte % 10 === 0) await log('photo_editor', `${fatte} scene valutate su ${foto.length}`);
  });

  // scene senza immagine propria: niente riuso cieco. Una regia visiva decide per ognuna la soluzione migliore
  // stessa foto scelta per scene vicine (o più di 2 volte): si tiene la prima, le altre vanno alla regia visiva
  const usate = new Map(); let precedente = null;
  scene.forEach((s) => {
    if (s.tipo !== 'foto') { precedente = null; return; }
    if (!s.src) { precedente = null; return; }
    const u = s._url || s.fonteUrl;
    const n = (usate.get(u) || 0) + 1;
    if ((u === precedente || n > 1) && !s._fissa) { delete s.src; delete s.video; delete s.layout; delete s.fuoco; }
    else { usate.set(u, n); precedente = u; }
  });
  await regiaVisiva(v, scene);
  scene.forEach((s) => { delete s._cand; delete s._riuso; delete s._url; });
  await profondita(scene);
  if (scartate.length) await log('photo_editor', foto.length <= 5 ? `Scartate: ${scartate.join(' · ').slice(0, 280)}` : `Scartate per qualità o pertinenza: ${scartate.length} scene (riuso immagini vicine)`, 'avviso');
  await finisci('photo_editor', { tipo: 'immagini', totale: foto.length, immagini: scelte });
  await log('photo_editor', `${crediti.length} immagini approvate su ${foto.length} scene (${rapide} decise dal modello rapido, ${attente} dal modello migliore)`, 'ok');
  return crediti;
}

// ---------- AGENTE MONTATORE: Remotion ----------
// Musica: una traccia per atto (i "capitolo" del Regista segnano l'inizio degli atti), scelta dalla cartella dell'atmosfera
function scegliMusiche(scene, fps) {
  const dir = path.join(PUB, 'musica');
  const elenco = (m) => { try { return readdirSync(path.join(dir, m)).filter((f) => f.endsWith('.mp3')).map((f) => `musica/${m}/${f}`); } catch { return []; } };
  const inizi = []; let t = 0;
  scene.forEach((s, i) => { if (i === 0 || s.tipo === 'capitolo') inizi.push(t); t += (Math.round(s.durata * fps) - 12) / fps; });
  const fine = t + 12 / fps;
  const umori = ['tensione', 'riflessione', 'scoperta', 'trionfo', 'trionfo'];
  const seme = parseInt(VID.replace(/-/g, '').slice(0, 6), 16);
  const usate = new Set();
  return inizi.map((da, k) => {
    let lista = elenco(umori[Math.min(k, umori.length - 1)]);
    if (!lista.length) lista = elenco('scoperta');
    if (!lista.length) lista = elenco('riflessione');
    if (!lista.length) return null;
    const libere = lista.filter((x) => !usate.has(x));
    const src = (libere.length ? libere : lista)[(seme + k) % (libere.length || lista.length)];
    usate.add(src);
    return { src, da: Math.max(0, da - (k ? 1 : 0)), a: Math.min(fine, (inizi[k + 1] ?? fine) + (inizi[k + 1] ? 1.5 : 0)) };
  }).filter(Boolean);
}

async function agenteMontatore(v, scene, crediti) {
  await inizia('montatore');
  sfondiContesto(scene);
  const video = { titolo: v.titolo, scene, musiche: scegliMusiche(scene, 30), sigla: true };
  await log('montatore', `Musica: ${video.musiche.map((m) => m.src.split('/')[1]).join(' → ') || 'nessuna'}`);
  writeFileSync(path.join(PUB, 'video.json'), JSON.stringify(video, null, 1));
  await log('montatore', 'Preparo il progetto di montaggio');
  const serveUrl = await bundle({ entryPoint: path.join(MOTORE, 'src/index.ts') });
  const inputProps = { video };
  const comp = await selectComposition({ serveUrl, id: 'Documentario', inputProps });
  mkdirSync(OUT, { recursive: true });

  // fotogrammi di anteprima: uno per scena (max 12), così nel Banco di regia si vede cosa si sta montando
  const fps = comp.fps, fotogrammi = [];
  let inizio = 0;
  const punti = scene.map((s) => { const f = inizio + Math.round(s.durata * fps * 0.6); inizio += Math.round(s.durata * fps) - 12; return f; }).filter((_, i, a) => a.length <= 12 || i % Math.ceil(a.length / 12) === 0).slice(0, 12);
  for (const [k, f] of punti.entries()) {
    const file = path.join(OUT, `f${k}.jpg`);
    await renderStill({ composition: comp, serveUrl, inputProps, frame: Math.min(f, comp.durationInFrames - 1), output: file, imageFormat: 'jpeg', jpegQuality: 70, scale: 0.25 });
    fotogrammi.push(await carica(`fotogrammi/f${String(k).padStart(2, '0')}.jpg`, file, 'image/jpeg'));
    await agente('montatore', { progresso: Math.round(((k + 1) / punti.length) * 10), output: { tipo: 'montaggio', live: true, progresso: Math.round(((k + 1) / punti.length) * 10), fase: 'anteprime delle scene', corrente: fotogrammi.at(-1), fotogrammi } });
  }
  await log('montatore', `Render del video lungo: ${minuti(comp.durationInFrames / fps)}`);

  const finale = path.join(OUT, 'documentario.mp4');
  let ultimo = 0;
  await renderMedia({
    composition: comp, serveUrl, inputProps, codec: 'h264', crf: 20, outputLocation: finale, concurrency: null,
    onProgress: async ({ progress }) => {
      const p = Math.round(10 + progress * 85);
      if (p - ultimo < 3) return;
      ultimo = p;
      const corrente = fotogrammi[Math.min(fotogrammi.length - 1, Math.floor(progress * fotogrammi.length))];
      agente('montatore', { progresso: p, output: { tipo: 'montaggio', live: true, progresso: p, fase: 'render video lungo', corrente, fotogrammi } });
      if (p % 15 < 3) log('montatore', `Montaggio ${p}%`);
    },
  });

  await consegna(v, finale, comp.durationInFrames / fps, fotogrammi, crediti);
}

// anteprima leggera per l'app (sotto i 50 MB), video completo in una release GitHub, link salvati
async function consegna(v, finale, secondi, fotogrammi, crediti) {
  const prev = path.join(OUT, 'anteprima.mp4');
  const kbps = Math.max(180, Math.min(1400, Math.floor((46 * 8 * 1024) / secondi) - 64));
  const pl = path.join(OUT, 'p2');
  const vf = 'scale=854:480:flags=bicubic,hqdn3d=2:1:3:3';
  ffmpeg('-i', finale, '-vf', vf, '-c:v', 'libx264', '-preset', 'veryfast', '-b:v', `${kbps}k`, '-pass', '1', '-passlogfile', pl, '-an', '-f', 'mp4', '/dev/null');
  ffmpeg('-i', finale, '-vf', vf, '-c:v', 'libx264', '-preset', 'veryfast', '-b:v', `${kbps}k`, '-maxrate', `${kbps * 2}k`, '-bufsize', `${kbps * 4}k`, '-pass', '2', '-passlogfile', pl, '-c:a', 'aac', '-b:a', '64k', '-ac', '2', '-movflags', '+faststart', prev);
  ffmpeg('-ss', '1', '-i', finale, '-frames:v', '1', '-vf', 'scale=640:-2', '-q:v', '4', path.join(OUT, 'poster.jpg'));
  const poster = await carica('poster.jpg', path.join(OUT, 'poster.jpg'), 'image/jpeg');
  let urlPrev = null;
  if (statSync(prev).size < 49 * 1024 * 1024) urlPrev = await carica('anteprima.mp4', prev, 'video/mp4');
  else await log('montatore', 'Anteprima troppo grande per l\'app: scarica il video dalla release', 'avviso');

  let download = null;
  if (process.env.GH_TOKEN && process.env.GITHUB_REPOSITORY) {
    const tag = `video-${VID.slice(0, 8)}-${Date.now().toString(36)}`;
    execFileSync('gh', ['release', 'create', tag, finale, '--title', v.titolo, '--notes', `Produzione FB.VID ${VID}`, '--prerelease'], { stdio: 'inherit' });
    download = `https://github.com/${process.env.GITHUB_REPOSITORY}/releases/download/${tag}/documentario.mp4`;
  }
  const durata = minuti(secondi);
  await finisci('montatore', { tipo: 'montaggio', video: urlPrev, poster, durata, fotogrammi, download });
  await log('montatore', `Video pronto: ${durata}`, 'ok');

  const { data: cur } = await sb.from('fv_video').select('metadati').eq('id', VID).single();
  const testoCrediti = crediti.length ? testoDeiCrediti(crediti) : cur?.metadati?.crediti_immagini || '';
  await sb.from('fv_video').update({
    output: { ...(download ? { 'Video completo HD (per YouTube)': download } : {}), ...(urlPrev ? { 'Anteprima per telefono': urlPrev } : {}) },
    metadati: { ...(cur?.metadati || v.metadati || {}), crediti_immagini: testoCrediti },
  }).eq('id', VID);
}

// ---------- CATENA CONTINUA: ogni giro fa partire il successivo (i giri programmati di GitHub non sono affidabili) ----------
async function avvia(flusso, inputs = {}) {
  const repo = process.env.GITHUB_REPOSITORY, token = process.env.GH_TOKEN;
  if (!repo || !token) return false;
  const r = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${flusso}/dispatches`, {
    method: 'POST', headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'content-type': 'application/json' },
    body: JSON.stringify({ ref: 'main', inputs }),
  });
  if (!r.ok) console.log(`Avvio ${flusso} non riuscito: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.ok;
}

// ---------- MONTAGGIO IN PARALLELO: il video si divide in pezzi montati insieme su più server, poi si unisce ----------
const PROGETTO = path.join(OUT, 'progetto');
const framesTotali = (scene, fps = 30) => scene.reduce((a, s) => a + Math.round(s.durata * fps), 0) - 12 * (scene.length - 1) + 138 + 540 - 24; // con sigla e chiusura

// dentro la linea di produzione: si consegna il video alla linea di montaggio e si passa subito al prossimo
async function preparaPezzi(v, scene, quanti) {
  await inizia('montatore');
  await fase('in_montaggio');
  const ok = await avvia('montaggio.yml', { video: VID });
  if (!ok) { await fase('montaggio'); throw new Error('Non riesco ad avviare la linea di montaggio'); }
  await log('montatore', `Passo il video alla linea di montaggio (${quanti} server in parallelo): intanto gli agenti lavorano al prossimo`);
  await agente('montatore', { progresso: 3, output: { tipo: 'montaggio', live: true, progresso: 3, fase: 'in coda per il montaggio' } });
}

// nella linea di montaggio: si prepara il progetto per i server
async function preparaProgetto(id) {
  VID = id;
  const { data: v } = await sb.from('fv_video').select('*').eq('id', VID).single();
  if (!v?.piano?.length) throw new Error('Manca lo storyboard da montare');
  const scene = structuredClone(v.piano);
  sfondiContesto(scene);
  const video = { titolo: v.titolo, scene, musiche: scegliMusiche(scene, 30), sigla: true };
  mkdirSync(PROGETTO, { recursive: true });
  writeFileSync(path.join(PROGETTO, 'video.json'), JSON.stringify(video));
  writeFileSync(path.join(PROGETTO, 'video-id.txt'), VID);
  await inizia('montatore');
  await log('montatore', `Montaggio in parallelo su 4 server: ${minuti(framesTotali(scene) / 30)} di video`);
  await agente('montatore', { progresso: 5, output: { tipo: 'montaggio', live: true, progresso: 5, fase: 'montaggio su 4 server in parallelo' } });
}

async function montaPezzo(k, quanti) {
  const video = JSON.parse(readFileSync(path.join(PROGETTO, 'video.json'), 'utf8'));
  await caricaMateriali();
  const serveUrl = await bundle({ entryPoint: path.join(MOTORE, 'src/index.ts') });
  const comp = await selectComposition({ serveUrl, id: 'Documentario', inputProps: { video } });
  const N = comp.durationInFrames, passo = Math.ceil(N / quanti);
  const a = k * passo, b = Math.min(N - 1, (k + 1) * passo - 1);
  mkdirSync(OUT, { recursive: true });
  let ultimo = 0;
  await renderMedia({
    composition: comp, serveUrl, inputProps: { video }, codec: 'h264', crf: 20, muted: true, frameRange: [a, b],
    outputLocation: path.join(OUT, `pezzo-${k}.mp4`),
    onProgress: ({ progress }) => { const p = Math.round(progress * 100); if (p - ultimo >= 25) { ultimo = p; log('montatore', `Pezzo ${k + 1} di ${quanti}: ${p}%`); } },
  });
  // anche l'audio del pezzo, qui in parallelo: fatto tutto insieme nell'unione richiedeva più di un'ora sui video lunghi
  await renderMedia({ composition: comp, serveUrl, inputProps: { video }, codec: 'wav', frameRange: [a, b], outputLocation: path.join(OUT, `pezzo-${k}.wav`) });
  await log('montatore', `Pezzo ${k + 1} di ${quanti} montato`, 'ok');
}

async function unisciPezzi(v, quanti) {
  const video = JSON.parse(readFileSync(path.join(PROGETTO, 'video.json'), 'utf8'));
  await caricaMateriali();
  await agente('montatore', { progresso: 85, output: { tipo: 'montaggio', live: true, progresso: 85, fase: 'unisco i pezzi e mixo voce e musica' } });
  const serveUrl = await bundle({ entryPoint: path.join(MOTORE, 'src/index.ts') });
  const comp = await selectComposition({ serveUrl, id: 'Documentario', inputProps: { video } });
  const audio = path.join(OUT, 'audio.wav');
  const wavs = Array.from({ length: quanti }, (_, k) => path.join(OUT, 'pezzi', `pezzo-${k}`, `pezzo-${k}.wav`));
  if (wavs.every((f) => existsSync(f))) {
    // audio dei pezzi uniti senza ricodifica (PCM: allineamento esatto al fotogramma)
    const la = path.join(OUT, 'audio.txt');
    writeFileSync(la, wavs.map((f) => `file '${f}'`).join('\n'));
    ffmpeg('-f', 'concat', '-safe', '0', '-i', la, '-c', 'copy', audio);
  } else await renderMedia({ composition: comp, serveUrl, inputProps: { video }, codec: 'wav', outputLocation: audio });
  const lista = path.join(OUT, 'pezzi.txt');
  writeFileSync(lista, Array.from({ length: quanti }, (_, k) => `file '${path.join(OUT, 'pezzi', `pezzo-${k}`, `pezzo-${k}.mp4`)}'`).join('\n'));
  const finale = path.join(OUT, 'documentario.mp4');
  ffmpeg('-f', 'concat', '-safe', '0', '-i', lista, '-i', audio, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', finale);
  const fr = Number(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', finale]).toString().trim().replace(/,$/, ''));
  if (Math.abs(fr - comp.durationInFrames) > 1) throw new Error(`Unione dei pezzi non riuscita: ${fr} fotogrammi invece di ${comp.durationInFrames}`);
  // fotogrammi di anteprima per l'app, dal video finito
  const fotogrammi = [];
  mkdirSync(path.join(OUT, 'fg'), { recursive: true });
  for (let k = 0; k < 8; k++) {
    const file = path.join(OUT, 'fg', `f${k}.jpg`);
    ffmpeg('-ss', String(((k + 0.5) / 8) * (comp.durationInFrames / comp.fps)), '-i', finale, '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '5', file);
    fotogrammi.push(await carica(`fotogrammi/f${String(k).padStart(2, '0')}.jpg`, file, 'image/jpeg'));
  }
  await consegna(v, finale, comp.durationInFrames / comp.fps, fotogrammi, []);
  await fase('approvazione_finale');
  await log('montatore', 'Video pronto: tocca a te guardarlo e approvarlo', 'avviso');
  await notifica('Nuovo video pronto 🎬', `“${v.titolo}” è montato: guardalo, approvalo o scartalo`);
  // se Short, copertine e testi erano già pronti (video rimontato), si aggiorna solo il link al video nel pacchetto: niente da rifare
  const { data: dopo } = await sb.from('fv_video').select('metadati, output').eq('id', VID).single();
  const pk = dopo?.metadati?.pacchetto;
  if (dopo?.metadati?.shorts_stato === 'fatto' && pk) {
    const hd = dopo.output?.['Video completo HD (per YouTube)'];
    if (hd && pk.youtube) { pk.youtube.video = hd; await sb.from('fv_video').update({ metadati: { ...dopo.metadati, pacchetto: pk } }).eq('id', VID); }
    await log('montatore', 'Short, copertine e testi erano già pronti: nel pacchetto ho aggiornato solo il video', 'ok');
  } else if (v.short?.length && await avvia('short.yml', { video: VID })) await log('montatore', 'Avviati gli Short e Reel verticali');
}

// ---------- NOTIFICHE SUL TELEFONO (web push). Le chiavi le genera il server la prima volta: la privata non esce mai ----------
async function chiaviNotifiche() {
  const { data: priv } = await sb.from('fv_segreti').select('valore').eq('chiave', 'vapid_private').maybeSingle();
  const { data: pub } = await sb.from('fv_impostazioni').select('valore').eq('chiave', 'notifiche').maybeSingle();
  if (priv?.valore && pub?.valore?.public_key) return { privateKey: priv.valore, publicKey: pub.valore.public_key };
  const k = webpush.generateVAPIDKeys();
  await sb.from('fv_segreti').upsert({ chiave: 'vapid_private', valore: k.privateKey });
  await sb.from('fv_impostazioni').upsert({ chiave: 'notifiche', valore: { public_key: k.publicKey } });
  return k;
}
async function notifica(titolo, testo, pagina = 'oggi') {
  try {
    const k = await chiaviNotifiche();
    webpush.setVapidDetails('mailto:mondogossip4@gmail.com', k.publicKey, k.privateKey);
    const { data: abb } = await sb.from('fv_notifiche').select('*');
    for (const a of abb || []) {
      try { await webpush.sendNotification({ endpoint: a.endpoint, keys: a.chiavi }, JSON.stringify({ titolo, testo, pagina })); }
      catch (e) { if ([404, 410].includes(e.statusCode)) await sb.from('fv_notifiche').delete().eq('id', a.id); }
    }
  } catch (e) { console.log('Notifica non inviata:', e.message); }
}

// ---------- SPESE: ogni giro registra quanto ha speso (serve per il tetto mensile) ----------
// si registra solo quello speso DALL'ULTIMA registrazione: più registrazioni nello stesso giro non contano due volte la stessa spesa
let giaRegistrato = 0;
async function registraSpesa(nota) {
  const usd = +(costoStimato() - giaRegistrato).toFixed(3);
  if (usd > 0) { await sb.from('fv_spese').insert({ video_id: VID || null, voce: 'claude', usd, nota }); giaRegistrato += usd; }
}
async function spesaDelMese() {
  const inizio = new Date(); inizio.setUTCDate(1); inizio.setUTCHours(0, 0, 0, 0);
  const { data, error } = await sb.from('fv_spese').select('usd').gte('creato_il', inizio.toISOString());
  // se il conto non si riesce a leggere non si spende: meglio fermarsi un giro che sforare il budget
  if (error || !data) throw new Error(`Non riesco a leggere la spesa del mese (${error?.message || 'nessun dato'}): niente spese in questo giro`);
  return data.reduce((a, x) => a + Number(x.usd), 0);
}

// ---------- SUPERVISORE: a ogni giro controlla che la catena sia sana (niente video bloccati, limiti rispettati) ----------
async function supervisore() {
  const ora = Date.now(), note = [];
  const ultimoSegno = async (id) => {
    const { data } = await sb.from('fv_registro').select('creato_il').eq('video_id', id).order('creato_il', { ascending: false }).limit(1);
    return data?.[0] ? new Date(data[0].creato_il).getTime() : 0;
  };
  // 1) video fermi a metà (giro interrotto): nessun segno di vita da 45 minuti → si riprende dal punto giusto
  const riprendi = { immagini: 'immagini_da_capo', controllo: 'immagini_da_capo' };
  const { data: inCorso } = await sb.from('fv_video').select('id, titolo, fase, metadati').in('fase', Object.keys(riprendi));
  for (const x of inCorso || []) {
    if (ora - (await ultimoSegno(x.id)) < 45 * 60 * 1000) continue;
    const tent = Number(x.metadati?.riprese_supervisore || 0);
    if (tent >= 2) {
      await sb.from('fv_video').update({ fase: 'errore', errore: `Supervisore: bloccato in “${x.fase}” anche dopo 2 riprese`, metadati: { ...(x.metadati || {}), ripresa: riprendi[x.fase] } }).eq('id', x.id);
      await notifica('Produzione bloccata', `“${x.titolo}” non riesce a proseguire: guarda l'errore nell'app`);
      note.push(`“${x.titolo}” bloccato: fermato`);
    } else {
      await sb.from('fv_video').update({ fase: riprendi[x.fase], metadati: { ...(x.metadati || {}), riprese_supervisore: tent + 1 } }).eq('id', x.id);
      await sb.from('fv_registro').insert({ video_id: x.id, agente: 'cervello', livello: 'avviso', messaggio: `Supervisore: giro interrotto in “${x.fase}”, riprendo da “${riprendi[x.fase]}” (tentativo ${tent + 1})` });
      note.push(`“${x.titolo}” ripreso`);
    }
  }
  // 2) montaggi appesi da più di 90 minuti → di nuovo in coda
  const { data: appesi } = await sb.from('fv_video').select('id, titolo').eq('fase', 'in_montaggio');
  for (const a of appesi || []) {
    if (ora - (await ultimoSegno(a.id)) < 90 * 60 * 1000) continue;
    await sb.from('fv_video').update({ fase: 'montaggio' }).eq('id', a.id);
    await sb.from('fv_registro').insert({ video_id: a.id, agente: 'cervello', livello: 'avviso', messaggio: 'Supervisore: montaggio fermo, lo rimetto in coda' });
    note.push(`montaggio di “${a.titolo}” rimesso in coda`);
  }
  // 3) errori casuali delle produzioni automatiche: un solo nuovo tentativo (mai per crediti o budget)
  const { data: errori } = await sb.from('fv_video').select('id, titolo, metadati, errore').eq('fase', 'errore').eq('automatico', true);
  for (const x of errori || []) {
    const m = x.metadati || {};
    if (m.crediti || m.budget || m.ritentato || !m.ripresa || /Supervisore/.test(x.errore || '')) continue;
    await sb.from('fv_video').update({ fase: m.ripresa, errore: null, metadati: { ...m, ritentato: true } }).eq('id', x.id);
    await sb.from('fv_registro').insert({ video_id: x.id, agente: 'cervello', livello: 'avviso', messaggio: `Supervisore: errore “${String(x.errore || '').slice(0, 80)}”, riprovo una volta da “${m.ripresa}”` });
    note.push(`“${x.titolo}” riprovato dopo un errore`);
  }
  // 4) battito: l'app mostra quando ha controllato l'ultima volta e com'è andata
  await sb.from('fv_impostazioni').upsert({ chiave: 'supervisore', valore: { ultimo_controllo: new Date().toISOString(), esito: note.length ? note.join(' · ') : 'tutto regolare' } });
  return note.length > 0;
}

// ---------- CERVELLO: quando non c'è lavoro in corso decide cosa fare (scout, nuova produzione, oppure niente) ----------
const COSTO_VIDEO = 4.5; // costo reale misurato: circa 4,1 $ a video
async function pianifica() {
  const { data: red } = await sb.from('fv_impostazioni').select('valore').eq('chiave', 'redazione').maybeSingle();
  const R = { attiva: true, magazzino: 3, budget_mese_usd: 20, idee_minime: 5, ...(red?.valore || {}) };
  if (!R.attiva) { console.log('Redazione automatica in pausa.'); return; }
  const { data: canali } = await sb.from('fv_canali').select('*').eq('stato', 'attivo').order('ordine');
  // montaggi rimasti appesi da più di 3 ore (linea di montaggio mai partita o interrotta): si rimettono in coda
  const { data: appesi } = await sb.from('fv_video').select('id').eq('fase', 'in_montaggio').lt('aggiornato_il', new Date(Date.now() - 3 * 3600 * 1000).toISOString());
  for (const a of appesi || []) await sb.from('fv_video').update({ fase: 'montaggio' }).eq('id', a.id);
  if (appesi?.length) return true;

  // video fermi per i crediti ElevenLabs: se i crediti sono tornati, ripartono da soli dalla voce
  const { data: fermi } = await sb.from('fv_video').select('id, titolo, metadati').eq('fase', 'errore').eq('automatico', true);
  const perCrediti = (fermi || []).filter((x) => x.metadati?.crediti);
  if (perCrediti.length && process.env.ELEVENLABS_API_KEY) {
    try {
      const r = await fetch('https://api.elevenlabs.io/v1/user/subscription', { headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY } });
      const j = r.ok ? await r.json() : null;
      const restanti = j ? (j.character_limit ?? 0) - (j.character_count ?? 0) : 0;
      if (restanti > 3000) {
        const x = perCrediti[0];
        await sb.from('fv_video').update({ fase: 'voce', errore: null, metadati: { ...(x.metadati || {}), crediti: false } }).eq('id', x.id);
        await sb.from('fv_registro').insert({ video_id: x.id, agente: 'cervello', livello: 'ok', messaggio: `Crediti ElevenLabs disponibili (${restanti} caratteri): riprendo dalla voce` });
        return true;
      }
    } catch { /* si riprova al prossimo giro */ }
  }
  for (const c of canali || []) {
    CANALE = c;
    // le idee seguono il destino del loro video
    const { data: inProd } = await sb.from('fv_idee').select('id, video_id').eq('stato', 'in_produzione').eq('canale_id', c.id);
    for (const i of inProd || []) {
      const { data: vv } = await sb.from('fv_video').select('fase').eq('id', i.video_id).maybeSingle();
      if (!vv || vv.fase === 'scartato') await sb.from('fv_idee').update({ stato: 'scartata' }).eq('id', i.id);
      else if (['pronto', 'pubblicato'].includes(vv.fase)) await sb.from('fv_idee').update({ stato: 'fatta' }).eq('id', i.id);
    }
    const spesa = await spesaDelMese();
    const { count: inMagazzino } = await sb.from('fv_video').select('id', { count: 'exact', head: true }).eq('canale_id', c.id).eq('automatico', true).not('fase', 'in', '(pronto,pubblicato,scartato)');
    console.log(`${c.nome}: magazzino ${inMagazzino}/${R.magazzino}, spesa del mese ${spesa.toFixed(2)}/${R.budget_mese_usd} $`);
    if (inMagazzino >= R.magazzino) continue;

    // servono idee? lo scout lavora al massimo una volta al giorno
    const { data: idee } = await sb.from('fv_idee').select('*').eq('canale_id', c.id).in('stato', ['approvata', 'proposta']);
    if ((idee || []).length < R.idee_minime) {
      const { data: ultimo } = await sb.from('fv_idee').select('creato_il').eq('canale_id', c.id).eq('origine', 'scout').order('creato_il', { ascending: false }).limit(1);
      const ieri = Date.now() - 20 * 3600 * 1000;
      if (!ultimo?.[0] || new Date(ultimo[0].creato_il).getTime() < ieri) {
        if (spesa + 0.5 > R.budget_mese_usd) { console.log('Budget del mese finito: niente scout'); continue; }
        await scout(c);
        return 'scout'; // un lavoro per giro, poi si riparte subito
      }
    }
    // nuova produzione: prima le idee che Sule ha messo in priorità, poi quelle col punteggio più alto
    if (spesa + COSTO_VIDEO > R.budget_mese_usd) {
      const { data: avv } = await sb.from('fv_registro').select('id').eq('agente', 'cervello').like('messaggio', 'Budget del mese%').gte('creato_il', new Date(Date.now() - 24 * 3600 * 1000).toISOString()).limit(1);
      if (!avv?.length) {
        await sb.from('fv_registro').insert({ agente: 'cervello', livello: 'avviso', messaggio: `Budget del mese quasi finito (${spesa.toFixed(2)} di ${R.budget_mese_usd} $): mi fermo fino al mese prossimo. Puoi alzarlo nelle Impostazioni.` });
        await notifica('Agenti in pausa', `Budget del mese raggiunto (${spesa.toFixed(2)} $). Riprendono il 1° del mese, oppure alzalo nelle Impostazioni.`, 'impostazioni');
      }
      continue;
    }
    // prima di spendere crediti: l'idea scelta deve avere abbastanza foto e filmati (le idee già verificate non si ricontrollano)
    let scelta = null;
    for (const x of (idee || []).sort((a, b) => (b.stato === 'approvata') - (a.stato === 'approvata') || (b.punteggio || 0) - (a.punteggio || 0))) {
      if (/Materiale verificato/.test(x.motivo || '') || x.origine === 'sule') { scelta = x; break; }
      const m = await misuraMateriale(x);
      if (m.ok) { if (!m.incerto) await sb.from('fv_idee').update({ motivo: `${x.motivo || ''} · ${m.nota}`.replace(/^ · /, '') }).eq('id', x.id); scelta = x; break; }
      await sb.from('fv_idee').update({ stato: 'scartata', motivo: `${x.motivo || ''} · Scartata: poco materiale visivo (${m.nota})`.replace(/^ · /, '') }).eq('id', x.id);
      await sb.from('fv_registro').insert({ agente: 'cervello', livello: 'avviso', messaggio: `“${x.titolo}” scartata prima di iniziare: poco materiale visivo (~${m.foto} foto, ${m.video} filmati)` });
    }
    if (!scelta) continue;
    const { data: nuovo, error } = await sb.from('fv_video').insert({ titolo: scelta.titolo, argomento: scelta.descrizione, canale_id: c.id, automatico: true, fase: 'progetto' }).select().single();
    if (error) { console.log('Nuova produzione non creata:', error.message); return; }
    await sb.from('fv_idee').update({ stato: 'in_produzione', video_id: nuovo.id }).eq('id', scelta.id);
    await sb.from('fv_registro').insert({ video_id: nuovo.id, agente: 'cervello', livello: 'info', messaggio: `Nuovo progetto da preparare: “${scelta.titolo}” (punteggio ${scelta.punteggio || '—'})` });
    return true; // si parte subito in questo stesso giro
  }
}

// ---------- VERIFICA DEL MATERIALE: prima di proporre o produrre una storia si controlla che esistano abbastanza foto e filmati ----------
// Nessun costo API Claude: solo ricerche su Wikimedia Commons e Pixabay.
async function misuraMateriale(idea) {
  const base = String(idea.titolo || '').split(/[:—–-]/)[0].trim();
  const termini = [...new Set([...(Array.isArray(idea.cerca) ? idea.cerca : []), base].map((x) => String(x || '').trim()).filter(Boolean))].slice(0, 6);
  const perTermine = [];
  for (const q of termini) {
    let n = null; // null = Commons non ha risposto: non vuol dire zero foto
    for (let t = 0; t < 6 && n === null; t++) {
      try {
        // solo fotografie e immagini vere (filetype:bitmap): loghi vettoriali, PDF e audio non contano
        const r = await apiCommons({ action: 'query', list: 'search', srsearch: `${q} filetype:bitmap`, srnamespace: '6', srlimit: '1', srinfo: 'totalhits' });
        const j = r.ok ? await r.json() : null;
        if (j?.query) n = j.query.searchinfo?.totalhits ?? (j.query.search || []).length;
        else console.log(`  Commons “${q}”: ${r.status} ${JSON.stringify(j?.error || {}).slice(0, 160)}`);
      } catch { /* si riprova */ }
      if (n === null) await new Promise((ok) => setTimeout(ok, 5000 * (t + 1))); // Commons "too busy": si aspetta sempre di più
    }
    if (n !== null) perTermine.push({ q, n });
    await new Promise((ok) => setTimeout(ok, 1500)); // gentili con Commons
  }
  // un giudizio vale solo se ha misurato almeno 4 argomenti: con meno (Commons occupato, termini mancanti) non si scarta niente
  if (perTermine.length < Math.min(4, termini.length) || termini.length < 4) return { ok: true, incerto: true, foto: 0, video: 0, coperti: 0, nota: `Materiale non verificabile ora (misurati ${perTermine.length} argomenti su ${termini.length})`, debole: [] };
  let video = 0;
  if (process.env.PIXABAY_API_KEY) {
    for (const q of (Array.isArray(idea.cerca_video) ? idea.cerca_video : [base]).slice(0, 2)) {
      try {
        const u = new URL('https://pixabay.com/api/videos/');
        Object.entries({ key: process.env.PIXABAY_API_KEY, q: String(q).slice(0, 99), per_page: '3', safesearch: 'true' }).forEach(([k, v]) => u.searchParams.set(k, v));
        const r = await pixabay(u);
        if (r.ok) video += Math.min(200, (await r.json()).totalHits || 0);
      } catch { /* si conta zero */ }
    }
  }
  // regola severa (lezione di Adidas: 14 foto buone su 88 scene): ogni argomento chiave (marchio, fondatore, prodotto, sede, evento)
  // deve avere foto vere; al massimo uno può essere scarso, nessuno quasi vuoto
  // tarata su due video veri: Ford (venuto bene: Enzo Ferrari 1407 foto, ogni argomento oltre 130) e Adidas (debole: Adi Dassler 23, Samba 14).
  // Regola: il protagonista (2° termine) deve avere almeno 50 foto, e al massimo un argomento può stare sotto 50
  const foto = perTermine.reduce((a, x) => a + Math.min(x.n, 200), 0);
  const coperti = perTermine.filter((x) => x.n >= 50).length;
  const protagonista = termini[1] ? perTermine.find((x) => x.q === termini[1]) : null;
  const ok = foto >= 300 && coperti >= perTermine.length - 1 && (!protagonista || protagonista.n >= 50);
  const nota = `${ok ? 'Materiale verificato' : 'Materiale scarso'}: ~${foto} foto su Commons (${coperti}/${perTermine.length} argomenti ben coperti), ${video} filmati Pixabay`;
  return { ok, foto, video, coperti, nota, debole: perTermine.filter((x) => x.n < 50).map((x) => `${x.q} (${x.n})`), dettaglio: perTermine };
}

async function scout(c) {
  const { data: man } = await sb.from('fv_impostazioni').select('valore').eq('chiave', 'manuale').maybeSingle();
  const h = { canale: c, manuale: [...(man?.valore?.regole || []), ...(c.manuale || [])] };
  const { data: v } = await sb.from('fv_video').select('titolo').eq('canale_id', c.id);
  const { data: i } = await sb.from('fv_idee').select('titolo').eq('canale_id', c.id);
  const gia = [...(v || []), ...(i || [])].map((x) => x.titolo);
  await sb.from('fv_registro').insert({ agente: 'cervello', livello: 'info', messaggio: `Scout: cerco storie nuove per ${c.nome}` });
  try {
    const proposte = await agenteScout(h, gia);
    // ogni storia passa dal controllo del materiale: se le foto e i filmati sono pochi non entra nemmeno in lista
    const nuove = [], scartate = [];
    for (const x of proposte) {
      const m = await misuraMateriale(x);
      if (m.ok) nuove.push({ ...x, motivo: `${x.motivo || ''} · ${m.nota}`.replace(/^ · /, ''), punteggio: Math.round((Number(x.punteggio) || 50) * 0.8 + Math.min(20, m.foto / 50 + m.video / 40)) });
      else scartate.push(`${x.titolo} (~${m.foto} foto)`);
    }
    if (nuove.length) await sb.from('fv_idee').insert(nuove.map((x) => ({ titolo: String(x.titolo).slice(0, 120), descrizione: x.descrizione, punteggio: Math.max(1, Math.min(100, Math.round(Number(x.punteggio) || 50))), motivo: x.motivo, stato: 'proposta', origine: 'scout', canale_id: c.id })));
    await sb.from('fv_registro').insert({ agente: 'cervello', livello: 'ok', messaggio: `Scout: ${nuove.length} storie nuove in Idee con materiale verificato (la migliore: “${nuove.sort((a, b) => b.punteggio - a.punteggio)[0]?.titolo || '—'}”)${scartate.length ? `; scartate per poco materiale visivo: ${scartate.join(', ')}` : ''}` });
  } finally { await registraSpesa('Scout storie'); }
}

// ---------- regia del lavoro (il Cervello di oggi: segue le fasi) ----------
// ricerca → copione → [Sule approva] → regia, voce, immagini → STORYBOARD → [Sule approva o segna scene da correggere] → montaggio → [Sule approva]
const FASI_LAVORO = ['progetto', 'ricerca', 'copione', 'scene', 'voce', 'immagini_da_capo', 'correzione', 'montaggio'];

const testoDeiCrediti = (crediti) => crediti.map((c) => `Scena ${c.scena}: ${c.fonte}${c.autore ? ' — ' + c.autore : ''}${c.licenza ? ' (' + c.licenza + ')' : ''}${c.pagina ? ' ' + c.pagina : ''}`).join('\n');

async function immagini(v, scene) {
  controllaBudget('ricerca e scelta delle immagini');
  await fase('immagini');
  await agenteArchivista(v, scene);
  const crediti = await agentePhotoEditor(v, scene);
  // i crediti delle foto (licenze) restano salvati: servono nella descrizione YouTube
  const { data: cur } = await sb.from('fv_video').select('metadati').eq('id', VID).single();
  const vecchi = (cur?.metadati?.crediti_immagini || '').split('\n').filter(Boolean);
  const nuovi = testoDeiCrediti(crediti).split('\n').filter(Boolean);
  const scenaDi = (r) => r.split(':')[0];
  const tutti = [...vecchi.filter((r) => !nuovi.some((n) => scenaDi(n) === scenaDi(r))), ...nuovi];
  await sb.from('fv_video').update({ metadati: { ...(cur?.metadati || {}), crediti_immagini: tutti.join('\n') } }).eq('id', VID);
  return crediti;
}

let ancora = false; // c'è altro da fare dopo questo giro?
// riassunto del mattino sul telefono, una volta al giorno dopo le 8 (ora delle Canarie = UTC d'inverno)
async function riassuntoDelMattino() {
  const ora = new Date(); if (ora.getUTCHours() < 8) return;
  const oggi = ora.toISOString().slice(0, 10);
  const { data: r } = await sb.from('fv_impostazioni').select('valore').eq('chiave', 'riassunto').maybeSingle();
  if (r?.valore?.ultimo === oggi) return;
  const { data: vs } = await sb.from('fv_video').select('titolo,fase,metadati').neq('fase', 'scartato');
  const conta = (f) => (vs || []).filter(f).length;
  const daGuardare = conta((x) => ['approvazione_finale', 'approvazione_progetto', 'approvazione_storyboard', 'approvazione_copione'].includes(x.fase));
  const pronti = conta((x) => x.fase === 'pronto' && x.metadati?.pacchetto);
  const fermi = conta((x) => x.fase === 'errore');
  const inLavoro = conta((x) => FASI_LAVORO.includes(x.fase) || x.fase === 'in_montaggio');
  const spesa = await spesaDelMese();
  const { data: red } = await sb.from('fv_impostazioni').select('valore').eq('chiave', 'redazione').maybeSingle();
  const budget = red?.valore?.budget_mese_usd || 20;
  const parti = [daGuardare && `${daGuardare} da guardare`, pronti && `${pronti} pronti da pubblicare`, inLavoro && `${inLavoro} in lavorazione`, fermi && `⚠️ ${fermi} fermi`].filter(Boolean);
  await notifica('Buongiorno ☀️ FB.VID', `${parti.length ? parti.join(' · ') : 'Niente da fare per te oggi'} · spesa ${spesa.toFixed(2).replace('.', ',')}/${budget} $`, 'oggi');
  await sb.from('fv_impostazioni').upsert({ chiave: 'riassunto', valore: { ultimo: oggi } }, { onConflict: 'chiave' });
}

async function main() {
  await chiaviNotifiche().catch(() => {});
  await riassuntoDelMattino().catch((e) => console.log('Riassunto:', e.message));
  await supervisore().catch((e) => console.log('Supervisore:', e.message));
  let { data: lista } = await sb.from('fv_video').select('*').in('fase', FASI_LAVORO).order('aggiornato_il').limit(1);
  if (!lista?.[0]) {
    const parti = await pianifica();
    if (!parti) return;
    ancora = true;
    if (parti === 'scout') return;
    ({ data: lista } = await sb.from('fv_video').select('*').in('fase', FASI_LAVORO).order('aggiornato_il').limit(1));
  }
  let v = lista?.[0];
  if (!v) { console.log('Nessuna produzione da lavorare.'); return; }
  VID = v.id;
  const { data: man } = await sb.from('fv_impostazioni').select('valore').eq('chiave', 'manuale').maybeSingle();
  const { data: bud } = await sb.from('fv_impostazioni').select('valore').eq('chiave', 'budget').maybeSingle();
  limite.usd = Number(v.metadati?.budget_extra || 0) + Number(bud?.valore?.usd_per_video || 4);
  if (v.canale_id) CANALE = (await sb.from('fv_canali').select('*').eq('id', v.canale_id).maybeSingle()).data;
  // formati usati negli ultimi video dello stesso canale: lo Sceneggiatore ne sceglie uno diverso
  let qRecenti = sb.from('fv_video').select('metadati').neq('id', VID).not('metadati->>formato', 'is', null).order('creato_il', { ascending: false }).limit(4);
  qRecenti = v.canale_id ? qRecenti.eq('canale_id', v.canale_id) : qRecenti.is('canale_id', null);
  const formatiRecenti = ((await qRecenti).data || []).map((x) => x.metadati?.formato).filter(Boolean);
  const h = { log, agente, inizia, finisci, canale: CANALE, formatiRecenti, manuale: [...(man?.valore?.regole || []), ...(CANALE?.manuale || [])], salvaVideo: (campi) => sb.from('fv_video').update(campi).eq('id', VID) };
  console.log(`Produzione: ${v.titolo} (${VID}), fase ${v.fase}, budget ${limite.usd} $`);
  const giri = { ...(v.metadati?.giri || {}) };
  const contata = ['ricerca', 'copione', 'scene', 'voce', 'immagini_da_capo'].includes(v.fase); // le fasi che chiedi tu (correzioni, rimontaggi) non si contano
  if (contata) giri[v.fase] = (giri[v.fase] || 0) + 1;
  if (contata && giri[v.fase] > 3) {
    await fase('errore', { errore: `Supervisore: la fase “${v.fase}” non riesce a concludersi dopo 3 tentativi`, metadati: { ...(v.metadati || {}), ripresa: v.fase, giri: {} } });
    await notifica('Produzione bloccata', `“${v.titolo}”: la fase ${v.fase} non si conclude, serve un controllo`);
    ancora = true; return;
  }
  await sb.from('fv_video').update({ metadati: { ...(v.metadati || {}), giri } }).eq('id', VID);
  v.metadati = { ...(v.metadati || {}), giri };
  let ripresa = v.fase;
  ancora = true;
  try {
    // 0) progetto: scheda del video + foto di esempio + costo stimato → si ferma finché Sule non approva (costa pochi centesimi)
    if (v.fase === 'progetto') {
      await log('cervello', 'Preparo il progetto del video da farti approvare');
      const p = await agenteProgetto(h, v);
      const m = await misuraMateriale({ titolo: v.titolo, cerca: p.cerca });
      const esempi = [];
      for (const q of (p.cerca || []).slice(0, 4)) {
        try { for (const x of await cercaCommons(q, 2)) if (esempi.length < 8 && !esempi.some((e) => e.url === x.url)) esempi.push({ url: x.url, titolo: x.titolo, pagina: x.pagina }); } catch { /* si va avanti */ }
      }
      if (!m.ok && !m.incerto && v.automatico) {
        await fase('scartato', { errore: null, metadati: { ...(v.metadati || {}), scartato_perche: m.nota } });
        await sb.from('fv_idee').update({ stato: 'scartata', motivo: `Poche immagini vere: ${m.nota}${m.debole?.length ? ` (mancano: ${m.debole.join(', ')})` : ''}` }).eq('titolo', v.titolo);
        await log('cervello', `Storia scartata prima di spendere: ${m.nota}${m.debole?.length ? ` · mancano foto di ${m.debole.join(', ')}` : ''}. Passo alla prossima`, 'avviso');
        return;
      }
      const { data: bud } = await sb.from('fv_impostazioni').select('valore').eq('chiave', 'budget').maybeSingle();
      const progetto = { ...p, materiale: m.nota, materiale_ok: m.ok, esempi, costo_stimato: `circa ${String(COSTO_VIDEO).replace('.', ',')} $ di Claude + la voce ElevenLabs`, preparato_il: new Date().toISOString() };
      await fase('approvazione_progetto', { metadati: { ...(v.metadati || {}), progetto } });
      await log('cervello', `Progetto pronto: guardalo e approvalo prima che si spendano crediti (${m.nota})`, 'avviso');
      await notifica('Nuovo progetto da approvare 📋', `“${v.titolo}”: leggi la scheda e decidi se produrlo`);
      return;
    }

    // 1) ricerca e copione → si ferma per l'approvazione di Sule
    if (v.fase === 'ricerca' || v.fase === 'copione') {
      const dossier = v.fase === 'copione' && v.ricerca ? v.ricerca : await agenteRicercatore(h, v);
      ripresa = 'copione';
      controllaBudget('copione');
      await fase('copione');
      await agenteSceneggiatore(h, { ...v, ricerca: dossier }, dossier);
      if (!v.automatico) {
        await fase('approvazione_copione');
        await log('sceneggiatore', 'Copione pronto: tocca a te leggerlo e approvarlo', 'avviso');
        await log('sceneggiatore', `Spesa API di questo passaggio: ${costoStimato()} $`);
        await notifica('Copione pronto', `“${v.titolo}”: leggilo e approvalo`);
        return;
      }
      // produzione automatica: si prosegue senza fermarsi
      await log('cervello', 'Produzione automatica: copione pronto, passo alla regia');
      await fase('scene');
      ripresa = 'scene'; // se il regista sbaglia si riparte da qui, senza riscrivere (e ripagare) il copione
      v = (await sb.from('fv_video').select('*').eq('id', VID).single()).data;
    }

    // 2) montaggio di un piano già approvato: nessun agente, nessun costo API
    if (v.fase === 'montaggio' && v.piano?.length) {
      const scene = structuredClone(v.piano);
      const quanti = Number(process.env.PEZZI || 0);
      if (quanti > 1) { await preparaPezzi(v, scene, quanti); return; } // i server in parallelo fanno il resto
      await caricaMateriali();
      await agenteMontatore(v, scene, []);
      await fase('approvazione_finale');
      await log('montatore', 'Video pronto: tocca a te guardarlo e approvarlo', 'avviso');
      return;
    }

    // 3) correzione: si rifanno SOLO le scene segnate da Sule
    // 3a) revisione del controllo qualità su un video già montato: si rifanno solo le scene fuori regola, poi rimontaggio, Short e pacchetto
    if (v.fase === 'correzione' && v.piano?.length && v.metadati?.revisione) {
      await caricaMateriali();
      const scene = structuredClone(v.piano);
      const primaDifetti = difettiScene(scene).length;
      const cambiate = await controlloQualita(v, scene);
      if (primaDifetti && difettiScene(scene).length >= primaDifetti) {
        // niente di migliorato: non si rimonta lo stesso video (tempo perso), si torna com'era
        const { data: ora } = await sb.from('fv_video').select('metadati').eq('id', VID).single();
        const m = { ...(ora?.metadati || {}) }; delete m.revisione;
        await fase('approvazione_finale', { metadati: m });
        await log('controllo', 'Revisione non riuscita: nessuna scena migliorata, il video resta com\'era. Riprova più tardi', 'errore');
        return;
      }
      if (cambiate.length) { await salvaMateriali(v, scene); await agenteStoryboard(v, scene, cambiate); }
      const { data: ora } = await sb.from('fv_video').select('metadati').eq('id', VID).single();
      const m = { ...(ora?.metadati || {}) }; delete m.revisione; delete m.shorts; delete m.shorts_stato; // il pacchetto resta: i testi social si riusano
      await sb.from('fv_video').update({ piano: scene, metadati: m }).eq('id', VID);
      await fase('montaggio');
      await log('cervello', `Revisione: ${cambiate.length} scene migliorate, rimonto il video (poi Short e pacchetto nuovi). Spesa API: ${costoStimato()} $`);
      await preparaPezzi(v, scene, Math.max(2, Number(process.env.PEZZI || 4)));
      return;
    }
    if (v.fase === 'correzione' && v.piano?.length) {
      await caricaMateriali();
      const scene = structuredClone(v.piano);
      const orig = structuredClone(v.scene?.scene || v.scene || []);
      const daRifare = [], soloAnteprima = [], prima = {};
      scene.forEach((s, i) => {
        const r = s.rifare; delete s.rifare;
        if (r?.immagine) prima[i] = structuredClone(s);
        if (r?.immagine && orig[i]) {
          const tieni = { durata: s.durata, audio: s.audio, parole: s.parole, durataAudio: s.durataAudio, voce: s.voce };
          scene[i] = { ...orig[i], ...tieni, tipo: 'foto', nota: r.nota || '' };
          delete scene[i].src;
          daRifare.push(i);
        } else if (r) soloAnteprima.push(i);
        if (!r?.immagine) s._fissa = true;
      });
      await log('cervello', `Correzione: ${daRifare.length} scene da rifare, ${soloAnteprima.length} da aggiornare. Il resto resta com'è`);
      if (daRifare.length) await immagini(v, scene);
      // una correzione non deve mai peggiorare: se non c'è un'immagine migliore si tiene quella di prima
      const tenute = [];
      for (const i of daRifare) {
        const s = scene[i];
        if (s.tipo !== 'foto' || !s.src || s.dettaglio) { scene[i] = prima[i]; tenute.push(i + 1); }
      }
      if (tenute.length) await log('photo_editor', `Scena ${tenute.join(', ')}: non ho trovato un'immagine migliore di quella attuale, la lascio com'era. Prova con un'indicazione diversa`, 'avviso');
      scene.forEach((s) => { delete s._fissa; delete s.nota; });
      daRifare.push(...(await controlloQualita(v, scene)).filter((i) => !daRifare.includes(i)));
      await salvaMateriali(v, scene);
      await agenteStoryboard(v, scene, [...daRifare, ...soloAnteprima]);
      await sb.from('fv_video').update({ piano: scene }).eq('id', VID);
      await fase('approvazione_storyboard');
      await log('controllo', `Scene corrette: guarda lo storyboard e approva il montaggio. Spesa API: ${costoStimato()} $`, 'avviso');
      return;
    }

    // 4) produzione: regia (se serve), voce, immagini, storyboard → si ferma per l'approvazione di Sule
    if (v.fase === 'scene') {
      controllaBudget('regia');
      await agenteRegista(h, v);
      ripresa = 'voce';
      await fase('voce');
      v = (await sb.from('fv_video').select('*').eq('id', VID).single()).data;
    }
    const scene = structuredClone(v.scene?.scene || v.scene || []);
    if (!Array.isArray(scene) || !scene.length) { await fase('errore', { errore: 'Mancano le scene del Regista' }); return; }
    for (const d of ['voce', 'img']) if (existsSync(path.join(PUB, d))) rmSync(path.join(PUB, d), { recursive: true });
    await agenteVoce(v, scene);
    await immagini(v, scene);
    await controlloQualita(v, scene);
    await salvaMateriali(v, scene);
    await agenteStoryboard(v, scene);
    { // metadati riletti adesso: quelli di inizio giro non hanno i crediti delle foto appena scelte (prima venivano cancellati)
      const { data: ora } = await sb.from('fv_video').select('metadati').eq('id', VID).single();
      await sb.from('fv_video').update({ piano: scene, metadati: { ...(ora?.metadati || v.metadati || {}), spesa_ultimo_giro: costoStimato() } }).eq('id', VID);
    }
    if (v.automatico && Number(process.env.PEZZI || 0) > 1) {
      // produzione automatica: si monta subito (il montaggio non costa crediti)
      await fase('montaggio');
      await log('cervello', `Storyboard pronto, monto il video. Spesa API: ${costoStimato()} $`);
      await preparaPezzi(v, structuredClone(scene), Number(process.env.PEZZI));
      return;
    }
    await fase('approvazione_storyboard');
    await log('controllo', `Storyboard pronto: guarda le scene, segna quelle da correggere oppure approva il montaggio. Spesa API: ${costoStimato()} $`, 'avviso');
    await notifica('Storyboard pronto', `“${v.titolo}”: guarda le scene e approva il montaggio`);
  } catch (e) {
    console.error(e);
    const { data: att } = await sb.from('fv_agente_lavoro').select('agente').eq('video_id', VID).eq('stato', 'al_lavoro').limit(1);
    const chi = att?.[0]?.agente || 'regista';
    await agente(chi, { stato: 'errore', errore: String(e.message || e).slice(0, 400) });
    await log(chi, `${e.budget ? '' : 'Errore: '}${String(e.message || e).slice(0, 300)}`, 'errore');
    const { data: cur } = await sb.from('fv_video').select('metadati').eq('id', VID).single();
    await fase('errore', { errore: `${chi}: ${String(e.message || e).slice(0, 300)}`, metadati: { ...(cur?.metadati || {}), ripresa: e.crediti ? 'voce' : ripresa, budget: !!e.budget, crediti: !!e.crediti } });
    await notifica(e.crediti ? 'Crediti ElevenLabs finiti' : e.budget ? 'Budget del video superato' : 'Un agente si è fermato', `“${v.titolo}”: ${String(e.message || e).slice(0, 120)}`);
    process.exitCode = 1;
    // fermo per crediti o budget del singolo video: si passa alla storia dopo; errore vero: ci si ferma (niente spese a vuoto)
    ancora = !!(e.crediti || e.budget);
  } finally {
    await registraSpesa(`Giro ${ripresa}`).catch(() => {});
  }
}

// ---------- SHORT E REEL: dai momenti scelti dal Regista, video verticali 1080x1920 con il gancio fisso in alto ----------
// Usa voce, foto e grafiche già pronte del video lungo: nessun costo API, solo tempo di montaggio.
async function creaShort(id) {
  VID = id;
  const { data: v } = await sb.from('fv_video').select('*').eq('id', VID).single();
  if (!v?.piano?.length || !v.short?.length) throw new Error('Mancano lo storyboard o i momenti per gli Short');
  await sb.from('fv_video').update({ metadati: { ...(v.metadati || {}), shorts_stato: 'in_corso' } }).eq('id', VID);
  await log('montatore', `Creo ${v.short.length} Short/Reel verticali da “${v.titolo}”`);
  await caricaMateriali();
  const serveUrl = await bundle({ entryPoint: path.join(MOTORE, 'src/index.ts') });
  mkdirSync(OUT, { recursive: true });
  const fatti = [], files = [];
  for (const [k, sh] of v.short.entries()) {
    const n = k + 1, da = Math.max(1, Number(sh.da_scena) || 1), a = Math.min(v.piano.length, Number(sh.a_scena) || da);
    const scene = structuredClone(v.piano.slice(da - 1, a)).filter((s) => !['capitolo', 'intro'].includes(s.tipo));
    if (!scene.length) continue;
    for (const s of scene) {
      delete s.didascalia; // in alto c'è il gancio: la didascalia ci finirebbe sotto
      // video montati prima delle nuove regole: i cartelli senza senso diventano la frase del narratore
      if (s.tipo === 'citazione' && !s.virgolette && !sensato(s.testo)) {
        const narr = String(s.voce || '').split(/(?<=[.!?])\s+/)[0].split(/\s+/).slice(0, 10).join(' ').replace(/[,;:]$/, '');
        s.testo = testoSchermo(narr || s.testo);
      }
    }
    // nei Reel chi scorre decide in 1 secondo: i cartelli di solo testo diventano foto vere del video (mai doppie nello stesso Short)
    const foto = v.piano.map((x, j) => ({ x, j })).filter(({ x }) => x.tipo === 'foto' && (x.src || x.video));
    const usate = new Set(scene.filter((x) => x.tipo === 'foto').map((x) => x.fonteUrl || x.src));
    // la foto sostitutiva deve c'entrare con quello che dice il narratore (nomi, luoghi, oggetti in comune); a parità, la più vicina nel video
    const parole = (t) => new Set(String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]{4,}/g) || []);
    const prendi = (j) => {
      const voce = parole(v.piano[j]?.voce);
      const punti = (f) => { const d = parole(`${f.x.persona || ''} ${f.x.soggetto || ''} ${f.x.didascalia || ''} ${f.x.nome || ''} ${(f.x.cerca || []).join(' ')} ${f.x.voce || ''}`); let n = 0; voce.forEach((w) => d.has(w) && n++); return n * 30 - Math.abs(f.j - j); };
      return foto.filter((f) => !usate.has(f.x.fonteUrl || f.x.src)).sort((a, b) => punti(b) - punti(a))[0];
    };
    scene.forEach((x, k) => {
      const soloTesto = x.tipo === 'citazione' && !(x.autore && x.virgolette !== false);
      if (!(soloTesto || (k === 0 && x.tipo !== 'foto'))) return;
      const f = prendi(da - 1 + k); if (!f) return;
      for (const c of ['testo', 'autore', 'virgolette', 'riserva', 'regia', 'valore', 'etichetta', 'eventi', 'punti', 'testata', 'titolo']) delete x[c];
      Object.assign(x, { tipo: 'foto', ...Object.fromEntries(['src', 'video', 'primoPiano', 'piano', 'fuoco', 'fonteUrl'].filter((c) => f.x[c]).map((c) => [c, f.x[c]])), layout: 'pieno', movimento: k % 2 ? 'pan-dx' : 'zoom-in' });
      usate.add(f.x.fonteUrl || f.x.src);
    });
    // apertura: la prima immagine è quella che c'entra di più col gancio (chi scorre decide nel primo secondo)
    {
      const g = parole(`${sh.gancio} ${scene[0]?.voce || ''}`);
      const quanto = (x) => { const d = parole(`${x.persona || ''} ${x.soggetto || ''} ${x.didascalia || ''} ${x.nome || ''} ${(x.cerca || []).join(' ')}`); let n = 0; g.forEach((w) => d.has(w) && n++); return n; };
      const migliore = foto.map((f) => ({ f, n: quanto(f.x) })).sort((a, b) => b.n - a.n)[0];
      if (migliore && scene[0]?.tipo === 'foto' && migliore.n > quanto(scene[0]) && (migliore.f.x.fonteUrl || migliore.f.x.src) !== (scene[0].fonteUrl || scene[0].src)) {
        const vecchia = scene[0].fonteUrl || scene[0].src;
        Object.assign(scene[0], Object.fromEntries(['src', 'video', 'primoPiano', 'piano', 'fuoco', 'fonteUrl', 'persona', 'soggetto'].map((c) => [c, migliore.f.x[c]])), { layout: 'pieno', movimento: 'zoom-in' });
        usate.delete(vecchia); usate.add(migliore.f.x.fonteUrl || migliore.f.x.src);
      }
    }
    // la stessa immagine due volte nello stesso Short: la seconda diventa un'altra foto del video
    const viste = new Set();
    scene.forEach((x, k) => {
      if (x.tipo !== 'foto' || !x.src) return;
      const u = x.fonteUrl || x.src;
      if (viste.has(u)) { const f = prendi(da - 1 + k); if (f) { Object.assign(x, { src: f.x.src, video: f.x.video, primoPiano: f.x.primoPiano, piano: f.x.piano, fonteUrl: f.x.fonteUrl }); usate.add(f.x.fonteUrl || f.x.src); } }
      viste.add(x.fonteUrl || x.src);
    });
    sfondiContesto(scene);
    const video = { titolo: v.titolo, formato: 'verticale', gancio: testoSchermo(sh.gancio), scene, musiche: scegliMusiche(scene, 30) };
    const comp = await selectComposition({ serveUrl, id: 'Short', inputProps: { video } });
    const hd = path.join(OUT, `short-${n}.mp4`), tel = path.join(OUT, `short-${n}-telefono.mp4`), img = path.join(OUT, `short-${n}.jpg`);
    let ultimo = 0;
    await renderMedia({
      composition: comp, serveUrl, inputProps: { video }, codec: 'h264', crf: 20, outputLocation: hd,
      onProgress: ({ progress }) => { const p = Math.round(progress * 100); if (p - ultimo >= 34) { ultimo = p; log('montatore', `Short ${n}: ${p}%`); } },
    });
    ffmpeg('-i', hd, '-vf', 'scale=720:-2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '27', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', tel);
    ffmpeg('-ss', '2', '-i', hd, '-frames:v', '1', '-vf', 'scale=360:-2', '-q:v', '4', img);
    const secondi = comp.durationInFrames / comp.fps;
    fatti.push({ n, gancio: video.gancio, durata: minuti(secondi), video: await carica(`short/short-${n}.mp4`, tel, 'video/mp4'), poster: await carica(`short/short-${n}.jpg`, img, 'image/jpeg') });
    files.push(hd);
    await log('montatore', `Short ${n} pronto: ${minuti(secondi)}`, 'ok');
  }
  if (process.env.GH_TOKEN && process.env.GITHUB_REPOSITORY && files.length) {
    const tag = `short-${VID.slice(0, 8)}-${Date.now().toString(36)}`;
    execFileSync('gh', ['release', 'create', tag, ...files, '--title', `Short · ${v.titolo}`, '--notes', `Short e Reel verticali di ${VID}`, '--prerelease'], { stdio: 'inherit' });
    fatti.forEach((x) => { x.hd = `https://github.com/${process.env.GITHUB_REPOSITORY}/releases/download/${tag}/short-${x.n}.mp4`; });
  }
  const { data: cur } = await sb.from('fv_video').select('metadati').eq('id', VID).single();
  await sb.from('fv_video').update({ metadati: { ...(cur?.metadati || {}), shorts: fatti, shorts_stato: 'fatto' } }).eq('id', VID);
  try { await agenteCopertine(v); }
  catch (e) { await log('grafico', `Copertine non riuscite: ${String(e.message || e).slice(0, 200)}`, 'avviso'); }
  try { await creaPacchetto(VID); }
  catch (e) { await log('montatore', `Pacchetto social non riuscito: ${String(e.message || e).slice(0, 200)}`, 'avviso'); }
  await notifica('Pacchetto pronto 📦', `“${v.titolo}”: video, Short e testi per YouTube, TikTok e Instagram nell'Archivio`, 'archivio');
}

// ---------- AGENTE GRAFICO: copertine YouTube e post Instagram studiati, non "fatti per fare" ----------
// 1) il grafico (Claude, guarda le foto vere del video) progetta 3 copertine YouTube, la copertina Instagram e un carosello
// 2) le persone e gli oggetti scelti si scontornano (modello per persone + solo la figura principale)
// 3) il motore grafico compone (caratteri da miniatura, contorni, luci, sfondo scurito)
// 4) un secondo sguardo giudica le copertine anche in piccolo (168 px, come su YouTube) e le mette in ordine
async function agenteCopertine(v) {
  if (!process.env.ANTHROPIC_API_KEY) return;
  await log('grafico', 'Progetto copertine YouTube e post Instagram');
  // foto candidate: prima le persone (una o due foto per persona), poi prodotti e luoghi; mai più di 16
  const foto = v.piano.map((s, i) => ({ s, i })).filter(({ s }) => s.tipo === 'foto' && s.src && existsSync(path.join(PUB, s.src)));
  const perPersona = new Map(); const scelte = [];
  for (const f of foto) if (f.s.persona) { const n = perPersona.get(f.s.persona) || 0; if (n < 2) { scelte.push(f); perPersona.set(f.s.persona, n + 1); } }
  for (const f of foto) if (!f.s.persona && scelte.length < 16) scelte.push(f);
  if (scelte.length < 3) { await log('grafico', 'Troppe poche foto vere per una copertina studiata', 'avviso'); return; }
  const dir = path.join(PUB, 'cop', VID.slice(0, 8)); mkdirSync(dir, { recursive: true }); mkdirSync(path.join(OUT, 'cop'), { recursive: true });
  const content = [{ type: 'text', text: `Sei il grafico di "BOOM! IL SUCCESSO", canale YouTube italiano di documentari su aziende e imprenditori. Video: “${v.titolo}”.
Titolo YouTube: “${v.metadati?.youtube?.titolo || v.titolo}”. Momenti forti: ${(v.short || []).map((x) => `«${x.gancio}»`).join(' ')}
Ti mostro le foto vere del video, numerate. Progetta copertine da professionista, studiate per far cliccare (curiosità, conflitto, cifra, mistero) ma SEMPRE vere rispetto al video.
REGOLE TESTO (le più importanti):
- Il testo è UNA FRASE ITALIANA VERA E COMPLETA, con senso compiuto, che si capisce da sola anche da chi non conosce la storia: chi la legge deve capire DI CHI si parla (nomina il marchio o la persona, se la faccia non basta) e PERCHÉ è sorprendente.
- 4-8 parole in tutto, divise in 2 o 3 righe che vanno a capo nei punti naturali della frase (mai spezzare un nome o un numero dalla sua parola); ogni riga massimo 16 caratteri.
- UNA riga evidenziata: la parte che fa cliccare (una cifra, un rifiuto, un tradimento, un nemico).
- Curiosità vera, non mistero vuoto: il fatto deve essere chiaro, la curiosità è sul "come" o sul "perché".
- VIETATO: frasi tronche o criptiche ("6 anni dopo firmò con chi?", "prima del saluto le scarpe"), giochi di parole oscuri, ripetere il titolo del video, punti esclamativi, maiuscole inutili.
- Esempi BUONI: "FORD VOLEVA / COMPRARE FERRARI" · "ENZO DISSE NO / A 18 MILIONI" · "DUE FRATELLI / DIVISERO UNA CITTÀ" · "PUMA TRADÌ / IL PATTO SU PELÉ".
- Riga piccola "sopra" facoltativa: anno e luogo o il nome della persona in foto (massimo 28 caratteri).
- Prima di rispondere rileggi ogni frase come se non sapessi niente della storia: se non si capisce, riscrivila.
REGOLE IMMAGINI: soggetti = persone vere riconoscibili (o il prodotto simbolo), da scontornare. Scegli foto dove la persona è grande e SEPARATA dagli altri; "box" = riquadro della sola persona dalla testa alla vita, in frazioni 0-1 [x1,y1,x2,y2] dell'immagine. Per un oggetto (auto, prodotto) usa tipo "oggetto" e box intero [0,0,1,1] se occupa la foto. Lo sfondo è un'altra foto d'atmosfera (luogo, gara, fabbrica), mai la stessa del soggetto. "vs": true solo con due rivali (due soggetti, uno a sx e uno a dx).
Accento: "oro", "rosso" o "blu", coerente con il marchio e l'emozione. Le 3 copertine YouTube devono essere DIVERSE tra loro (idea, soggetto, testo).
Instagram: una copertina verticale (stesse regole di testo, con "sotto": una frase chiara di 8-14 parole che incuriosisce) e un carosello di 4 slide che racconta la storia in breve (ogni slide: righe 2 brevi, "sotto" con il fatto, "sfondo" una foto diversa; l'ultima invita a guardare il documentario completo su YouTube). Più la didascalia Instagram del carosello (3-4 frasi + domanda + 8 hashtag).
Rispondi SOLO con \`\`\`json {"youtube":[{"righe":[{"t":"","evidenzia":false}],"sopra":"","accento":"oro","vs":false,"sfondo":0,"soggetti":[{"img":0,"box":[0,0,1,1],"tipo":"persona","lato":"dx"}]}],"instagram":{"righe":[],"sopra":"","sotto":"","accento":"oro","vs":false,"sfondo":0,"soggetti":[]},"carosello":[{"righe":[],"sotto":"","sfondo":0}],"didascalia":""}` }];
  for (const [k, f] of scelte.entries()) {
    const mini = path.join(OUT, 'cop', `m${k}.jpg`);
    try { ffmpeg('-i', path.join(PUB, f.s.src), '-vf', 'scale=420:-2', '-q:v', '5', mini); } catch { continue; }
    content.push({ type: 'text', text: `Foto ${k}: ${f.s.persona ? `persona: ${f.s.persona}. ` : ''}${String(f.s.soggetto || f.s.didascalia || '').slice(0, 90)}` });
    content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: readFileSync(mini).toString('base64') } });
  }
  const prog = estraiJSON(await chiedi({ model: MODELLI.lavora, max_tokens: 4000, content }));
  // scontorni: ogni soggetto richiesto, una volta sola
  const lavori = [], mappa = new Map();
  const soggetto = (x) => {
    const f = scelte[x.img]; if (!f) return null;
    const box = Array.isArray(x.box) && x.box.length === 4 ? x.box.map(Number) : null;
    const chiave = `${x.img}-${(box || []).join(',')}-${x.tipo}`;
    if (!mappa.has(chiave)) { const out = path.join(dir, `s${mappa.size}.png`); mappa.set(chiave, out); lavori.push([path.join(PUB, f.s.src), out, box, x.tipo === 'oggetto' ? 'oggetto' : 'persona']); }
    return { src: path.relative(PUB, mappa.get(chiave)), lato: x.lato === 'sx' ? 'sx' : x.lato === 'centro' ? 'centro' : 'dx' };
  };
  const sfondo = (n) => (scelte[n] ? scelte[n].s.src : scelte[0].s.src);
  const props = (c, formato) => ({ formato, sfondo: sfondo(c.sfondo), righe: (c.righe || []).slice(0, 3).map((r) => ({ t: String(r.t || '').slice(0, 22), evidenzia: !!r.evidenzia })).filter((r) => r.t),
    sopra: c.sopra ? String(c.sopra).slice(0, 30) : undefined, sotto: c.sotto ? String(c.sotto).slice(0, 110) : undefined, accento: ['oro', 'rosso', 'blu'].includes(c.accento) ? c.accento : 'oro',
    vs: !!c.vs && (c.soggetti || []).length === 2, soggetti: (c.soggetti || []).slice(0, 2).map(soggetto).filter(Boolean), marchio: formato === 'ig' });
  const yt = (prog.youtube || []).slice(0, 3).map((c) => props(c, 'yt'));
  const ig = prog.instagram ? props(prog.instagram, 'ig') : null;
  const car = (prog.carosello || []).slice(0, 4).map((c, k) => ({ ...props({ ...c, soggetti: [] }, 'ig'), numero: `${k + 2}/${(prog.carosello || []).slice(0, 4).length + 1}` }));
  if (lavori.length) {
    const lista = path.join(OUT, 'cop', 'ritagli.json'); writeFileSync(lista, JSON.stringify(lavori));
    const ris = JSON.parse(execFileSync(process.env.PYTHON_FB || path.join(process.env.HOME || '', 'venv-fb/bin/python'), [path.join(QUI, 'scontorna.py'), '--ritaglio', lista], { maxBuffer: 1 << 24 }).toString().trim().split('\n').pop());
    // un soggetto che non si scontorna bene si toglie dalla copertina (meglio niente che un ritaglio brutto)
    const ok = (sg) => (ris[path.join(PUB, sg.src)] || 0) > 0.05;
    for (const p of [...yt, ig].filter(Boolean)) { p.soggetti = p.soggetti.filter(ok); if (p.soggetti.length < 2) p.vs = false; }
  }
  // composizione
  const serveUrl = await bundle({ entryPoint: path.join(MOTORE, 'src/index.ts') });
  const scatta = async (id, inputProps, file) => {
    const comp = await selectComposition({ serveUrl, id, inputProps });
    await renderStill({ composition: comp, serveUrl, inputProps, output: file, imageFormat: 'jpeg', jpegQuality: 92 });
    return file;
  };
  const fileYt = [];
  for (const [k, p] of yt.entries()) if (p.righe.length && (p.soggetti.length || p.sfondo)) fileYt.push({ p, file: await scatta('CopertinaYT', p, path.join(OUT, 'cop', `yt-${k + 1}.jpg`)) });
  // secondo sguardo: le copertine come le vede chi scorre YouTube (anche piccole) — voto e ordine
  let giudizio = [];
  if (fileYt.length) {
    const c2 = [{ type: 'text', text: `Sei il direttore creativo. Giudica queste ${fileYt.length} copertine YouTube per il video “${v.titolo}”. Per ognuna vedi la versione grande e quella piccola (come appare nel telefono). Voto 1-10 su: la frase ha senso compiuto e si capisce senza conoscere la storia, si legge in piccolo, fa venire voglia di cliccare, testo e persone non si coprono, ritaglio pulito (niente aloni, pezzi di altre persone, teste tagliate), coerenza con la storia. Una frase criptica o tronca vale al massimo 4. Rispondi SOLO con \`\`\`json [{"n":1,"voto":0,"problema":"breve, o vuoto"}]` }];
    for (const [k, f] of fileYt.entries()) {
      const g = path.join(OUT, 'cop', `g${k}.jpg`), pic = path.join(OUT, 'cop', `p${k}.jpg`);
      ffmpeg('-i', f.file, '-vf', 'scale=640:-2', '-q:v', '4', g); ffmpeg('-i', f.file, '-vf', 'scale=168:-2', '-q:v', '3', pic);
      c2.push({ type: 'text', text: `Copertina ${k + 1}:` });
      c2.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: readFileSync(g).toString('base64') } });
      c2.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: readFileSync(pic).toString('base64') } });
    }
    try { giudizio = estraiJSON(await chiedi({ model: MODELLI.lavora, max_tokens: 800, content: c2 })); } catch { giudizio = []; }
  }
  const voto = (k) => Number((Array.isArray(giudizio) ? giudizio : []).find((x) => Number(x.n) === k + 1)?.voto) || 0;
  const problema = (k) => String((Array.isArray(giudizio) ? giudizio : []).find((x) => Number(x.n) === k + 1)?.problema || '');
  const youtube = [];
  for (const [k, f] of fileYt.entries()) youtube.push({ url: await carica(`copertine/yt-${k + 1}.jpg`, f.file, 'image/jpeg'), testo: f.p.righe.map((r) => r.t).join(' '), voto: voto(k), problema: problema(k) });
  youtube.sort((a, b) => b.voto - a.voto);
  const instagram = { copertina: null, carosello: [], didascalia: String(prog.didascalia || '') };
  if (ig?.righe.length) instagram.copertina = await carica('copertine/ig-1.jpg', await scatta('CopertinaIG', ig, path.join(OUT, 'cop', 'ig-1.jpg')), 'image/jpeg');
  for (const [k, p] of car.entries()) if (p.righe.length) instagram.carosello.push(await carica(`copertine/ig-${k + 2}.jpg`, await scatta('CopertinaIG', p, path.join(OUT, 'cop', `ig-${k + 2}.jpg`)), 'image/jpeg'));
  // copia in alta qualità anche su GitHub: link diretti che si scaricano bene dal telefono
  let hd = {};
  try {
    const tag = `copertine-${VID.slice(0, 8)}-${Date.now().toString(36)}`;
    const files = readdirSync(path.join(OUT, 'cop')).filter((f) => /^(yt|ig)-\d+\.jpg$/.test(f)).map((f) => path.join(OUT, 'cop', f));
    execFileSync('gh', ['release', 'create', tag, ...files, '--title', `Copertine · ${v.titolo}`, '--notes', 'Copertine YouTube e post Instagram del Grafico', '--prerelease'], { stdio: 'inherit' });
    const base = `https://github.com/${process.env.GITHUB_REPOSITORY || 'Digi-Menu-app/FB.VID'}/releases/download/${tag}/`;
    hd = Object.fromEntries(files.map((f) => [path.basename(f), base + path.basename(f)]));
  } catch (e) { console.log('Copertine su GitHub non riuscite:', e.message); }
  youtube.forEach((c) => { const n = c.url.split('/').pop(); if (hd[n]) c.hd = hd[n]; });
  instagram.hd = [instagram.copertina, ...instagram.carosello].filter(Boolean).map((u) => hd[u.split('/').pop()] || null);
  const { data: ora } = await sb.from('fv_video').select('metadati').eq('id', VID).single();
  await sb.from('fv_video').update({ metadati: { ...(ora?.metadati || {}), copertine: { youtube, instagram } } }).eq('id', VID);
  await log('grafico', `Copertine pronte: ${youtube.length} per YouTube (la migliore ha ${youtube[0]?.voto || '?'}/10), ${instagram.carosello.length + (instagram.copertina ? 1 : 0)} immagini per Instagram`, 'ok');
  if (youtube[0] && youtube[0].voto > 0 && youtube[0].voto < 6) await log('grafico', `Copertine sotto la sufficienza: ${youtube[0].problema}. Meglio guardarle prima di pubblicare`, 'avviso');
}

// ---------- PACCHETTO DI PUBBLICAZIONE: per ogni posto (YouTube, Shorts, TikTok, Instagram) file + testi pronti da copiare ----------
// crediti delle foto: dal registro del Photo Editor, oppure ricostruiti dallo storyboard (le fonti restano sempre nelle scene)
function creditiDaPiano(piano) {
  const visti = new Set(), righe = [];
  for (const s of piano || []) {
    const u = s.fonteUrl; if (!u || visti.has(u)) continue; visti.add(u);
    if (/wikimedia\.org/.test(u)) {
      const nome = decodeURIComponent(u.split(/[?#]/)[0].split('/').pop() || '').replace(/^\d+px-/, '');
      righe.push(`Wikimedia Commons${s.autore ? ' — ' + s.autore : ''}: https://commons.wikimedia.org/wiki/File:${encodeURIComponent(nome.replace(/ /g, '_'))}`);
    } else if (/pixabay/.test(u)) righe.push('Pixabay (Pixabay Content License)');
    else { try { righe.push(new URL(u).hostname.replace(/^www\./, '')); } catch { /* niente */ } }
  }
  return [...new Set(righe)];
}
const AVVISO_AI = 'Nota: la voce narrante è generata con sintesi vocale (ElevenLabs) e il video è montato con strumenti automatici; i fatti sono verificati sulle fonti. Alcune immagini sono ricostruzioni grafiche, indicate come tali.';
function descrizioneCompleta(base, crediti) {
  const testa = `${String(base || '').trim()}\n\n${AVVISO_AI}\n\nFonti delle immagini:\n`;
  const righe = []; let lung = testa.length;
  for (const r of crediti) { if (lung + r.length + 60 > 4900) { righe.push(`…e altre ${crediti.length - righe.length} immagini da Wikimedia Commons e Pixabay (licenze libere).`); break; } righe.push(r); lung += r.length + 1; }
  return testa + (righe.length ? righe.join('\n') : 'Wikimedia Commons, Pixabay (licenze libere)');
}
async function creaPacchetto(id) {
  VID = id;
  const { data: v } = await sb.from('fv_video').select('*').eq('id', VID).single();
  let yt = v.metadati?.youtube; if (typeof yt === 'string') { try { yt = JSON.parse(yt); } catch { yt = {}; } }
  yt = yt || {};
  const reg = String(v.metadati?.crediti_immagini || '').split('\n').filter(Boolean).map((r) => r.replace(/^Scena \d+: /, ''));
  const crediti = [...new Set(reg.length ? reg : creditiDaPiano(v.piano))];
  const shorts = v.metadati?.shorts || [];
  const pezzi = (v.short || []).map((sh, k) => {
    const da = Math.max(1, Number(sh.da_scena) || 1), a = Math.min((v.piano || []).length, Number(sh.a_scena) || da);
    return { n: k + 1, gancio: sh.gancio, testo: (v.piano || []).slice(da - 1, a).map((s) => s.voce).filter(Boolean).join(' ').slice(0, 1200) };
  }).filter((x) => shorts.some((s) => s.n === x.n));
  let social = [];
  const vecchi = (v.metadati?.pacchetto?.shorts || []).filter((x) => x.tiktok && x.instagram);
  if (pezzi.length && pezzi.every((p) => vecchi.some((x) => x.n === p.n && x.gancio === p.gancio))) social = vecchi.map(({ n, youtube_titolo, youtube_descrizione, tiktok, instagram }) => ({ n, youtube_titolo, youtube_descrizione, tiktok, instagram }));
  else if (pezzi.length) {
    const r = estraiJSON(await chiedi({ model: MODELLI.lavora, max_tokens: 3000, content: [{ type: 'text', text: `Sei il social media manager del canale YouTube italiano "BOOM! IL SUCCESSO" (documentari su aziende, brand e imprenditori).
Video lungo: “${yt.titolo || v.titolo}”.
Per ognuno di questi Short verticali scrivi i testi da pubblicare, in italiano, pronti da copiare. Solo fatti presenti nel testo, niente promesse esagerate, niente emoji in eccesso (al massimo 2).
${pezzi.map((p) => `SHORT ${p.n} — gancio a schermo: «${p.gancio}»\nCosa dice il narratore: ${p.testo}`).join('\n\n')}

Per ogni Short:
- youtube_titolo: max 70 caratteri, curioso, finisce con #shorts
- youtube_descrizione: 2 frasi + "Il documentario completo è sul canale." + 3 hashtag
- tiktok: didascalia di 1-2 frasi che invita a guardare fino alla fine + 5 hashtag (misto italiani e di nicchia)
- instagram: didascalia di 2-3 frasi con una domanda finale per i commenti + riga vuota + 8 hashtag
Rispondi SOLO con \`\`\`json [{"n": 1, "youtube_titolo": "", "youtube_descrizione": "", "tiktok": "", "instagram": ""}]` }] }));
    social = Array.isArray(r) ? r : [];
  }
  const copertine = (await sb.from('fv_video').select('metadati').eq('id', VID).single()).data?.metadati?.copertine || null;
  const pacchetto = {
    copertine,
    youtube: { titolo: yt.titolo || v.titolo, descrizione: descrizioneCompleta(yt.descrizione, crediti), tag: (yt.tag || []).join(', '), video: v.output?.['Video completo HD (per YouTube)'] || null },
    shorts: shorts.map((s) => ({ ...s, ...(social.find((x) => Number(x.n) === s.n) || {}) })),
    creato_il: new Date().toISOString(),
  };
  const { data: cur } = await sb.from('fv_video').select('metadati').eq('id', VID).single();
  await sb.from('fv_video').update({ metadati: { ...(cur?.metadati || {}), pacchetto, ...(reg.length ? {} : { crediti_immagini: crediti.join('\n') }) } }).eq('id', VID);
  await log('montatore', `Pacchetto pronto: YouTube + ${pacchetto.shorts.length} Short con testi per Shorts, TikTok e Instagram`, 'ok');
  await registraSpesa('Pacchetto social').catch(() => {});
}
async function lavoroPacchetto() {
  try { await creaPacchetto(ARG1); }
  catch (e) { console.error(e); await log('montatore', `Pacchetto non riuscito: ${String(e.message || e).slice(0, 300)}`, 'errore'); process.exitCode = 1; }
}
async function lavoroShort() {
  try { await creaShort(ARG1); }
  catch (e) {
    console.error(e);
    await log('montatore', `Short non riusciti: ${String(e.message || e).slice(0, 300)}`, 'errore');
    const { data: cur } = await sb.from('fv_video').select('metadati').eq('id', ARG1).single();
    await sb.from('fv_video').update({ metadati: { ...(cur?.metadati || {}), shorts_stato: 'errore' } }).eq('id', ARG1);
    process.exitCode = 1;
  }
}

// controllo del materiale su tutte le idee in lista (nessun costo API Claude)
async function verificaIdee(soloMisura = false) {
  // ricontrollo severo di tutte le storie in attesa: per ognuna 6 termini precisi (marchio, fondatore, prodotto, sede, pubblicità, evento)
  // scritti dal modello rapido (frazioni di centesimo), poi si contano le foto vere su Commons (gratis)
  let { data: idee } = await sb.from('fv_idee').select('*').in('stato', soloMisura ? ['proposta', 'approvata', 'fatta'] : ['proposta', 'approvata']);
  for (const x of idee || []) {
    let cerca = [];
    try {
      const domanda = (modello) => chiedi({ model: modello, max_tokens: 300, content: `Storia per un documentario: “${x.titolo}”. ${x.descrizione || ''}\nScrivi 6 termini di ricerca per Wikimedia Commons, CORTI (1-3 parole, come i titoli delle categorie di Commons): il marchio, il fondatore o protagonista, il prodotto più famoso, la sede o fabbrica, un oggetto d'epoca, l'evento chiave. Esempi buoni: "Enzo Ferrari", "Ferrari 250 GTO", "Maranello", "24 Hours of Le Mans 1966". Niente frasi lunghe. Rispondi SOLO con \`\`\`json ["...", "..."]` });
      let r; try { r = estraiJSON(await domanda(MODELLI.rapido)); } catch { r = estraiJSON(await domanda(MODELLI.lavora)); } // se il rapido non risponde, il migliore
      if (Array.isArray(r)) cerca = r.map(String).slice(0, 6);
    } catch (e) { console.log('Termini non disponibili:', e.message); }
    const m = await misuraMateriale({ ...x, cerca });
    const pulito = String(x.motivo || '').split(' · ').filter((p) => !/^(Materiale verificato|Materiale scarso|Scartata)/.test(p)).join(' · ');
    console.log(`${m.ok ? 'OK ' : 'NO '} ${x.titolo} → ${m.nota}${m.debole.length ? ' · deboli: ' + m.debole.join(', ') : ''}`);
    console.log(`MISURA ${x.titolo.slice(0, 30)} | ${JSON.stringify(m.dettaglio || [])}`);
    if (m.incerto || soloMisura) continue;
    if (m.ok) await sb.from('fv_idee').update({ motivo: `${pulito} · ${m.nota} (controllo severo)`.replace(/^ · /, '') }).eq('id', x.id);
    else {
      await sb.from('fv_idee').update({ stato: 'scartata', motivo: `${pulito} · Scartata: poche foto vere (${m.nota}${m.debole.length ? `; mancano: ${m.debole.join(', ')}` : ''})`.replace(/^ · /, '') }).eq('id', x.id);
      await sb.from('fv_registro').insert({ agente: 'cervello', livello: 'avviso', messaggio: `“${x.titolo}” scartata: poche foto vere (${m.nota})${m.debole.length ? ` · mancano ${m.debole.join(', ')}` : ''}` });
    }
  }
  await registraSpesa('Ricontrollo storie').catch(() => {});
}

const [, , MODO, ARG1, ARG2] = process.argv;
async function lavoroPezzi() {
  VID = readFileSync(path.join(PROGETTO, 'video-id.txt'), 'utf8').trim();
  const { data: v } = await sb.from('fv_video').select('*').eq('id', VID).single();
  try {
    if (MODO === 'pezzo') await montaPezzo(Number(ARG1), Number(ARG2));
    else await unisciPezzi(v, Number(ARG1));
  } catch (e) {
    console.error(e);
    await agente('montatore', { stato: 'errore', errore: String(e.message || e).slice(0, 400) });
    await log('montatore', `Errore: ${String(e.message || e).slice(0, 300)}`, 'errore');
    await fase('errore', { errore: `montatore: ${String(e.message || e).slice(0, 300)}`, metadati: { ...(v?.metadati || {}), ripresa: 'montaggio' } });
    process.exitCode = 1;
  }
}
async function lineaMontaggio() {
  try { await preparaProgetto(ARG1); }
  catch (e) {
    await log('montatore', `Errore: ${String(e.message || e).slice(0, 300)}`, 'errore');
    await fase('errore', { errore: `montatore: ${String(e.message || e).slice(0, 300)}` });
    process.exitCode = 1;
  }
}
if (MODO === 'pezzo' || MODO === 'unisci') lavoroPezzi().then(() => MODO === 'unisci' && avvia('produzione.yml'));
else if (MODO === 'prepara') lineaMontaggio();
else if (MODO === 'short') lavoroShort();
else if (MODO === 'pacchetto') lavoroPacchetto();
else if (MODO === 'copertine') (async () => {
  try {
    VID = ARG1;
    const { data: v } = await sb.from('fv_video').select('*').eq('id', VID).single();
    await caricaMateriali();
    await agenteCopertine(v);
    await creaPacchetto(VID);
    await registraSpesa('Copertine').catch(() => {});
  } catch (e) { console.error(e); await log('grafico', `Copertine non riuscite: ${String(e.message || e).slice(0, 300)}`, 'errore'); process.exitCode = 1; }
})();
else if (MODO === 'taratura') verificaIdee(true).catch((e) => { console.error(e); process.exitCode = 1; });
else if (MODO === 'verifica-idee') verificaIdee().catch((e) => { console.error(e); process.exitCode = 1; });
else main().then(async () => { if (ancora) { const ok = await avvia('produzione.yml'); console.log(ok ? 'Prossimo giro avviato' : 'Prossimo giro: aspetto il giro programmato'); } });
