// FB.VID — agenti di produzione: Voce → Archivista → Montatore.
// Gira su GitHub Actions. Prende la prima produzione in fase "voce" e la porta fino a "approvazione_finale",
// aggiornando in tempo reale fv_agente_lavoro e fv_registro (la Sala di controllo li mostra dal vivo).
//
// Segreti richiesti (GitHub → Settings → Secrets): SUPABASE_SERVICE_KEY, ELEVENLABS_API_KEY, PIXABAY_API_KEY.
// Variabili fornite da GitHub: GITHUB_REPOSITORY, GH_TOKEN (per le release con i video finali).

import { createClient } from '@supabase/supabase-js';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const QUI = path.dirname(fileURLToPath(import.meta.url));
const MOTORE = path.resolve(QUI, '..');
const PUB = path.join(MOTORE, 'public');
const OUT = path.join(MOTORE, 'out');
const UA = 'FB.VID/1.0 (https://github.com/Digi-Menu-app/FB.VID)';

const need = (k) => { const v = process.env[k]; if (!v) throw new Error(`Manca il segreto ${k}`); return v; };
const sb = createClient(process.env.SUPABASE_URL || 'https://pwtevmagvvasteqtdpce.supabase.co', need('SUPABASE_SERVICE_KEY'), { auth: { persistSession: false } });

