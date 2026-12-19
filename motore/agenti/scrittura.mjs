// FB.VID — agenti che scrivono: Ricercatore, Sceneggiatore, Regista (Claude).
import { chiedi, estraiJSON, MODELLI } from './claude.mjs';

const manuale = (m) => (m?.length ? `\nManuale di stile dello studio (lezioni imparate, rispettale):\n- ${m.join('\n- ')}` : '');
const base = (h) => `Lavori per FB.VID, uno studio di documentari AI. Stai producendo per il canale YouTube “${h.canale?.nome || 'BOOM!SUCCESS'}” (lingua: ${h.canale?.lingua || 'it'}).
Nicchia del canale: ${h.canale?.nicchia || 'documentari su aziende, brand e imprenditori'}.
Principio guida: VIDEOMAKER PROFESSIONISTI. Il risultato deve essere all'altezza di uno studio cinematografico.
Regole fisse: solo fatti veri e verificati; mai inventare date, cifre, citazioni o dettagli; niente consigli di investimento; tono da documentario, coinvolgente ma serio.` + manuale(h.manuale);

// ---------- FORMATI: ogni video ha un taglio diverso (stesso stile del canale, mai lo stesso stampo) ----------
// Il formato si sceglie quando nasce il copione, evitando quelli usati negli ultimi video del canale,
// e il Regista lo rispetta. Le etichette restano GANCIO / ATTO n — titolo / FINALE (l'app le riconosce).
export const FORMATI = [
  { id: 'cronaca', nome: 'Cronaca classica',
    racconto: 'Ordine cronologico dalla nascita al presente, 3 atti. Il gancio anticipa il momento più drammatico della storia.',
    regia: 'Ritmo regolare (scene da 6-9 secondi). Usa timeline e mappe per far sentire il passare degli anni.' },
  { id: 'flashback', nome: 'Si parte dalla fine',
    racconto: 'Il GANCIO mostra il punto più alto o il crollo. Poi si torna indietro: ATTO 1 racconta le origini, ATTO 2 la scalata, ATTO 3 riporta al momento del gancio e lo supera. 3 atti.',
    regia: 'Apri con scene corte e d\'impatto (4-6 secondi), poi rallenta nelle origini (8-10 secondi). Usa un "numero" forte entro il primo minuto.' },
  { id: 'inchiesta', nome: 'Inchiesta / mistero',
    racconto: 'La storia è costruita attorno a UNA domanda posta nel gancio (perché è successo? come ci sono riusciti?). Ogni atto porta un indizio e una risposta parziale; la risposta vera arriva solo alla fine. 3 o 4 atti.',
    regia: 'Tono più cupo: preferisci giornali (ricostruzioni reali), citazioni con fonte e primi piani di persone. Movimenti lenti (zoom-in). Pochi numeri, molte domande.' },
  { id: 'duello', nome: 'Duello / rivalità',
    racconto: 'Due protagonisti (persone, aziende o prodotti) uno contro l\'altro. Gli atti alternano i due lati e salgono di tensione fino allo scontro decisivo. 3 o 4 atti.',
    regia: 'Alterna scene dei due rivali in modo riconoscibile (pan-sx per uno, pan-dx per l\'altro). Usa "numero" per confrontare cifre e "mappa" per i due territori.' },
  { id: 'decisioni', nome: 'Le decisioni che hanno cambiato tutto',
    racconto: 'La storia raccontata attraverso 4 o 5 scelte decisive (un atto per ogni scelta): cosa si rischiava, cosa hanno deciso, cosa è successo dopo. 4 o 5 atti.',
    regia: 'Ogni atto si apre con un "capitolo" chiaro e una scena "citazione" (frase chiave del narratore). Ritmo più veloce (5-7 secondi).' },
  { id: 'oggetto', nome: 'Il prodotto protagonista',
    racconto: 'Il protagonista è il PRODOTTO, non il fondatore: come è nato, come è cambiato, come è entrato nella vita delle persone, cosa lo minaccia oggi. 3 o 4 atti.',
    regia: 'Molte foto del prodotto, delle pubblicità e dei negozi nelle varie epoche; timeline delle versioni. Persone solo quando servono.' },
  { id: 'ritratto', nome: 'Ritratto del fondatore',
    racconto: 'Il racconto segue una persona: carattere, ossessioni, errori, vita privata pubblicamente nota. L\'azienda è lo specchio della persona. 3 atti.',
    regia: 'Molti ritratti della persona in età diverse e luoghi della sua vita (mappe). Ritmo più lento e intimo (8-10 secondi), più citazioni vere con fonte.' },
];

