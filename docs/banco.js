// FB.VID — Banco di regia: mostra il materiale che ogni agente produce.
// Ogni agente salva in fv_agente_lavoro.output un oggetto con un "tipo"; qui lo trasformiamo in qualcosa da vedere.

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const VISTE = {
  fonti: (o) => `
    ${o.riassunto ? `<p class="b-lead">${esc(o.riassunto)}</p>` : ''}
    <div class="b-due">
      <div><div class="b-tit">Fonti verificate · ${o.fonti?.length || 0}</div>
        <ol class="b-fonti">${(o.fonti || []).map((f, i) => `<li class="${i === o.fonti.length - 1 && o.live ? 'nuovo' : ''}">${f.url ? `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.titolo)}</a>` : esc(f.titolo)}${f.tipo ? `<span>${esc(f.tipo)}</span>` : ''}</li>`).join('')}</ol></div>
      <div><div class="b-tit">Fatti chiave</div>
        <ul class="b-fatti">${(o.fatti || []).map((f) => `<li>${esc(f)}</li>`).join('')}</ul></div>
    </div>`,

  copione: (o) => `
    <div class="b-meta">${o.parole ? `<span>${o.parole} parole</span>` : ''}${o.durata ? `<span>${esc(o.durata)}</span>` : ''}${o.atti ? `<span>${o.atti} atti</span>` : ''}</div>
    <div class="b-copione">${(o.testo || '').split('\n').map((r) => (/^(ATTO|GANCIO|FINALE)/.test(r) ? `<h5>${esc(r)}</h5>` : `<p>${esc(r)}</p>`)).join('')}${o.live ? '<span class="cursore"></span>' : ''}</div>`,

  scene: (o) => `
    <div class="b-meta"><span>${o.totale || o.scene?.length || 0} scene</span>${o.short ? `<span>${o.short} momenti per gli Short</span>` : ''}</div>
    <div class="b-story">${(o.scene || []).map((s, i) => `
      <div class="b-scena ${i === o.scene.length - 1 && o.live ? 'nuovo' : ''}">
        <div class="b-th">${s.anteprima ? `<img src="${esc(s.anteprima)}" alt="">` : `<div class="b-ph">${esc(s.tipo)}</div>`}<b>${String(s.n ?? i + 1).padStart(2, '0')}</b></div>
        <div class="b-tipo">${esc(s.tipo)}</div><div class="b-desc">${esc(s.descrizione)}</div>
      </div>`).join('')}</div>`,

  audio: (o) => `
    <div class="b-audio ${o.live ? 'live' : ''}">
      <div class="b-onda">${Array.from({ length: 64 }, (_, i) => `<i style="--h:${18 + Math.round(Math.abs(Math.sin(i * 1.7) * 60 + Math.sin(i * .45) * 22))}%;--d:${(i % 9) * 0.07}s"></i>`).join('')}</div>
      ${o.url ? `<audio controls src="${esc(o.url)}"></audio>` : ''}
      <div class="b-meta">${o.voce ? `<span>Voce: ${esc(o.voce)}</span>` : ''}${o.durata ? `<span>${esc(o.durata)}</span>` : ''}${o.capitolo ? `<span>${esc(o.capitolo)}</span>` : ''}</div>
      <div class="b-trascr">${(o.trascrizione || []).map((r, i, a) => `<p class="${o.live && i === a.length - 1 ? 'att' : ''}">${esc(r)}</p>`).join('')}</div>
    </div>`,

  immagini: (o) => `
    <div class="b-meta"><span>${o.immagini?.length || 0} immagini${o.totale ? ` su ${o.totale}` : ''}</span>${o.filmati ? `<span>${o.filmati} filmati</span>` : ''}<span>Licenze controllate</span></div>
    <div class="b-gal">${(o.immagini || []).map((m, i) => `<figure class="${i === o.immagini.length - 1 && o.live ? 'nuovo' : ''}"><img src="${esc(m.url)}" alt="" loading="lazy"><figcaption>${esc(m.fonte || '')}</figcaption></figure>`).join('')}</div>`,

  montaggio: (o) => o.video && !o.live ? `
    <div class="b-player"><video src="${esc(o.video)}" controls playsinline preload="metadata" ${o.poster ? `poster="${esc(o.poster)}"` : ''}></video></div>
    <div class="b-meta"><span>Video lungo pronto</span>${o.durata ? `<span>${esc(o.durata)}</span>` : ''}${o.short ? `<span>${o.short} Short</span>` : ''}</div>
    ${o.fotogrammi?.length ? `<div class="b-strip">${o.fotogrammi.map((f) => `<img src="${esc(f)}" alt="">`).join('')}</div>` : ''}` : `
    <div class="b-render">
      <div class="b-schermo">${o.corrente ? `<img src="${esc(o.corrente)}" alt="">` : '<div class="b-ph">In preparazione</div>'}
        <div class="b-hud"><span class="rec"></span>RENDER ${Math.round(o.progresso || 0)}%<em>${esc(o.fase || '')}</em></div>
        <div class="b-pbar"><i style="width:${o.progresso || 0}%"></i></div></div>
      <div class="b-strip">${(o.fotogrammi || []).map((f, i) => `<img src="${esc(f)}" class="${i === o.fotogrammi.length - 1 ? 'nuovo' : ''}" alt="">`).join('')}</div>
    </div>`,

  controllo: (o) => `
    <ul class="b-check">${(o.voci || []).map((v, i) => `<li class="${v.ok === true ? 'ok' : v.ok === false ? 'ko' : 'att'} ${o.live && i === o.voci.length - 1 ? 'nuovo' : ''}"><i></i><span>${esc(v.testo)}</span>${v.nota ? `<em>${esc(v.nota)}</em>` : ''}</li>`).join('')}</ul>`,

  social: (o) => `
    <div class="b-social">
      <div class="b-tel ${esc(o.piattaforma)}"><div class="b-tel-top">${o.piattaforma === 'tiktok' ? 'TikTok' : 'Instagram Reels'}</div>
        ${o.clip?.[0]?.url ? `<video src="${esc(o.clip[0].url)}" ${o.live ? '' : 'controls'} autoplay muted loop playsinline></video>` : '<div class="b-ph">Montaggio clip…</div>'}
        ${o.didascalia ? `<div class="b-tel-cap"><b>@fb.vid</b> ${esc(o.didascalia)}</div>` : ''}</div>
      <div class="b-social-info">
        <div class="b-tit">Clip</div>
        ${(o.clip || []).map((c, i) => `<div class="b-clip"><b>${i + 1}</b><div><div>${esc(c.gancio || '')}</div><span>${esc(c.durata || '')} · ${esc(c.taglio || '')}</span></div></div>`).join('') || '<p class="b-muto">In lavorazione…</p>'}
        ${o.carosello?.length ? `<div class="b-tit" style="margin-top:14px">Carosello</div><div class="b-caro">${o.carosello.map((f) => `<img src="${esc(f)}" alt="">`).join('')}</div>` : ''}
        ${o.didascalia ? `<div class="b-tit" style="margin-top:14px">Didascalia</div><p class="b-capt">${esc(o.didascalia)}</p>` : ''}
        ${o.hashtag?.length ? `<div class="b-tags">${o.hashtag.map((h) => `<span>#${esc(h)}</span>`).join('')}</div>` : ''}
        ${o.cta ? `<div class="b-cta">→ ${esc(o.cta)}</div>` : ''}
      </div>
    </div>`,
};

