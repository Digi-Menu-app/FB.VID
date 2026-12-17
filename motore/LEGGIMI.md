# Fabbrica Video — motore di montaggio

## Come provarlo sul tuo PC
1. Installa Node.js (versione LTS) da nodejs.org
2. Estrai questa cartella, aprila e nella barra dell'indirizzo scrivi `cmd` e premi Invio
3. Scrivi `npm install` e aspetta (solo la prima volta)
4. Scrivi `npm run anteprima`: si apre il browser con l'editor, puoi vedere il video scena per scena
5. Per esportare il file finale: `npm run documentario` (o `npm run short`). Il video finisce nella cartella `out`

## Come funziona
- `public/video.json` = la sceneggiatura del video lungo (la scrive l'agente Regista)
- `public/short.json` = la sceneggiatura dello Short
- `public/demo/` = le immagini (nella demo sono segnaposto, in produzione arrivano da Pexels/Wikimedia)
- `src/tema.ts` = colori e font del canale: si cambiano qui e cambia tutto

## Tipi di scena disponibili
intro · capitolo · foto (con zoom/pan, didascalia, nome e ruolo) · timeline · mappa (italia/europa/mondo, con percorso) · giornale · numero · citazione
Ogni scena può avere `voce` (sottotitoli) e `audio` (file voce).