export function scegliFormato(recenti = []) {
  const usati = recenti.slice(0, 4);
  const liberi = FORMATI.filter((f) => !usati.includes(f.id));
  const pool = liberi.length ? liberi : FORMATI;
  return pool[Math.floor(Math.random() * pool.length)];
}
const formatoDi = (v) => FORMATI.find((f) => f.id === v?.metadati?.formato) || null;

// ---------- RICERCATORE ----------
export async function agenteRicercatore(h, v) {
  await h.inizia('ricercatore');
  await h.log('ricercatore', `Inizio la ricerca su “${v.titolo}”`);
  await h.agente('ricercatore', { progresso: 10, output: { tipo: 'fonti', riassunto: 'Ricerca in corso sul web…', fonti: [], fatti: [], live: true } });
  const testo = await chiedi({
    model: MODELLI.lavora,
    max_tokens: 32000,
    system: base(h),
    tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 20 }],
    content: `Sei il RICERCATORE. Argomento del documentario: “${v.titolo}”${v.argomento ? ` (${v.argomento})` : ''}.
Cerca sul web fonti affidabili (siti ufficiali, giornali autorevoli, enciclopedie, archivi). Incrocia le date importanti su almeno due fonti.
Trova anche l'angolo che rende la storia incredibile: il problema iniziale, la svolta, il colpo di scena, il lato poco conosciuto.
Prepara un dossier per un documentario di 12-15 minuti. Sii conciso: massimo 20 fonti, 25 date, 30 fatti, 12 persone; frasi brevi. Durante la ricerca non scrivere commenti: alla fine rispondi SOLO con un blocco \`\`\`json con questo schema:
{
 "riassunto": "2-3 frasi",
 "angolo": "perché questa storia tiene incollati: colpo di scena e lato poco noto",
 "fonti": [{"titolo": "...", "url": "https://...", "tipo": "ufficiale|giornale|enciclopedia|archivio|libro|video"}],
 "cronologia": [{"anno": "1946", "evento": "...", "fonti": [0, 2]}],
 "fatti": ["fatto chiave verificato (fonte 0, 3)"],
 "persone": [{"nome": "nome e cognome esatti", "ruolo": "...", "periodo": "..."}],
 "luoghi": [{"nome": "...", "perche": "..."}],
 "prodotti": ["..."],
 "curiosita": ["dettagli sorprendenti verificati"],
 "da_evitare": ["voci non verificate o controverse da NON usare"]
}`,
  });
  const d = estraiJSON(testo);
  await h.agente('ricercatore', { progresso: 100 });
  await h.finisci('ricercatore', { tipo: 'fonti', riassunto: d.riassunto, fonti: d.fonti || [], fatti: [...(d.fatti || []), ...(d.curiosita || []).map((c) => 'Curiosità: ' + c)] });
  await h.salvaVideo({ ricerca: d });
  await h.log('ricercatore', `Dossier pronto: ${d.fonti?.length || 0} fonti, ${d.cronologia?.length || 0} date, ${d.persone?.length || 0} persone`, 'ok');
  return d;
}

