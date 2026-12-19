// Chiamate all'API di Claude per gli agenti di FB.VID (fetch diretto, nessuna libreria).
export const MODELLI = {
  ragiona: 'claude-opus-5-5',   // sceneggiatura e regia: qualità prima di tutto
  lavora: 'claude-sonnet-5-5',  // ricerca e controllo immagini
  rapido: 'claude-haiku-5-5',   // prima scrematura delle foto: costa 20 volte meno
};
// prezzi ufficiali in $ per milione di token (input, output): https://platform.claude.com/docs/en/about-claude/pricing
const PREZZI = { 'claude-opus-5-5': [4, 20], 'claude-sonnet-5-5': [2, 10], 'claude-haiku-5-5': [0.1, 0.5] };

const attendi = (ms) => new Promise((r) => setTimeout(r, ms));
export const spesa = { input: 0, output: 0, ricerche: 0, usd: 0 };
export const limite = { usd: Infinity }; // tetto di spesa per questo video
// si controlla PRIMA di iniziare una fase costosa, mai a metà: una fase iniziata si finisce bene, oppure non si inizia
export function controllaBudget(prossima) {
  if (costoStimato() >= limite.usd) {
    const e = new Error(`Budget del video raggiunto (${costoStimato()} $ su ${limite.usd} $) prima di: ${prossima}. Il lavoro fatto è salvato: aggiungi budget e riprende da qui.`);
    e.budget = true; throw e;
  }
}

// Legge la risposta in streaming: arriva a pezzi, così le risposte lunghe (anche 10+ minuti) non vanno in timeout
async function leggiStream(r) {
  const blocchi = [], json = {};
  let stop = null, usage = {}, buf = '', dettagli = null;
  const dec = new TextDecoder();
  for await (const pezzo of r.body) {
    buf += dec.decode(pezzo, { stream: true });
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const ev = buf.slice(0, i); buf = buf.slice(i + 2);
      const riga = ev.split('\n').find((l) => l.startsWith('data:'));
      if (!riga) continue;
      const d = JSON.parse(riga.slice(5));
      if (d.type === 'message_start') usage = { ...d.message.usage };
      else if (d.type === 'content_block_start') {
        blocchi[d.index] = { ...d.content_block };
        if ('input' in d.content_block) json[d.index] = '';
      } else if (d.type === 'content_block_delta') {
        const b = blocchi[d.index], x = d.delta;
        if (x.type === 'text_delta') b.text = (b.text || '') + x.text;
        else if (x.type === 'input_json_delta') json[d.index] += x.partial_json;
        else if (x.type === 'citations_delta') (b.citations ||= []).push(x.citation);
        else if (x.type === 'thinking_delta') b.thinking = (b.thinking || '') + x.thinking;
        else if (x.type === 'signature_delta') b.signature = x.signature;
      } else if (d.type === 'content_block_stop') {
        if (json[d.index] !== undefined) blocchi[d.index].input = json[d.index] ? JSON.parse(json[d.index]) : {};
      } else if (d.type === 'message_delta') {
        stop = d.delta.stop_reason;
        if (d.delta.stop_details) dettagli = d.delta.stop_details;
        usage = { ...usage, ...d.usage };
      } else if (d.type === 'error') throw new Error(`Claude stream: ${JSON.stringify(d.error).slice(0, 300)}`);
    }
  }
  if (!stop) throw new Error('Stream interrotto prima della fine');
  return { content: blocchi.filter(Boolean), stop_reason: stop, usage, stop_details: dettagli };
}

