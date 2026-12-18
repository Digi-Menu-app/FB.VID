// SENTINELLA: resta sveglia e appena c'è lavoro (un'approvazione dall'app, una correzione, un montaggio) fa partire gli agenti.
// I giri programmati di GitHub non sono affidabili: questa guarda il database ogni 30 secondi. Repo pubblico: nessun costo.
// Tocca solo le tabelle fv_* di FB.VID e i flussi di questo repository.
const SB = 'https://pwtevmagvvasteqtdpce.supabase.co/rest/v1';
const KEY = process.env.SUPABASE_SERVICE_KEY, GH = process.env.GH_TOKEN, REPO = process.env.GITHUB_REPOSITORY;
const DURATA_MS = 5.6 * 3600 * 1000, PAUSA = 30 * 1000, GIRO_DI_CONTROLLO = 30 * 60 * 1000;
const LAVORO = 'progetto,ricerca,copione,scene,voce,immagini_da_capo,correzione,montaggio';
const attendi = (ms) => new Promise((r) => setTimeout(r, ms));
const gh = (url, opt = {}) => fetch(`https://api.github.com/repos/${REPO}${url}`, { ...opt, headers: { Authorization: `Bearer ${GH}`, Accept: 'application/vnd.github+json', ...(opt.headers || {}) } });

async function lavoroInAttesa() {
  const r = await fetch(`${SB}/fv_video?fase=in.(${LAVORO})&select=id,titolo,fase`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
  return r.ok ? r.json() : [];
}
async function agentiAlLavoro() {
  for (const stato of ['in_progress', 'queued']) {
    const r = await gh(`/actions/workflows/produzione.yml/runs?status=${stato}&per_page=1`);
    if (r.ok && (await r.json()).total_count > 0) return true;
  }
  return false;
}
const avvia = async (flusso) => (await gh(`/actions/workflows/${flusso}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: 'main' }) })).ok;

const inizio = Date.now(); let ultimoGiro = 0;
while (Date.now() - inizio < DURATA_MS) {
  try {
    const lista = await lavoroInAttesa();
    const controllo = Date.now() - ultimoGiro > GIRO_DI_CONTROLLO; // ogni mezz'ora il Cervello controlla comunque (nuove storie, video fermi)
    if ((lista.length || controllo) && !(await agentiAlLavoro())) {
      if (await avvia('produzione.yml')) {
        ultimoGiro = Date.now();
        console.log(new Date().toISOString(), lista.length ? `Lavoro: ${lista.map((x) => `${x.titolo} (${x.fase})`).join(', ')} → agenti avviati` : 'Controllo periodico → agenti avviati');
      }
    }
  } catch (e) { console.log('Errore (riprovo):', e.message); }
  await attendi(PAUSA);
}
// prima di scadere, passa il turno a una nuova sentinella
console.log(await avvia('sentinella.yml') ? 'Nuova sentinella avviata' : 'Nuova sentinella: ci pensa il giro programmato');
