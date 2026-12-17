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
