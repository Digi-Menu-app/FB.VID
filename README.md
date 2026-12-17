# FB.VID — Fabbrica Video

Sistema di agenti AI che produce documentari per YouTube su aziende, brand e imprenditori.
Principio guida: **VIDEOMAKER PROFESSIONISTI**.

## Cartelle
- `motore/` — motore di montaggio (Remotion): trasforma il file di scene in video lungo e Short. Istruzioni in `motore/LEGGIMI.md`.
- `supabase/migrations/` — database della Fabbrica (tabelle `fv_` nel progetto Supabase DIGIMENU).
- `docs/` — la dashboard (GitHub Pages): produzioni, agenti in tempo reale, idee, impostazioni.
- `agenti/` — agenti su GitHub Actions e funzioni Supabase (in arrivo).

## Regole
- Nessuna chiave segreta nel codice: solo nei Secrets di GitHub e di Supabase.
- I video si caricano su YouTube a mano da YouTube Studio.

## Materiale degli agenti (per il Banco di regia)
Ogni agente salva il suo lavoro in `fv_agente_lavoro.output` con un campo `tipo`:
- `fonti` (Ricercatore): `riassunto`, `fonti[{titolo,url,tipo}]`, `fatti[]`
- `copione` (Sceneggiatore): `testo`, `parole`, `durata`, `atti`
- `scene` (Regista): `scene[{n,tipo,descrizione,anteprima}]`, `totale`, `short`
- `audio` (Voce): `url`, `durata`, `voce`, `trascrizione[]`
- `immagini` (Archivista): `immagini[{url,fonte}]`, `totale`, `filmati`
- `montaggio` (Montatore): durante il render `progresso`, `fase`, `corrente`, `fotogrammi[]`; alla fine `video`, `poster`, `durata`, `short`
- `controllo` (Controllo qualità): `voci[{testo,ok,nota}]`
- `social` (reparti TikTok/Instagram): `piattaforma`, `clip[{url,gancio,durata,taglio}]`, `carosello[]`, `didascalia`, `hashtag[]`, `cta`
Anteprime leggere (fotogrammi, audio, clip sotto i 50 MB) nel bucket privato Supabase `anteprime`.