// ---------- SCENEGGIATORE ----------
export async function agenteSceneggiatore(h, v, dossier) {
  await h.inizia('sceneggiatore');
  await h.log('sceneggiatore', 'Studio il dossier e scrivo il copione');
  await h.agente('sceneggiatore', { progresso: 15, output: { tipo: 'copione', testo: 'Scrittura in corso…', live: true } });
  const formato = formatoDi(v) || scegliFormato(h.formatiRecenti);
  await h.log('sceneggiatore', `Taglio di questo video: ${formato.nome}`);
  const testo = await chiedi({
    model: MODELLI.ragiona,
    max_tokens: 32000,
    system: base(h),
    content: `Sei lo SCENEGGIATORE. Scrivi il copione completo del documentario “${v.titolo}” usando SOLO i fatti del dossier qui sotto.
Lunghezza: 1.800-2.200 parole parlate (12-15 minuti).
FORMATO DI QUESTO VIDEO: “${formato.nome}”. ${formato.racconto}
Il canale non deve sembrare una fabbrica di video tutti uguali: segui questo formato, non uno schema fisso.
Etichette su righe proprie (l'app le riconosce):
GANCIO (primi 30 secondi, adatto al formato; niente saluti né "in questo video")
ATTO 1 — titolo breve, ATTO 2 — titolo breve, ... (quanti atti chiede il formato)
FINALE (chiusura memorabile; l'invito a seguire il canale, se c'è, va detto con parole sempre diverse)
Stile: frasi da leggere ad alta voce, con ritmo VARIO (alterna frasi brevissime e frasi più distese); domande aperte che si chiudono più avanti; dettagli concreti (nomi, luoghi, anni); nessuna citazione inventata; numeri scritti come si leggono quando serve. Evita formule ricorrenti e frasi fatte da documentario ("ma la storia non finisce qui", "quello che nessuno sapeva", "tutto cambia").
Dossier:
${JSON.stringify(dossier)}
Scrivi anche la RIFLESSIONE DI SULE: 2-4 frasi in prima persona, tono diretto e informale, come uno che parla a un amico (niente frasi da motivatore, niente retorica). Prende un fatto concreto della storia e ne tira fuori una lezione pratica per chi guarda; può chiudersi con una domanda allo spettatore. Non ripete il finale del copione.
Rispondi SOLO con \`\`\`json: {"copione": "testo con le etichette", "titoli": ["3 proposte di titolo YouTube, max 60 caratteri, curiosi ma veri"], "riflessione": "la riflessione di Sule"}`,
  });
  const s = estraiJSON(testo);
  const parole = s.copione.split(/\s+/).length;
  await h.salvaVideo({ copione: s.copione, ...(!v.frase_sule && s.riflessione ? { frase_sule: s.riflessione } : {}), metadati: { ...(v.metadati || {}), titoli_proposti: s.titoli, formato: formato.id } });
  await h.finisci('sceneggiatore', { tipo: 'copione', testo: s.copione, parole, durata: `circa ${Math.round(parole / 150)} min`, atti: (s.copione.match(/^ATTO\s/gm) || []).length || 3 });
  await h.log('sceneggiatore', `Copione pronto: ${parole} parole, circa ${Math.round(parole / 150)} minuti`, 'ok');
  return s;
}