export function vistaOutput(output) {
  if (!output || !output.tipo) return '<div class="b-vuoto">Nessun materiale ancora. Appena l\'agente lavora, qui vedi cosa produce.</div>';
  const v = VISTE[output.tipo];
  return v ? v(output) : `<pre class="b-json">${esc(JSON.stringify(output, null, 2))}</pre>`;
}

// ---------- contenuti della simulazione (storia Ferrero, file demo reali nella cartella demo/) ----------
const F = (n) => `demo/f${String(n).padStart(2, '0')}.jpg`;
export const DEMO = {
  ricercatore: [
    { tipo: 'fonti', riassunto: 'Da una pasticceria di Alba nel dopoguerra a uno dei gruppi dolciari più grandi del mondo.', fonti: [{ titolo: 'Storia del gruppo Ferrero — sito ufficiale', tipo: 'fonte primaria' }], fatti: [] },
    { tipo: 'fonti', riassunto: 'Da una pasticceria di Alba nel dopoguerra a uno dei gruppi dolciari più grandi del mondo.', fonti: [{ titolo: 'Storia del gruppo Ferrero — sito ufficiale', tipo: 'fonte primaria' }, { titolo: 'Archivio storico della città di Alba', tipo: 'archivio' }, { titolo: 'Articoli per i 60 anni di Nutella (2024)', tipo: 'stampa' }], fatti: ['1946: Pietro Ferrero apre il laboratorio ad Alba', 'Il cacao nel dopoguerra è raro e costoso'] },
    { tipo: 'fonti', riassunto: 'Da una pasticceria di Alba nel dopoguerra a uno dei gruppi dolciari più grandi del mondo.', fonti: [{ titolo: 'Storia del gruppo Ferrero — sito ufficiale', tipo: 'fonte primaria' }, { titolo: 'Archivio storico della città di Alba', tipo: 'archivio' }, { titolo: 'Articoli per i 60 anni di Nutella (2024)', tipo: 'stampa' }, { titolo: 'Biografie di Michele Ferrero', tipo: 'libro' }, { titolo: 'Interviste d\'epoca e materiali Rai', tipo: 'video' }], fatti: ['1946: Pietro Ferrero apre il laboratorio ad Alba', 'Il cacao nel dopoguerra è raro e costoso', 'Le nocciole delle Langhe diventano la soluzione', '1946 Giandujot · 1951 Supercrema · 1964 Nutella', '1956: prima fabbrica fuori dall\'Italia, in Germania'] },
  ],
  sceneggiatore: (() => {
    const t = ['GANCIO', 'Nel 1946 il cacao è un lusso. Un pasticcere di Alba sta per avere l\'idea che cambierà le colazioni di mezzo mondo.', 'ATTO 1 — Il problema', 'Alba, Piemonte. La guerra è appena finita. Pietro Ferrero ha un laboratorio, clienti fedeli e un problema enorme: senza cacao non c\'è cioccolato.', 'ATTO 2 — La svolta', 'La risposta cresce sulle colline intorno a lui: le nocciole delle Langhe. Nasce il Giandujot, un panetto da tagliare a fette.', 'ATTO 3 — L\'impero', 'Il panetto diventa crema, la crema diventa Nutella. E una pasticceria di provincia diventa un gruppo mondiale.', 'FINALE', 'Ma la parte più incredibile della storia è quella che quasi nessuno conosce…'];
    return [3, 6, 10].map((k, i) => ({ tipo: 'copione', testo: t.slice(0, k).join('\n'), parole: [410, 1280, 2340][i], durata: ['3 min', '8 min', '15 min'][i], atti: 3, live: i < 2 }));
  })(),
  regista: [
    { tipo: 'scene', totale: 68, scene: [{ n: 1, tipo: 'Titolo', descrizione: 'Intro animata con il titolo', anteprima: F(1) }, { n: 2, tipo: 'Foto', descrizione: 'Alba nel 1946, zoom lento', anteprima: F(2) }] },
    { tipo: 'scene', totale: 68, scene: [{ n: 1, tipo: 'Titolo', descrizione: 'Intro animata con il titolo', anteprima: F(1) }, { n: 2, tipo: 'Foto', descrizione: 'Alba nel 1946, zoom lento', anteprima: F(2) }, { n: 3, tipo: 'Mappa', descrizione: 'Mappa dell\'Italia, punto su Alba', anteprima: F(4) }, { n: 4, tipo: 'Persona', descrizione: 'Pietro Ferrero nel laboratorio', anteprima: F(5) }, { n: 5, tipo: 'Citazione', descrizione: 'L\'idea delle nocciole', anteprima: F(7) }] },
    { tipo: 'scene', totale: 68, short: 3, scene: [{ n: 1, tipo: 'Titolo', descrizione: 'Intro animata con il titolo', anteprima: F(1) }, { n: 2, tipo: 'Foto', descrizione: 'Alba nel 1946, zoom lento', anteprima: F(2) }, { n: 3, tipo: 'Mappa', descrizione: 'Mappa dell\'Italia, punto su Alba', anteprima: F(4) }, { n: 4, tipo: 'Persona', descrizione: 'Pietro Ferrero nel laboratorio', anteprima: F(5) }, { n: 5, tipo: 'Citazione', descrizione: 'L\'idea delle nocciole', anteprima: F(7) }, { n: 6, tipo: 'Giornale', descrizione: 'Ritaglio: il cacao è un lusso', anteprima: F(8) }, { n: 7, tipo: 'Capitolo', descrizione: 'Capitolo 2 — La svolta', anteprima: F(9) }, { n: 8, tipo: 'Timeline', descrizione: '1946 → 1964', anteprima: F(10) }, { n: 9, tipo: 'Mappa', descrizione: 'Alba → Germania, percorso', anteprima: F(11) }, { n: 10, tipo: 'Numero', descrizione: '1964, nasce Nutella', anteprima: F(12) }] },
  ],
  voce: [
    { tipo: 'audio', voce: 'Narratore documentario', capitolo: 'Capitolo 1 di 4', trascrizione: ['Nel 1946 il cacao è un lusso.'], live: true },
    { tipo: 'audio', voce: 'Narratore documentario', capitolo: 'Capitolo 2 di 4', trascrizione: ['Nel 1946 il cacao è un lusso.', 'Un pasticcere di Alba sta per avere un\'idea.', 'La risposta cresce sulle colline intorno a lui.'], live: true },
    { tipo: 'audio', voce: 'Narratore documentario', capitolo: 'Capitolo 4 di 4', trascrizione: ['Nel 1946 il cacao è un lusso.', 'Un pasticcere di Alba sta per avere un\'idea.', 'La risposta cresce sulle colline intorno a lui.', 'Il panetto diventa crema, la crema diventa Nutella.'], live: true },
    { tipo: 'audio', voce: 'Narratore documentario', durata: '15 min 12 s', trascrizione: ['Nel 1946 il cacao è un lusso.', 'Un pasticcere di Alba sta per avere un\'idea.', 'La risposta cresce sulle colline intorno a lui.', 'Il panetto diventa crema, la crema diventa Nutella.'] },
  ],
  archivista: [1, 2, 4, 6].map((k, i) => ({ tipo: 'immagini', totale: 41, filmati: i === 3 ? 9 : undefined, live: i < 3, immagini: [{ url: 'demo/alba.jpg', fonte: 'Archivio · Alba' }, { url: 'demo/laboratorio.jpg', fonte: 'Archivio · laboratorio' }, { url: F(2), fonte: 'Wikimedia Commons' }, { url: F(5), fonte: 'Pexels' }, { url: F(8), fonte: 'Ricostruzione' }, { url: F(11), fonte: 'Mappa' }].slice(0, k) })),
  photo_editor: [
    { tipo: 'immagini', totale: 41, live: true, immagini: [{ url: 'demo/alba.jpg', fonte: 'Scena 2 · Alba, vista corretta del centro storico' }] },
    { tipo: 'immagini', totale: 41, live: true, immagini: [{ url: 'demo/alba.jpg', fonte: 'Scena 2 · Alba, vista corretta del centro storico' }, { url: 'demo/laboratorio.jpg', fonte: 'Scena 4 · Ritratto ufficiale da Wikidata' }, { url: 'demo/f08.jpg', fonte: 'Scena 6 · Giornale d\'epoca' }] },
    { tipo: 'immagini', totale: 41, immagini: [{ url: 'demo/alba.jpg', fonte: 'Scena 2 · Alba, vista corretta del centro storico' }, { url: 'demo/laboratorio.jpg', fonte: 'Scena 4 · Ritratto ufficiale da Wikidata' }, { url: 'demo/f08.jpg', fonte: 'Scena 6 · Giornale d\'epoca' }, { url: 'demo/f05.jpg', fonte: 'Scena 9 · Laboratorio, anni \'40' }] },
  ],
  montatore: [
    ...[2, 4, 6, 8, 10, 12].map((k, i) => ({ tipo: 'montaggio', live: true, progresso: Math.round(((i + 1) / 6) * 96), fase: ['grafiche', 'scene 1-20', 'scene 21-40', 'scene 41-60', 'sottotitoli', 'Short verticali'][i], corrente: F(k), fotogrammi: Array.from({ length: k }, (_, j) => F(j + 1)) })),
    { tipo: 'montaggio', video: 'demo/documentario.mp4', poster: 'demo/copertina.jpg', durata: '15 min 12 s', short: 3, fotogrammi: Array.from({ length: 12 }, (_, j) => F(j + 1)) },
  ],
  controllo: [
    { tipo: 'controllo', live: true, voci: [{ testo: 'Immagini coerenti con la voce', ok: true }, { testo: 'Date e nomi corretti', ok: null }] },
    { tipo: 'controllo', live: true, voci: [{ testo: 'Immagini coerenti con la voce', ok: true }, { testo: 'Date e nomi corretti', ok: false, nota: 'Scena 14: data sbagliata, rimandata al Montatore' }] },
    { tipo: 'controllo', voci: [{ testo: 'Immagini coerenti con la voce', ok: true }, { testo: 'Date e nomi corretti', ok: true, nota: 'Scena 14 corretta' }, { testo: 'Sottotitoli puliti', ok: true }, { testo: 'Audio senza salti', ok: true }, { testo: 'Policy YouTube: contenuto originale', ok: true }] },
  ],
  tiktok_editor: [
    { tipo: 'social', piattaforma: 'tiktok', live: true, clip: [] },
    { tipo: 'social', piattaforma: 'tiktok', clip: [{ url: 'demo/tiktok.mp4', gancio: 'Nel 1946 il cacao era un lusso…', durata: '17 s', taglio: 'teaser' }, { gancio: 'L\'errore che ha creato la Nutella', durata: '42 s', taglio: 'riassunto' }, { gancio: 'Perché la Nutella è nata in Germania? (no)', durata: '25 s', taglio: 'curiosità' }] },
  ],
  tiktok_copy: [
    { tipo: 'social', piattaforma: 'tiktok', clip: [{ url: 'demo/tiktok.mp4', gancio: 'Nel 1946 il cacao era un lusso…', durata: '17 s', taglio: 'teaser' }], didascalia: 'Nel 1946 il cacao costava troppo. Un pasticcere di Alba trovò un\'altra strada 🌰 La storia completa è su YouTube, link in bio', hashtag: ['storiavera', 'nutella', 'imprenditori', 'documentario', 'madeinitaly'], cta: 'Link in bio al documentario completo' },
  ],
  insta_editor: [
    { tipo: 'social', piattaforma: 'instagram', live: true, clip: [] },
    { tipo: 'social', piattaforma: 'instagram', clip: [{ url: 'demo/insta.mp4', gancio: 'Un anno, un barattolo: 1964', durata: '15 s', taglio: 'Reel' }], carosello: [F(1), F(2), F(5), F(8), F(10), F(12)] },
  ],
  insta_copy: [
    { tipo: 'social', piattaforma: 'instagram', clip: [{ url: 'demo/insta.mp4', gancio: 'Un anno, un barattolo: 1964', durata: '15 s', taglio: 'Reel' }], carosello: [F(1), F(2), F(5), F(8), F(10), F(12)], didascalia: 'Alba, 1946. Il cacao è un lusso e una pasticceria di provincia sta per scrivere la storia. Il documentario completo è sul nostro canale YouTube.', hashtag: ['storie', 'business', 'ferrero', 'documentario', 'italia'], cta: 'Sticker link nelle Storie al video YouTube' },
  ],
};