// ---------- strumenti comuni ----------
let VID = null;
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
  const voiceId = imp?.valore?.voice_id;
  if (!voiceId) throw new Error('Manca il Voice ID nelle impostazioni');
  mkdirSync(path.join(PUB, 'voce'), { recursive: true });
  const conVoce = scene.filter((s) => s.voce?.trim());
  await log('voce', `Registro ${conVoce.length} parti di narrazione`);
  const trascrizione = [];
  let fatto = 0, totale = 0;
  for (const [i, s] of scene.entries()) {
    if (!s.voce?.trim()) continue;
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': need('ELEVENLABS_API_KEY'), 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: s.voce, model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true } }),
    });
    if (!r.ok) throw new Error(`ElevenLabs ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const j = await r.json();
    const nome = `voce/s${String(i + 1).padStart(2, '0')}.mp3`;
    const file = path.join(PUB, nome);
    writeFileSync(file, Buffer.from(j.audio_base64, 'base64'));
    // parole con il loro istante di inizio (per i sottotitoli parola per parola)
    const al = j.alignment || j.normalized_alignment;
    const parole = []; let w = '', t0 = null;
    al.characters.forEach((ch, k) => {
      if (/\s/.test(ch)) { if (w) parole.push({ w, t: +t0.toFixed(3) }); w = ''; t0 = null; }
      else { if (t0 === null) t0 = al.character_start_times_seconds[k]; w += ch; }
    });
    if (w) parole.push({ w, t: +t0.toFixed(3) });
    const dur = durataAudio(file);
    totale += dur;
    s.audio = nome;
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
  await log('voce', `Voce pronta: ${minuti(totale)}`, 'ok');
}

// ---------- AGENTE ARCHIVISTA: Wikimedia Commons, poi Pixabay ----------
// Regola da videomaker professionisti: meglio nessuna immagine che un'immagine sbagliata.
const GENERICHE = new Set(['photo', 'foto', 'image', 'immagine', 'hills', 'colline', 'city', 'citta', 'old', 'vecchia', 'view', 'vista', 'storica', 'historic', 'with', 'della', 'delle', 'degli', 'from', 'panorama', 'paesaggio', 'landscape', 'oggi', 'today']);
const parole = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !GENERICHE.has(w));
const pertinente = (query, testo) => {
  const q = parole(query); if (!q.length) return true;
  const t = parole(testo).join(' ');
  const ok = q.filter((w) => t.includes(w.slice(0, Math.max(4, w.length - 2)))).length; // tollera piemonte/piemontese, nocciola/nocciole
  return ok === q.length; // tutte le parole importanti devono comparire ("alba" da sola può voler dire aurora)
};
const diagnosi = [];
async function cercaWikimedia(q) {
  const api = (par) => { const u = new URL('https://commons.wikimedia.org/w/api.php'); Object.entries({ format: 'json', formatversion: '2', ...par }).forEach(([k, v]) => u.searchParams.set(k, v)); return fetch(u, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA, Accept: 'application/json' } }); };
  let r1, j1;
  for (let t = 0; t < 4; t++) { // la ricerca di Wikimedia a volte è "troppo occupata": riprova con calma
    r1 = await api({ action: 'query', list: 'search', srsearch: q, srnamespace: '6', srlimit: '12' });
    if (!r1.ok) { diagnosi.push(`Wikimedia ${r1.status} per “${q}”`); return null; }
    j1 = await r1.json();
    if (!/too-busy/.test(j1.error?.code || '')) break;
    await new Promise((ok) => setTimeout(ok, 2500 * (t + 1)));
  }
  const titoli = (j1.query?.search || []).map((x) => x.title).filter((t) => /\.(jpe?g|png|webp|tiff?)$/i.test(t));
  if (!titoli.length) { diagnosi.push(`Wikimedia: 0 file per “${q}” (${JSON.stringify(j1).slice(0, 90)})`); return null; }
  const r2 = await api({ action: 'query', titles: titoli.join('|'), prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '1920' });
  if (!r2.ok) { diagnosi.push(`Wikimedia ${r2.status} (dettagli) per “${q}”`); return null; }
  const pagine = (await r2.json()).query?.pages || [];
  const pulisci = (x) => String(x?.value || '').replace(/<[^>]+>/g, '').trim();
  for (const t of titoli) {
    const p = pagine.find((x) => x.title === t);
    const ii = p?.imageinfo?.[0];
    if (!ii || ii.width < 900 || ii.width < ii.height * 0.8) continue;
    const m = ii.extmetadata || {};
    if (!pertinente(q, `${p.title} ${pulisci(m.ImageDescription)} ${pulisci(m.Categories)}`)) continue;
    return { url: ii.thumburl || ii.url, fonte: 'Wikimedia Commons', autore: pulisci(m.Artist).slice(0, 80), licenza: pulisci(m.LicenseShortName), pagina: ii.descriptionurl };
  }
  diagnosi.push(`Wikimedia: ${titoli.length} file per “${q}” ma nessuno adatto`);
  return null;
}
async function cercaPixabay(q) {
  const u = new URL('https://pixabay.com/api/');
  Object.entries({ key: need('PIXABAY_API_KEY'), q, image_type: 'photo', orientation: 'horizontal', per_page: '5', safesearch: 'true', lang: 'it' }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u);
  if (!r.ok) return null;
  const h = ((await r.json()).hits || []).find((x) => pertinente(q, x.tags));
  if (!h) diagnosi.push(`Pixabay: nessuna immagine pertinente per “${q}”`);
  return h ? { url: h.largeImageURL, fonte: 'Pixabay', autore: h.user, licenza: 'Pixabay Content License', pagina: h.pageURL } : null;
}

async function agenteArchivista(v, scene) {
  await inizia('archivista');
  mkdirSync(path.join(PUB, 'img'), { recursive: true });
  const foto = scene.filter((s) => s.tipo === 'foto' && s.cerca && !s.src);
  await log('archivista', `Cerco immagini per ${foto.length} scene`);
  const trovate = [], crediti = [];
  let ultima = null, n = 0;
  for (const [i, s] of scene.entries()) {
    if (!(s.tipo === 'foto' && s.cerca && !s.src)) continue;
    n++;
    let m = null;
    for (const q of [s.cerca, ...(s.alternative || [])]) { m = (await cercaWikimedia(q)) || (await cercaPixabay(q)); if (m) break; }
    if (!m) {
      // nessuna immagine affidabile: la scena diventa grafica (niente foto a caso)
      await log('archivista', `Nessuna immagine affidabile per “${s.cerca}”: la scena diventa una grafica`, 'avviso');
      Object.assign(s, { tipo: 'citazione', testo: s.didascalia || s.cerca });
      continue;
    }
    const nome = `img/s${String(i + 1).padStart(2, '0')}.jpg`;
    const file = path.join(PUB, nome);
    const r = await fetch(m.url, { headers: { 'User-Agent': UA } });
    if (!r.ok) { await log('archivista', `Download fallito (${r.status}) per “${s.cerca}”`, 'avviso'); continue; }
    const grezzo = path.join(OUT, 'grezzo'); mkdirSync(OUT, { recursive: true });
    writeFileSync(grezzo, Buffer.from(await r.arrayBuffer()));
    ffmpeg('-i', grezzo, '-vf', "scale='min(2400,iw)':-2", '-q:v', '3', file);
    const mini = path.join(OUT, 'mini.jpg');
    ffmpeg('-i', file, '-vf', 'scale=480:-2', '-q:v', '5', mini);
    const url = await carica(nome, mini, 'image/jpeg');
    s.src = nome; ultima = nome;
    trovate.push({ url, fonte: `${m.fonte}${m.licenza ? ' · ' + m.licenza : ''}` });
    crediti.push({ scena: i + 1, ...m });
    await agente('archivista', { progresso: Math.round((n / foto.length) * 100), output: { tipo: 'immagini', totale: foto.length, immagini: trovate, live: true } });
    await log('archivista', `Scena ${i + 1}: ${m.fonte}`, 'info');
  }
  if (diagnosi.length) await log('archivista', 'Note di ricerca: ' + diagnosi.slice(0, 6).join(' · '), 'avviso');
  await finisci('archivista', { tipo: 'immagini', totale: foto.length, immagini: trovate });
  await log('archivista', `${trovate.length} immagini pronte, licenze registrate`, 'ok');
  return crediti;
}

// ---------- AGENTE MONTATORE: Remotion ----------
async function agenteMontatore(v, scene, crediti) {
  await inizia('montatore');
  const video = { titolo: v.titolo, scene };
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

  // anteprima leggera per l'app (sotto i 50 MB) e video completo in una release GitHub
  const prev = path.join(OUT, 'anteprima.mp4');
  ffmpeg('-i', finale, '-vf', 'scale=640:-2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '30', '-maxrate', '380k', '-bufsize', '760k', '-c:a', 'aac', '-b:a', '48k', '-movflags', '+faststart', prev);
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
  const durata = minuti(comp.durationInFrames / fps);
  await finisci('montatore', { tipo: 'montaggio', video: urlPrev || download, poster, durata, fotogrammi, download });
  await log('montatore', `Video pronto: ${durata}`, 'ok');

  const testoCrediti = crediti.map((c) => `Scena ${c.scena}: ${c.fonte}${c.autore ? ' — ' + c.autore : ''}${c.licenza ? ' (' + c.licenza + ')' : ''}${c.pagina ? ' ' + c.pagina : ''}`).join('\n');
  await sb.from('fv_video').update({
    output: { ...(v.output || {}), ...(download ? { 'Video completo': download } : {}) },
    metadati: { ...(v.metadati || {}), crediti_immagini: testoCrediti },
  }).eq('id', VID);
}

// ---------- regia del lavoro ----------
async function main() {
  const { data: lista } = await sb.from('fv_video').select('*').eq('fase', 'voce').order('aggiornato_il').limit(1);
  const v = lista?.[0];
  if (!v) { console.log('Nessuna produzione in attesa di voce.'); return; }
  VID = v.id;
  const scene = structuredClone(v.scene?.scene || v.scene || []);
  if (!Array.isArray(scene) || !scene.length) { await fase('errore', { errore: 'Mancano le scene del Regista' }); return; }
  console.log(`Produzione: ${v.titolo} (${VID}), ${scene.length} scene`);
  for (const d of ['voce', 'img']) if (existsSync(path.join(PUB, d))) rmSync(path.join(PUB, d), { recursive: true });
  try {
    await agenteVoce(v, scene);
    await fase('immagini');
    const crediti = await agenteArchivista(v, scene);
    await fase('montaggio');
    await agenteMontatore(v, scene, crediti);
    await fase('approvazione_finale');
    await log('montatore', 'Produzione pronta: tocca a te approvare il video', 'avviso');
  } catch (e) {
    console.error(e);
    const { data: att } = await sb.from('fv_agente_lavoro').select('agente').eq('video_id', VID).eq('stato', 'al_lavoro').limit(1);
    const chi = att?.[0]?.agente || 'montatore';
    await agente(chi, { stato: 'errore', errore: String(e.message || e).slice(0, 400) });
    await log(chi, `Errore: ${String(e.message || e).slice(0, 300)}`, 'errore');
    await fase('errore', { errore: `${chi}: ${String(e.message || e).slice(0, 300)}` });
    process.exitCode = 1;
  }
}

main();
