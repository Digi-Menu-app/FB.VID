// L'Ufficio: scena animata in cui ogni agente ha la sua scrivania.
// Gli omini lavorano, si alzano, portano il lavoro al collega successivo.
// Numero di agenti libero: le postazioni si dispongono da sole (4 per fila).

const NS = 'http://www.w3.org/2000/svg';
const W = 1200, S = 0.8, PER_FILA = 4, PASSO_FILA = 300, Y0 = 300;
const PELLE = ['#f1c7a3', '#d9a27c', '#b97f57', '#8d5a3b', '#f4d2b8', '#c98e66', '#e8b48f'];
const CAPELLI = ['#2b1d14', '#5a3a22', '#111111', '#8a5a2b', '#3d2b1f', '#a0a0a0', '#6b3f1f'];

const el = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
};
const scurisci = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (s) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f)));
  return `rgb(${c(16)},${c(8)},${c(0)})`;
};
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const attendi = (ms) => new Promise((r) => setTimeout(r, ms));

export class Ufficio {
  constructor(contenitore, { onSeleziona } = {}) {
    this.box = contenitore;
    this.onSeleziona = onSeleziona;
    this.agenti = [];
    this.postazioni = new Map();
    this.coda = Promise.resolve();
    this.box.classList.add('ufficio');
    this.box.innerHTML = '';
    this.svg = el('svg', { class: 'ufficio-svg', preserveAspectRatio: 'xMidYMin meet' }, this.box);
    this.sovra = document.createElement('div');
    this.sovra.className = 'ufficio-sovra';
    this.box.appendChild(this.sovra);
  }

  // ---------- costruzione scena ----------
  imposta(agenti) {
    this.agenti = [...agenti].sort((a, b) => a.ordine - b.ordine);
    const file = Math.max(1, Math.ceil(this.agenti.length / PER_FILA));
    this.H = Y0 + (file - 1) * PASSO_FILA + 235;
    this.svg.setAttribute('viewBox', `0 0 ${W} ${this.H}`);
    this.svg.innerHTML = '';
    this.sovra.innerHTML = '';
    this.postazioni.clear();
    this._ambiente(file);
    this.livelloFile = [];
    for (let f = 0; f < file; f++) this.livelloFile.push(el('g', {}, this.svg));
    this.livelloCammino = el('g', { class: 'cammino' }, this.svg);
    this.agenti.forEach((a, i) => this._postazione(a, i));
  }

  _pos(i) {
    const fila = Math.floor(i / PER_FILA);
    const inFila = Math.min(PER_FILA, this.agenti.length - fila * PER_FILA);
    const passo = 280;
    const x0 = W / 2 - ((inFila - 1) * passo) / 2;
    return { x: x0 + (i % PER_FILA) * passo, y: Y0 + fila * PASSO_FILA, fila };
  }