// ---------- REGISTA ----------
export async function agenteRegista(h, v) {
  await h.inizia('regista');
  await h.log('regista', 'Trasformo il copione in scene');
  await h.agente('regista', { progresso: 10, output: { tipo: 'scene', totale: 0, scene: [], live: true } });
  const dossier = v.ricerca || {};
  const formato = formatoDi(v);
  const testo = await chiedi({
    model: MODELLI.ragiona,
    max_tokens: 48000,
    system: base(h),
    content: `Sei il REGISTA. Trasforma il copione approvato in una lista di scene per il nostro motore di montaggio.
${formato ? `FORMATO DI QUESTO VIDEO: “${formato.nome}”. Regia adatta al formato: ${formato.regia}\n` : ''}Il canale ha uno stile riconoscibile, ma ogni video deve avere una regia SUA: non ripetere sempre la stessa sequenza di tipi di scena e di movimenti; varia il ritmo tra i momenti (più veloce nella tensione, più lento nei momenti umani).
REGOLE:
1. Ogni frase del copione deve finire, parola per parola e in ordine, nel campo "voce" di una scena. Non saltare niente e non aggiungere frasi tue (le etichette GANCIO/ATTO/FINALE non si leggono).
2. Una scena = 1 o 2 frasi (di solito 4-10 secondi, secondo il ritmo del formato). Cambia immagine spesso.
3. Almeno il 60% delle scene deve essere "foto" con un soggetto PRECISO. Per affermazioni specifiche (una persona, un luogo, un prodotto, un anno) l'immagine deve mostrare esattamente quello: niente foto generiche di repertorio.
4. Quando si parla di una persona del dossier usa "persona" con nome e cognome esatti (cercheremo il suo ritratto vero). La prima volta che compare metti anche "nome" e "ruolo" per la scheda a schermo.
5. Ogni "foto" ha 3 ricerche in "cerca": specifiche, in italiano E in inglese, come le scriveresti su Wikimedia Commons (es. "Michele Ferrero", "Ferrero factory Alba", "Nutella jar 1960s").
6. Usa "mappa" quando si parla di luoghi e spostamenti, "timeline" per sequenze di anni, "numero" per cifre importanti, "giornale" solo per eventi reali (con "ricostruzione": true), "citazione" solo per frasi vere con fonte nel dossier oppure per una frase chiave del narratore senza autore, "capitolo" all'inizio di ogni atto (senza voce, durata 3).
7. La prima scena è "intro" con il titolo. La frase personale di Sule${v.frase_sule ? ` («${v.frase_sule}»)` : ''} va inserita in un punto naturale, come voce di una scena, testuale.
8. TESTO A SCHERMO (chi guarda senza audio deve capire): ogni "foto" ha "titolo_schermo", una frase di 4-9 parole che dice chi, cosa e quando (es. "Enzo Ferrari accetta di trattare con Ford, 1963"), mai un nome da solo, mai un'etichetta vuota tipo "Enzo Ferrari nel 1963", mai la descrizione di ciò che si vede ("Veduta aerea dello stabilimento", "Enzo Ferrari a Monza negli anni Settanta"): è un fatto che colpisce, con un verbo, come un titolo di giornale, mai descrizioni dell'immagine o istruzioni interne ("seconda foto", "ritratto diverso"), mai fonti tra parentesi. Lo stesso vale per i testi di timeline, citazione, giornale e numero.
9. TIMELINE: "anno" cortissimo (solo "1963" o "10 apr 1963", al massimo 11 caratteri), "testo" di 3-6 parole, senza fonti. Usala solo se gli eventi sono davvero diversi tra loro; il titolo dice di cosa parla (es. "La trattativa Ford-Ferrari"), non solo il periodo.
Tipi e campi:
- intro: titolo, sottotitolo
- capitolo: numero, titolo
- foto: soggetto (descrizione visiva precisa), titolo_schermo (vedi regola 8), persona (opzionale), cerca [3], didascalia (luogo, anno), nome, ruolo (opzionali), movimento ("zoom-in"|"zoom-out"|"pan-sx"|"pan-dx")
- mappa: zona ("italia"|"europa"|"mondo"), punti [{nome, lat, lon, anno}], percorso (true se c'è uno spostamento)
- timeline: titolo, eventi [{anno, testo}] (max 5)
- giornale: testata, data, titolo, sottotitolo, ricostruzione
- numero: valore (numero), prefisso, suffisso, etichetta, separatore (false per gli anni)
- citazione: testo, autore (opzionale)
Ogni scena ha anche "voce" (tranne capitolo) e "durata" in secondi stimata (2,6 parole al secondo + 0,8).
Scegli anche 3 momenti per gli Short (gancio forte, autoconclusivi in 30-50 secondi) e prepara titolo, descrizione e tag per YouTube.
Copione:
${v.copione}
Dati dal dossier: persone ${JSON.stringify(dossier.persone || [])}; luoghi ${JSON.stringify(dossier.luoghi || [])}; cronologia ${JSON.stringify(dossier.cronologia || [])}.
Rispondi SOLO con \`\`\`json: {"scene": [...], "short": [{"da_scena": 3, "a_scena": 9, "gancio": "frase iniziale per lo Short"}], "youtube": {"titolo": "...", "descrizione": "3-4 paragrafi con capitoli", "tag": ["..."]}}`,
  });
  const r = estraiJSON(testo);
  const scene = (r.scene || []).filter((s) => s && s.tipo);
  if (scene.length < 10) throw new Error(`Il Regista ha prodotto solo ${scene.length} scene`);
  const durata = scene.reduce((a, s) => a + (Number(s.durata) || 5), 0);
  await h.salvaVideo({ scene, short: r.short || null, metadati: { ...(v.metadati || {}), youtube: r.youtube } });
  await h.finisci('regista', {
    tipo: 'scene', totale: scene.length, short: (r.short || []).length,
    scene: scene.slice(0, 40).map((s, i) => ({ n: i + 1, tipo: s.tipo, descrizione: s.soggetto || s.titolo || s.etichetta || s.testo || s.didascalia || '' })),
  });
  await h.log('regista', `${scene.length} scene (circa ${Math.round(durata / 60)} min) e ${(r.short || []).length} momenti per gli Short`, 'ok');
  return scene;
}