export async function chiedi({ model = MODELLI.lavora, system, content, tools, max_tokens = 8000, _tentativo = 0 }) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('Manca il segreto ANTHROPIC_API_KEY');
  // freno di sicurezza solo contro spese fuori controllo (il doppio del previsto): il tetto normale si controlla tra una fase e l'altra
  if (costoStimato() >= limite.usd * 2) { const e = new Error(`Spesa fuori controllo: ${costoStimato()} $ (previsti ${limite.usd} $). Mi fermo.`); e.budget = true; throw e; }
  const messages = [{ role: 'user', content }];
  let accumulato = '', continuazioni = 0;
  for (let giro = 0; giro < 16; giro++) {
    let j, ultimo;
    for (let t = 0; t < 5 && !j; t++) {
      try {
        const r = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
          body: JSON.stringify({ model, max_tokens, system, messages, stream: true, ...(tools ? { tools } : {}) }),
        });
        if (r.status === 429 || r.status === 529 || r.status >= 500) throw new Error(`Claude ${r.status}`);
        if (!r.ok) { const e = new Error(`Claude ${r.status}: ${(await r.text()).slice(0, 300)}`); e.fatale = true; throw e; }
        j = await leggiStream(r);
      } catch (e) {
        if (e.fatale) throw e;
        ultimo = e;
        console.log(`  Claude: ${e.message}, riprovo (${t + 1}/5)`);
        await attendi(5000 * (t + 1));
      }
    }
    if (!j) throw ultimo;
    spesa.input += j.usage?.input_tokens || 0;
    spesa.output += j.usage?.output_tokens || 0;
    { const [pi, po] = PREZZI[model] || [4, 20]; const tin = j.usage?.input_tokens || 0; spesa.usd += tin / 1e6 * (tin > 100000 && model.includes('haiku') ? 0.5 : pi) + (j.usage?.output_tokens || 0) / 1e6 * (tin > 100000 && model.includes('haiku') ? 2.5 : po); }
    spesa.ricerche += j.usage?.server_tool_use?.web_search_requests || 0;
    messages.push({ role: 'assistant', content: j.content });
    if (j.stop_reason === 'pause_turn') continue; // la ricerca web non ha finito: si riprende da dove era
    const testo = j.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n');
    accumulato += testo;
    if (j.stop_reason === 'max_tokens') {
      if (++continuazioni > 3) throw new Error('Risposta troppo lunga anche dopo 3 continuazioni');
      messages.push({ role: 'user', content: 'Continua esattamente da dove ti sei interrotto, senza ripetere niente e senza commenti.' });
      continue;
    }
    if (!accumulato.trim()) {
      // risposta vuota (rifiuto del modello o solo blocchi non di testo): si dice perché e, se era il modello di punta, si riprova una volta con l'altro
      const tipi = j.content.map((b) => b.type).join(',') || 'nessuno';
      console.log(`  Claude: risposta senza testo (stop: ${j.stop_reason}, blocchi: ${tipi}, token out: ${j.usage?.output_tokens}${j.stop_details ? ', dettagli: ' + JSON.stringify(j.stop_details).slice(0, 300) : ''})`);
      // un rifiuto a volte è casuale: si riprova una volta uguale, poi con l'altro modello
      if (_tentativo === 0) return chiedi({ model, system, content, tools, max_tokens, _tentativo: 1 });
      if (_tentativo === 1) return chiedi({ model: model === MODELLI.lavora ? MODELLI.ragiona : MODELLI.lavora, system, content, tools, max_tokens: Math.min(max_tokens, 64000), _tentativo: 2 });
      throw new Error(`Claude ha risposto senza testo (stop: ${j.stop_reason}, blocchi: ${tipi})`);
    }
    return accumulato;
  }
  throw new Error('Claude non ha concluso la risposta');
}

// Estrae il JSON dalla risposta. Le risposte lunghe arrivano in più pezzi (continuazioni dopo max_tokens) e un pezzo
// può chiudere o riaprire il blocco ```json a metà: prima si prova il blocco classico, poi si tolgono tutte le recinzioni.
export function estraiJSON(testo) {
  const taglia = (s) => {
    const a = Math.min(...['{', '['].map((c) => (s.indexOf(c) < 0 ? Infinity : s.indexOf(c))));
    return s.slice(a, Math.max(s.lastIndexOf('}'), s.lastIndexOf(']')) + 1);
  };
  const m = testo.match(/```json\s*([\s\S]*?)```/);
  if (m) { try { return JSON.parse(m[1]); } catch { /* blocco spezzato da una continuazione: si riprova sotto */ } }
  const s = taglia(testo.replace(/```(?:json)?/g, ''));
  try { return JSON.parse(s); } catch (e) { throw new Error(`JSON non leggibile (${testo.length} caratteri): ${e.message}`); }
}

export const costoStimato = () => +(spesa.usd + spesa.ricerche * 0.01).toFixed(2); // costo reale per modello + ricerche web