  _ambiente(file) {
    const d = el('defs', {}, this.svg);
    d.innerHTML = `
      <linearGradient id="u-muro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d1a17"/><stop offset="1" stop-color="#14120f"/></linearGradient>
      <linearGradient id="u-pav" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#201b16"/><stop offset="1" stop-color="#0f0d0b"/></linearGradient>
      <linearGradient id="u-fin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e2a3d"/><stop offset="1" stop-color="#3a3044"/></linearGradient>
      <radialGradient id="u-luce" cx="0.5" cy="0" r="0.8"><stop offset="0" stop-color="#d4a24c" stop-opacity=".16"/><stop offset="1" stop-color="#d4a24c" stop-opacity="0"/></radialGradient>
      <linearGradient id="u-legno" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b4a2e"/><stop offset="1" stop-color="#4a321f"/></linearGradient>
      <filter id="u-glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="6"/></filter>`;
    el('rect', { x: 0, y: 0, width: W, height: 200, fill: 'url(#u-muro)' }, this.svg);
    el('rect', { x: 0, y: 200, width: W, height: this.H - 200, fill: 'url(#u-pav)' }, this.svg);
    // assi del parquet in prospettiva
    const assi = el('g', { stroke: '#2a231c', 'stroke-width': 1, opacity: .7 }, this.svg);
    for (let i = -10; i <= 22; i++) el('line', { x1: W / 2 + i * 60, y1: 200, x2: W / 2 + i * 160 - 600, y2: this.H }, assi);
    el('line', { x1: 0, y1: 200, x2: W, y2: 200, stroke: '#3a2f24', 'stroke-width': 3 }, this.svg);
    // finestre con la città
    [[90, 330], [870, 1110]].forEach(([a, b]) => {
      const g = el('g', {}, this.svg);
      el('rect', { x: a, y: 34, width: b - a, height: 130, rx: 6, fill: 'url(#u-fin)', stroke: '#3a3128', 'stroke-width': 6 }, g);
      let x = a + 6;
      while (x < b - 10) {
        const w = 18 + (hash(String(x)) % 26), h = 30 + (hash(String(x * 7)) % 70);
        el('rect', { x, y: 164 - h, width: w, height: h, fill: '#141a26' }, g);
        for (let yy = 164 - h + 8; yy < 158; yy += 12) if (hash(`${x}-${yy}`) % 3 === 0) el('rect', { x: x + 5, y: yy, width: 4, height: 5, fill: '#d4a24c', opacity: .6 }, g);
        x += w + 4;
      }
      el('line', { x1: (a + b) / 2, y1: 34, x2: (a + b) / 2, y2: 164, stroke: '#3a3128', 'stroke-width': 5 }, g);
    });
    // insegna
    const ins = el('g', {}, this.svg);
    el('rect', { x: 440, y: 58, width: 320, height: 78, rx: 8, fill: '#15120f', stroke: '#3a3128' }, ins);
    const t1 = el('text', { x: 600, y: 98, 'text-anchor': 'middle', 'font-family': 'Playfair Display, serif', 'font-weight': 900, 'font-size': 30, fill: '#f4efe6' }, ins); t1.textContent = 'FABBRICA';
    const t2 = el('text', { x: 600, y: 124, 'text-anchor': 'middle', 'font-family': 'Inter, sans-serif', 'font-weight': 600, 'font-size': 13, 'letter-spacing': 9, fill: '#d4a24c' }, ins); t2.textContent = 'VIDEO';
    el('rect', { x: 0, y: 0, width: W, height: this.H, fill: 'url(#u-luce)' }, this.svg);
    // pianta e libreria
    const p = el('g', { transform: 'translate(40,200)' }, this.svg);
    el('path', { d: 'M-14 0 L14 0 L10 34 L-10 34 Z', fill: '#5a3f2a' }, p);
    [[-20, -50], [0, -64], [18, -46], [-8, -36], [12, -30]].forEach(([x, y]) => el('ellipse', { cx: x, cy: y + 10, rx: 12, ry: 26, fill: '#2f5a3a', transform: `rotate(${x} ${x} ${y + 10})` }, p));
    const lib = el('g', { transform: 'translate(1150,120)' }, this.svg);
    el('rect', { x: -30, y: 0, width: 60, height: 80, fill: '#3a2a1c' }, lib);
    ['#7c8cf0', '#d4a24c', '#b8432f', '#5fb37a', '#c77dba', '#5b9bd5'].forEach((c, i) => el('rect', { x: -26 + (i % 3) * 18, y: 6 + Math.floor(i / 3) * 38, width: 12, height: 30, fill: c, opacity: .8 }, lib));
  }

