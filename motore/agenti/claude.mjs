// Chiamate all'API di Claude per gli agenti di FB.VID (fetch diretto, nessuna libreria).
export const MODELLI = {
  ragiona: 'claude-opus-5-5',   // sceneggiatura e regia: qualità prima di tutto
  lavora: 'claude-sonnet-5-5',  // ricerca e controllo immagini
};

const attendi = (ms) => new Promise((r) => setTimeout(r, ms));
export const spesa = { input: 0, output: 0, ricerche: 0 };

export async function chiedi({ model = MODELLI.lavora, system, content, tools, max_tokens = 8000 }) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('Manca il segreto ANTHROPIC_API_KEY');
  const messages = [{ role: 'user', content }];
  let accumulato = '', continuazioni = 0;
  for (let giro = 0; giro < 16; giro++) {
    let r;
    for (let t = 0; t < 5; t++) {
      r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({ model, max_tokens, system, messages, ...(tools ? { tools } : {}) }),
      });
      if (r.status !== 429 && r.status !== 529 && r.status < 500) break;
      await attendi(4000 * (t + 1));
    }
    if (!r.ok) throw new Error(`Claude ${r.status}: ${(await r.text()).slice(0, 300)}`);
    const j = await r.json();
    spesa.input += j.usage?.input_tokens || 0;
    spesa.output += j.usage?.output_tokens || 0;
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
    return accumulato;
  }
  throw new Error('Claude non ha concluso la risposta');
}

// Estrae il JSON dalla risposta (blocco ```json o primo oggetto/array)
export function estraiJSON(testo) {
  const m = testo.match(/```json\s*([\s\S]*?)```/);
  let s = m ? m[1] : testo;
  if (!m) { const a = Math.min(...['{', '['].map((c) => (s.indexOf(c) < 0 ? Infinity : s.indexOf(c)))); s = s.slice(a, Math.max(s.lastIndexOf('}'), s.lastIndexOf(']')) + 1); }
  return JSON.parse(s);
}

export const costoStimato = () => +(spesa.input / 1e6 * 3 + spesa.output / 1e6 * 15 + spesa.ricerche * 0.01).toFixed(2); // stima prudente in $