// ---------- AGENTE SCOUT: trova storie nuove e le valuta (gira al massimo una volta al giorno) ----------
export async function agenteScout(h, giaFatte) {
  const testo = await chiedi({
    model: MODELLI.lavora,
    max_tokens: 8000,
    tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 6 }],
    system: base(h),
    content: `Sei lo scout editoriale del canale. Proponi 8 storie NUOVE per documentari da 10-14 minuti nella nicchia del canale.
Criteri, in ordine di importanza:
1. Potenziale di visualizzazioni in Italia: marchi e imprenditori che il pubblico conosce, con un colpo di scena, un mistero o una svolta forte.
2. MATERIALE VISIVO (obbligatorio, non un di più): un video da 12 minuti ha bisogno di 60-80 immagini diverse. Proponi SOLO storie di cui esistono tante foto e filmati utilizzabili (Wikimedia Commons, archivi pubblici, foto di prodotti, pubblicità, negozi, fabbriche, eventi pubblici). Evita storie raccontabili solo con foto di persone private o con 2-3 foto famose. Ogni idea verrà controllata in automatico cercando i tuoi termini su Wikimedia Commons e Pixabay: se il materiale è poco, viene scartata.
3. Storie che non invecchiano (non legate a una notizia di questa settimana), ma puoi sfruttare un anniversario vicino.
4. Varietà: settori e Paesi diversi tra loro.
Puoi fare qualche ricerca per verificare che la storia sia solida e documentata.
NON proporre queste storie già fatte o già scartate: ${giaFatte.slice(0, 80).join(' · ') || 'nessuna'}.
Rispondi SOLO con \`\`\`json [{"titolo": "titolo YouTube curioso ma vero, max 60 caratteri", "descrizione": "l'angolo del racconto e il colpo di scena, 2 frasi", "punteggio": 1-100, "motivo": "perché può andare bene e che immagini esistono, 1 frase", "cerca": ["5 termini precisi come li scriveresti su Wikimedia Commons: marchio, fondatore, prodotto, sede/fabbrica, evento"], "cerca_video": ["2 termini generici in inglese per filmati di atmosfera, es. chocolate factory"]}]`,
  });
  const lista = estraiJSON(testo);
  return (Array.isArray(lista) ? lista : lista.idee || []).filter((x) => x?.titolo).slice(0, 8);
}

// ---------- AGENTE PROGETTO: la scheda del video da approvare prima di spendere crediti (costa pochi centesimi) ----------
export async function agenteProgetto(h, v) {
  const testo = await chiedi({
    model: MODELLI.lavora,
    max_tokens: 4000,
    system: base(h),
    content: `Sei il produttore esecutivo. Prima di spendere il budget su questo documentario prepari una scheda di progetto breve e concreta, da far approvare a Sule.
Titolo: ${v.titolo}
Idea: ${v.argomento || ''}
Durata prevista: 12-14 minuti. Usa solo fatti che conosci con certezza; se qualcosa va verificato dal ricercatore, dillo.
Rispondi SOLO con \`\`\`json {
 "in_breve": "di cosa parla e perché lo guarderanno, 2-3 frasi",
 "gancio": "la frase dei primi 10 secondi",
 "struttura": [{"atto": "titolo dell'atto", "contenuto": "cosa si racconta, 1-2 frasi"}],
 "momenti_forti": ["3-5 colpi di scena o rivelazioni"],
 "persone": ["nome e ruolo delle persone principali"],
 "immagini": "cosa vedrà lo spettatore: prodotti, pubblicità, luoghi, eventi, documenti (1-2 frasi)",
 "short": ["3 idee di Short/Reel di 40-50 secondi"],
 "rischi": "cosa potrebbe venire debole (fonti scarse, poche foto di un periodo...), 1 frase",
 "cerca": ["6 termini precisi per Wikimedia Commons: marchio, fondatore, prodotto, sede, pubblicità, evento"]
}` });
  return estraiJSON(testo);
}