  _postazione(a, i) {
    const { x, y, fila } = this._pos(i);
    const h = hash(a.codice);
    const pelle = PELLE[h % PELLE.length], capelli = CAPELLI[(h >> 3) % CAPELLI.length];
    const g = el('g', { class: 'post attesa', transform: `translate(${x},${y}) scale(${S})`, 'data-codice': a.codice, tabindex: 0, role: 'button', 'aria-label': a.nome }, this.livelloFile[fila]);
    g.style.setProperty('--c', a.colore);
    el('ellipse', { cx: 0, cy: 92, rx: 150, ry: 16, fill: '#000', opacity: .35 }, g);
    el('ellipse', { class: 'alone', cx: 0, cy: 20, rx: 170, ry: 120, fill: a.colore, opacity: 0, filter: 'url(#u-glow)' }, g);
    // sedia
    el('rect', { x: -48, y: -128, width: 96, height: 110, rx: 16, fill: '#22201e', stroke: '#2e2b28' }, g);
    // omino seduto
    const om = el('g', { class: 'omino' }, g);
    const busto = el('g', { class: 'busto' }, om);
    el('rect', { x: -40, y: -82, width: 80, height: 90, rx: 28, fill: a.colore }, busto);
    el('path', { d: 'M-12 -82 L0 -66 L12 -82 Z', fill: scurisci(a.colore, .7) }, busto);
    el('rect', { x: -8, y: -96, width: 16, height: 16, fill: pelle }, busto);
    const testa = el('g', { class: 'testa' }, busto);
    el('circle', { cx: 0, cy: -118, r: 25, fill: pelle }, testa);
    const tipo = h % 3;
    if (tipo === 0) el('path', { d: 'M-25 -118 Q-26 -146 0 -146 Q26 -146 25 -118 Q18 -134 0 -134 Q-18 -134 -25 -118 Z', fill: capelli }, testa);
    if (tipo === 1) el('path', { d: 'M-27 -112 Q-30 -148 0 -147 Q30 -148 27 -112 L24 -96 Q22 -128 0 -132 Q-22 -128 -24 -96 Z', fill: capelli }, testa);
    if (tipo === 2) { el('path', { d: 'M-25 -120 Q-24 -146 0 -145 Q24 -146 25 -120 Q10 -130 -4 -128 Q-18 -126 -25 -120 Z', fill: capelli }, testa); el('circle', { cx: 0, cy: -146, r: 9, fill: capelli }, testa); }
    const occhi = el('g', { class: 'occhi' }, testa);
    el('circle', { cx: -9, cy: -116, r: 2.6, fill: '#1a1410' }, occhi);
    el('circle', { cx: 9, cy: -116, r: 2.6, fill: '#1a1410' }, occhi);
    el('path', { class: 'bocca', d: 'M-6 -104 Q0 -100 6 -104', stroke: '#6b3a2a', 'stroke-width': 2, fill: 'none', 'stroke-linecap': 'round' }, testa);
    // braccia
    const bs = el('g', { class: 'braccio sx' }, om);
    el('path', { d: 'M-34 -70 Q-56 -40 -50 -8', stroke: a.colore, 'stroke-width': 18, fill: 'none', 'stroke-linecap': 'round' }, bs);
    el('circle', { cx: -50, cy: -6, r: 9, fill: pelle }, bs);
    const bd = el('g', { class: 'braccio dx' }, om);
    el('path', { d: 'M34 -70 Q56 -40 50 -8', stroke: a.colore, 'stroke-width': 18, fill: 'none', 'stroke-linecap': 'round' }, bd);
    el('circle', { cx: 50, cy: -6, r: 9, fill: pelle }, bd);
    // scrivania
    el('path', { d: 'M-122 0 L122 0 L136 20 L-136 20 Z', fill: '#7a5636' }, g);
    el('rect', { x: -136, y: 20, width: 272, height: 64, fill: 'url(#u-legno)' }, g);
    el('rect', { x: -136, y: 20, width: 272, height: 4, fill: '#8a6442' }, g);
    // portatile (visto da dietro)
    el('rect', { x: -46, y: -66, width: 92, height: 62, rx: 7, fill: '#2a2c31', stroke: '#3a3d44' }, g);
    el('rect', { x: -52, y: -4, width: 104, height: 6, rx: 2, fill: '#3a3d44' }, g);
    el('circle', { class: 'logo-glow', cx: 0, cy: -35, r: 16, fill: a.colore, opacity: 0, filter: 'url(#u-glow)' }, g);
    el('circle', { class: 'logo', cx: 0, cy: -35, r: 7, fill: a.colore, opacity: .3 }, g);
    // oggetti
    const fogli = el('g', { class: 'fogli' }, g);
    [0, 1, 2].forEach((k) => el('rect', { x: -112 + k, y: -10 - k * 4, width: 44, height: 10, rx: 1, fill: '#e8e1d2', stroke: '#c9c0ac', transform: `rotate(${-4 + k * 3} -90 -6)` }, fogli));
    el('rect', { x: 84, y: -24, width: 20, height: 24, rx: 3, fill: '#efe6d2' }, g);
    el('path', { d: 'M104 -18 q10 0 10 7 q0 7 -10 7', stroke: '#efe6d2', 'stroke-width': 3, fill: 'none' }, g);
    const vap = el('g', { class: 'vapore' }, g);
    el('path', { d: 'M90 -30 q-4 -8 0 -14 q4 -6 0 -12', stroke: '#fff', 'stroke-width': 2, fill: 'none', opacity: .35 }, vap);
    el('path', { d: 'M98 -30 q-4 -8 0 -14 q4 -6 0 -12', stroke: '#fff', 'stroke-width': 2, fill: 'none', opacity: .25 }, vap);
    // cartellina consegnata
    el('rect', { class: 'cartella', x: -96, y: -18, width: 46, height: 14, rx: 2, fill: '#d4a24c', opacity: 0 }, g);
    // segnali di stato
    const badge = el('g', { class: 'badge', transform: 'translate(46,-160)' }, g);
    el('circle', { r: 17, fill: '#16301f', stroke: '#5fb37a', 'stroke-width': 2, class: 'b-ok' }, badge);
    el('path', { d: 'M-7 0 L-2 6 L8 -6', stroke: '#5fb37a', 'stroke-width': 3.5, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'b-ok' }, badge);
    el('circle', { r: 17, fill: '#3a1a14', stroke: '#d0634e', 'stroke-width': 2, class: 'b-err' }, badge);
    const ex = el('text', { y: 7, 'text-anchor': 'middle', 'font-size': 22, 'font-weight': 800, fill: '#d0634e', class: 'b-err', 'font-family': 'Inter' }, badge); ex.textContent = '!';
    const zz = el('text', { class: 'zz', x: 30, y: -150, 'font-family': 'Inter', 'font-weight': 700, 'font-size': 18, fill: '#8a857c' }, g); zz.textContent = 'z';

    // targhetta + fumetto (HTML sopra la scena)
    const tg = document.createElement('div');
    tg.className = 'targa';
    tg.innerHTML = `<b>${a.nome}</b><span class="pill">in attesa</span><i class="prog"><i></i></i>`;
    tg.title = a.ruolo;
    this._piazza(tg, x, y + 28 * S);
    const fu = document.createElement('div');
    fu.className = 'fumetto';
    this._piazza(fu, x, y - 168 * S);
    this.sovra.append(tg, fu);

    const sel = () => this.onSeleziona && this.onSeleziona(a.codice);
    g.addEventListener('click', sel);
    g.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && sel());
    tg.addEventListener('click', sel);
    this.postazioni.set(a.codice, { g, tg, fu, x, y, fila, a, pelle, capelli, stato: 'in_attesa' });
  }

  _piazza(nodo, x, y) {
    nodo.style.left = `${(x / W) * 100}%`;
    nodo.style.top = `${(y / this.H) * 100}%`;
  }

  // ---------- stato ----------
  stato(codice, { stato, progresso = 0, messaggio } = {}) {
    const p = this.postazioni.get(codice);
    if (!p) return;
    if (stato) {
      p.stato = stato;
      p.g.classList.remove('attesa', 'lavoro', 'fatto', 'errore');
      p.g.classList.add({ in_attesa: 'attesa', al_lavoro: 'lavoro', fatto: 'fatto', errore: 'errore' }[stato]);
      p.tg.dataset.stato = stato;
      p.tg.querySelector('.pill').textContent = { in_attesa: 'in attesa', al_lavoro: 'al lavoro', fatto: 'fatto', errore: 'errore' }[stato];
    }
    p.tg.querySelector('.prog i').style.width = `${p.stato === 'fatto' ? 100 : p.stato === 'al_lavoro' ? progresso : 0}%`;
    if (messaggio !== undefined) this.fumetto(codice, messaggio);
    else if (p.stato !== 'al_lavoro' && p.stato !== 'errore') this.fumetto(codice, null);
  }

  fumetto(codice, testo) {
    const p = this.postazioni.get(codice);
    if (!p) return;
    if (!testo) { p.fu.classList.remove('vis'); return; }
    p.fu.textContent = testo;
    p.fu.classList.toggle('scrive', p.stato === 'al_lavoro');
    p.fu.classList.add('vis');
  }

  evidenzia(codice) {
    this.postazioni.forEach((p, k) => { p.g.classList.toggle('scelta', k === codice); p.tg.classList.toggle('scelta', k === codice); });
  }

  // ---------- consegna: l'omino si alza e porta la cartella al collega ----------
  consegna(da, a) {
    this.coda = this.coda.then(() => this._consegna(da, a)).catch(() => {});
    return this.coda;
  }

  async _consegna(da, a) {
    const A = this.postazioni.get(da), B = this.postazioni.get(a);
    if (!A || !B || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const corridoio = (p) => p.y + 84 * S + 152;
    const percorso = [[A.x, corridoio(A)]];
    if (A.fila !== B.fila) {
      const xs = B.x + 140; // passa nel varco tra le scrivanie
      percorso.push([xs, corridoio(A)], [xs, corridoio(B)]);
    }
    percorso.push([B.x, corridoio(B)]);

    const w = this._camminatore(A);
    A.g.classList.add('vuota');
    w.setAttribute('transform', `translate(${A.x},${corridoio(A)}) scale(${S * 0.9})`);
    await attendi(250);
    w.classList.add('cammina');
    let [cx, cy] = percorso[0];
    for (const [nx, ny] of percorso.slice(1)) { await this._vai(w, cx, cy, nx, ny); cx = nx; cy = ny; }
    w.classList.remove('cammina');
    w.querySelector('.porta').style.opacity = 0;
    B.g.querySelector('.cartella').style.opacity = 1;
    B.g.classList.add('riceve');
    await attendi(650);
    B.g.classList.remove('riceve');
    w.classList.add('cammina');
    w.classList.add('ritorno');
    for (const [nx, ny] of percorso.slice(0, -1).reverse()) { await this._vai(w, cx, cy, nx, ny); cx = nx; cy = ny; }
    w.remove();
    A.g.classList.remove('vuota');
    setTimeout(() => { const c = B.g.querySelector('.cartella'); if (c) c.style.opacity = 0; }, 2500);
  }

  _vai(w, x1, y1, x2, y2) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const dur = Math.max(250, dist / 0.24);
    w.classList.toggle('sx', x2 < x1);
    return new Promise((ok) => {
      const t0 = performance.now();
      const passo = (t) => {
        const k = Math.min(1, (t - t0) / dur);
        const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        w.setAttribute('transform', `translate(${x1 + (x2 - x1) * e},${y1 + (y2 - y1) * e}) scale(${S * 0.9})`);
        k < 1 ? requestAnimationFrame(passo) : ok();
      };
      requestAnimationFrame(passo);
    });
  }

  _camminatore(p) {
    const c = p.a.colore;
    const w = el('g', { class: 'camminatore' }, this.livelloCammino);
    el('ellipse', { cx: 0, cy: 2, rx: 30, ry: 7, fill: '#000', opacity: .35 }, w);
    const corpo = el('g', { class: 'corpo' }, w);
    const gs = el('g', { class: 'gamba sx' }, corpo); el('rect', { x: -16, y: -72, width: 14, height: 72, rx: 7, fill: '#2b2f3a' }, gs); el('rect', { x: -20, y: -6, width: 22, height: 8, rx: 4, fill: '#15171c' }, gs);
    const gd = el('g', { class: 'gamba dx' }, corpo); el('rect', { x: 2, y: -72, width: 14, height: 72, rx: 7, fill: '#2b2f3a' }, gd); el('rect', { x: -2, y: -6, width: 22, height: 8, rx: 4, fill: '#15171c' }, gd);
    const bs = el('g', { class: 'braccio-c sx' }, corpo); el('rect', { x: -36, y: -140, width: 13, height: 64, rx: 6.5, fill: c }, bs);
    el('rect', { x: -26, y: -150, width: 52, height: 84, rx: 20, fill: c }, corpo);
    el('rect', { x: -7, y: -162, width: 14, height: 14, fill: p.pelle }, corpo);
    el('circle', { cx: 0, cy: -178, r: 22, fill: p.pelle }, corpo);
    el('path', { d: 'M-22 -180 Q-22 -204 0 -204 Q22 -204 22 -180 Q14 -192 0 -192 Q-14 -192 -22 -180 Z', fill: p.capelli }, corpo);
    el('circle', { cx: -7, cy: -177, r: 2.4, fill: '#1a1410' }, corpo);
    el('circle', { cx: 7, cy: -177, r: 2.4, fill: '#1a1410' }, corpo);
    const porta = el('g', { class: 'porta' }, corpo);
    el('rect', { x: -22, y: -124, width: 44, height: 32, rx: 3, fill: '#d4a24c', stroke: '#8a6424' }, porta);
    el('rect', { x: -22, y: -128, width: 18, height: 6, rx: 2, fill: '#c08f3e' }, porta);
    const bd = el('g', { class: 'braccio-c dx' }, corpo); el('rect', { x: 23, y: -140, width: 13, height: 64, rx: 6.5, fill: c }, bd);
    return w;
  }
}
