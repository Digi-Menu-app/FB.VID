// FB.VID — Sala di controllo.
// Al centro il Cervello (rete neurale 3D che coordina tutto), intorno gli agenti come nuclei di energia.
// Quando un agente finisce, il lavoro viaggia come impulso di luce: agente → Cervello → agente successivo.
// Numero di agenti libero: si dispongono da soli su un'ellisse.

const TAU = Math.PI * 2;
const REPARTI = { youtube: { nome: 'YOUTUBE', colore: '#ff4040' }, tiktok: { nome: 'TIKTOK', colore: '#25f4ee' }, instagram: { nome: 'INSTAGRAM', colore: '#e1306c' } };
const ICONE = {
  ricercatore: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
  sceneggiatore: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
  regista: '<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M3 9l3-5h4l-3 5M10 9l3-5h4l-3 5"/>',
  voce: '<path d="M4 12h2M8 8v8M12 5v14M16 8v8M20 11v2"/>',
  archivista: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  montatore: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18M3 15h18M8 5v4M16 5v4M8 15v4M16 15v4"/>',
  controllo: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  _: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',
};
const hex2rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgba = (h, a) => { const [r, g, b] = hex2rgb(h); return `rgba(${r},${g},${b},${a})`; };
const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;

export class Sala {
  constructor(box, { onSeleziona } = {}) {
    this.box = box;
    this.onSeleziona = onSeleziona;
    this.nodi = [];
    this.impulsi = [];
    this.onde = [];
    this.coda = Promise.resolve();
    this.sel = null;
    this.t0 = performance.now();
    this.cervello = { stato: 'ascolto', testo: 'In ascolto', battito: 0 };
    this.lento = matchMedia('(prefers-reduced-motion: reduce)').matches;

    box.classList.add('sala');
    box.innerHTML = '';
    this.cv = document.createElement('canvas');
    this.ctx = this.cv.getContext('2d');
    this.sovra = document.createElement('div');
    this.sovra.className = 'sala-sovra';
    box.append(this.cv, this.sovra);

    this.etCervello = document.createElement('div');
    this.etCervello.className = 'et-cervello';
    this.etCervello.innerHTML = '<b>CERVELLO</b><span>In ascolto</span>';
    this.etCervello.onclick = () => this.onSeleziona?.('cervello');
    this.sovra.appendChild(this.etCervello);

    this._sfera();
    this._polvere();
    this.ro = new ResizeObserver(() => this._misura());
    this.ro.observe(box);
    this.cv.addEventListener('click', (e) => this._clic(e));
    this.cv.addEventListener('mousemove', (e) => { this.cv.style.cursor = this._colpito(e) ? 'pointer' : 'default'; });
    this._misura();
    this._ciclo = this._ciclo.bind(this);
    this.raf = requestAnimationFrame(this._ciclo);
  }

  distruggi() { cancelAnimationFrame(this.raf); this.ro.disconnect(); this.morto = true; }

  // ---------- costruzione ----------
  _sfera() {
    const n = 150, pts = [];
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963;
      const j = 0.86 + ((i * 7919) % 100) / 100 * 0.18; // leggera irregolarità organica
      pts.push([Math.cos(th) * r * j, y * j, Math.sin(th) * r * j]);
    }
    const link = [];
    for (let i = 0; i < n; i++) for (let k = i + 1; k < n; k++) {
      const d = Math.hypot(pts[i][0] - pts[k][0], pts[i][1] - pts[k][1], pts[i][2] - pts[k][2]);
      if (d < 0.36) link.push([i, k]);
    }
    this.punti = pts; this.linkSfera = link;
    this.sinapsi = Array.from({ length: 10 }, (_, i) => ({ l: (i * 37) % link.length, t: Math.random(), v: 0.5 + Math.random() }));
  }

  _polvere() {
    this.pol = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.4 + .3, v: Math.random() * .00012 + .00003, a: Math.random() * .4 + .1 }));
  }

  imposta(agenti) {
    const ordineRep = Object.keys(REPARTI);
    this.agenti = [...agenti].sort((a, b) => ordineRep.indexOf(a.reparto || 'youtube') - ordineRep.indexOf(b.reparto || 'youtube') || a.ordine - b.ordine);
    this.sovra.querySelectorAll('.et-agente,.fum,.ic-agente,.et-reparto').forEach((n) => n.remove());
    // angoli: ogni reparto occupa un settore, YouTube centrato in alto
    const gruppi = ordineRep.map((r) => this.agenti.filter((a) => (a.reparto || 'youtube') === r)).filter((g) => g.length);
    const GAP = gruppi.length > 1 ? 0.9 : 0;
    const passo = TAU / (this.agenti.length + GAP * gruppi.length);
    let ang = -Math.PI / 2 - ((gruppi[0]?.length || 1) - 1) / 2 * passo;
    this.angoli = new Map(); this.settori = [];
    gruppi.forEach((g) => {
      const da = ang;
      g.forEach((a) => { this.angoli.set(a.codice, ang); ang += passo; });
      const r = g[0].reparto || 'youtube';
      const et = document.createElement('div');
      et.className = 'et-reparto';
      et.textContent = REPARTI[r].nome;
      et.style.setProperty('--c', REPARTI[r].colore);
      this.sovra.appendChild(et);
      this.settori.push({ r, da: da - passo * 0.42, a: ang - passo + passo * 0.42, et, colore: REPARTI[r].colore, multi: gruppi.length > 1 });
      ang += GAP * passo;
    });
    this.nodi = this.agenti.map((a) => {
      const et = document.createElement('div');
      et.className = 'et-agente';
      et.innerHTML = `<b>${a.nome}</b><span><i></i><em>in attesa</em></span>`;
      et.onclick = () => this.onSeleziona?.(a.codice);
      const ic = document.createElement('div');
      ic.className = 'ic-agente';
      ic.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICONE[a.codice] || ICONE._}</svg>`;
      ic.style.color = a.colore;
      ic.onclick = () => this.onSeleziona?.(a.codice);
      const fu = document.createElement('div');
      fu.className = 'fum';
      fu.style.setProperty('--c', a.colore);
      this.sovra.append(ic, et, fu);
      return { a, et, ic, fu, stato: 'in_attesa', prog: 0, progVis: 0, energia: 0.25, flash: 0, rot: Math.random() * TAU, scossa: 0 };
    });
    this._misura();
  }

  _misura() {
    const w = this.box.clientWidth || this.box.parentElement?.clientWidth || 900;
    const comp = w < 640; // telefono: anello verticale, nodi più piccoli
    this.comp = comp;
    this.box.classList.toggle('compatta', comp);
    const h = comp ? Math.round(Math.max(430, Math.min(w * 1.3, (window.innerHeight || 800) * 0.66))) : Math.round(Math.max(500, Math.min(820, w * 0.7)));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = w; this.h = h; this.dpr = dpr;
    this.cv.width = w * dpr; this.cv.height = h * dpr;
    this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
    this.box.style.height = h + 'px';
    this.cx = w / 2; this.cy = h / 2 + 6;
    const R = comp ? w * 0.26 : Math.min(w * 0.33, h * 0.35);
    this.R = R;
    this.kx = comp ? (w * 0.375) / R : 1.42;
    this.ky = comp ? (h * 0.385) / R : 0.98;
    this.rb = comp ? Math.min(w * 0.13, h * 0.11) : R * 0.34;
    this.ra = comp ? Math.max(15, Math.min(21, w * 0.048)) : Math.max(24, Math.min(40, R * 0.12));
    const n = this.nodi.length;
    (this.settori || []).forEach((st) => {
      const m = (st.da + st.a) / 2;
      const dentro = Math.sin(m) > 0.2; // in basso l'etichetta va verso il centro per non coprire gli agenti
      const k = dentro ? 0.6 : 1.24;
      st.et.style.left = this.cx + Math.cos(m) * R * 1.42 * (dentro ? 0.72 : 1.2) + 'px';
      st.et.style.top = this.cy + Math.sin(m) * R * 0.98 * k + 'px';
      st.et.style.display = st.multi && !comp ? '' : 'none';
    });
    this.nodi.forEach((nd, i) => {
      const ang = this.angoli?.get(nd.a.codice) ?? -Math.PI / 2 + (i / n) * TAU;
      nd.x = this.cx + Math.cos(ang) * R * this.kx;
      nd.y = this.cy + Math.sin(ang) * R * this.ky;
      nd.ang = ang;
      nd.et.style.left = nd.x + 'px'; nd.et.style.top = (nd.y + this.ra + (comp ? 6 : 14)) + 'px';
      nd.ic.style.left = nd.x + 'px'; nd.ic.style.top = nd.y + 'px';
      nd.ic.style.width = nd.ic.style.height = this.ra * 1.15 + 'px';
      nd.fu.style.left = nd.x + 'px';
      const sopra = nd.y < this.cy - 10;
      nd.fu.classList.toggle('giu', sopra);
      nd.fu.style.top = (sopra ? nd.y + this.ra + 58 : nd.y - this.ra - 26) + 'px';
    });
    this.etCervello.style.left = this.cx + 'px';
    this.etCervello.style.top = (this.cy + this.rb + (comp ? 14 : 22)) + 'px';
  }

  _colpito(e) {
    const r = this.cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (Math.hypot(x - this.cx, y - this.cy) < this.rb * 1.1) return 'cervello';
    const nd = this.nodi.find((n) => Math.hypot(x - n.x, y - n.y) < this.ra * (this.comp ? 2.1 : 1.5));
    return nd?.a.codice || null;
  }
  _clic(e) { const c = this._colpito(e); if (c) this.onSeleziona?.(c); }

  // ---------- API ----------
  stato(codice, { stato, progresso = 0, messaggio } = {}) {
    const nd = this.nodi.find((n) => n.a.codice === codice);
    if (!nd) return;
    if (stato && stato !== nd.stato) {
      if (stato === 'fatto') { nd.flash = 1; this.onde.push({ x: nd.x, y: nd.y, t: 0, c: '#5fb37a' }); }
      if (stato === 'errore') { nd.scossa = 1; this.onde.push({ x: nd.x, y: nd.y, t: 0, c: '#e5484d' }); }
      if (stato === 'al_lavoro') { nd.flash = .6; }
      nd.stato = stato;
      nd.et.dataset.stato = stato;
      nd.et.querySelector('em').textContent = { in_attesa: 'in attesa', al_lavoro: 'al lavoro', fatto: 'completato', errore: 'errore' }[stato];
    }
    nd.prog = nd.stato === 'fatto' ? 1 : nd.stato === 'al_lavoro' ? progresso / 100 : nd.stato === 'errore' ? nd.prog : 0;
    if (nd.stato === 'al_lavoro') nd.et.querySelector('em').textContent = this.comp ? `${Math.round(progresso)}%` : `al lavoro · ${Math.round(progresso)}%`;
    if (messaggio !== undefined) this.fumetto(codice, messaggio);
    else if (nd.stato !== 'al_lavoro' && nd.stato !== 'errore') this.fumetto(codice, null);
  }

  fumetto(codice, testo) {
    const nd = this.nodi.find((n) => n.a.codice === codice);
    if (!nd) return;
    if (!testo) return nd.fu.classList.remove('vis');
    nd.fu.textContent = testo;
    nd.fu.classList.add('vis');
  }

  pensiero(testo, stato = 'pensa') {
    this.cervello.testo = testo;
    this.cervello.stato = stato;
    this.cervello.battito = 1;
    this.etCervello.querySelector('span').textContent = testo;
  }

  evidenzia(codice) {
    this.sel = codice;
    this.nodi.forEach((n) => n.et.classList.toggle('scelta', n.a.codice === codice));
    this.etCervello.classList.toggle('scelta', codice === 'cervello');
  }

  consegna(da, a, nota) {
    this.coda = this.coda.then(() => this._consegna(da, a, nota)).catch(() => {});
    return this.coda;
  }

  async _consegna(da, a, nota) {
    const A = this.nodi.find((n) => n.a.codice === da), B = this.nodi.find((n) => n.a.codice === a);
    if (!B) return;
    if (A) await this._impulso(A, null, A.a.colore, 900);
    this.pensiero(nota || `Instrado il lavoro a ${B.a.nome}`);
    this.onde.push({ x: this.cx, y: this.cy, t: 0, c: '#d4a24c', grande: true });
    await new Promise((r) => setTimeout(r, this.lento ? 100 : 420));
    await this._impulso(null, B, B.a.colore, 900);
    B.flash = 1;
    this.onde.push({ x: B.x, y: B.y, t: 0, c: B.a.colore });
  }

  _impulso(da, a, colore, dur) {
    return new Promise((ok) => this.impulsi.push({ da, a, colore, t: 0, dur: this.lento ? 200 : dur, ok, scia: [] }));
  }

  // curva tra cervello e nodo
  _curva(nd) {
    const mx = (this.cx + nd.x) / 2, my = (this.cy + nd.y) / 2;
    const nx = -(nd.y - this.cy), ny = nd.x - this.cx, l = Math.hypot(nx, ny) || 1;
    return { x0: this.cx, y0: this.cy, cx: mx + (nx / l) * 34, cy: my + (ny / l) * 34, x1: nd.x, y1: nd.y };
  }
  _sulla(c, t) {
    const u = 1 - t;
    return [u * u * c.x0 + 2 * u * t * c.cx + t * t * c.x1, u * u * c.y0 + 2 * u * t * c.cy + t * t * c.y1];
  }

  // ---------- disegno ----------
  _ciclo(now) {
    if (this.morto) return;
    const dt = Math.min(50, now - (this.ultimo || now)); this.ultimo = now;
    const T = (now - this.t0) / 1000;
    const c = this.ctx, d = this.dpr;
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clearRect(0, 0, this.w, this.h);
    this._sfondo(c, T);
    this._collegamenti(c, T);
    this._cervello(c, T, dt);
    this.nodi.forEach((nd) => this._nodo(c, nd, T, dt));
    this._impulsiDisegna(c, dt);
    this._ondeDisegna(c, dt);
    this.raf = requestAnimationFrame(this._ciclo);
  }

  _sfondo(c, T) {
    const g = c.createRadialGradient(this.cx, this.cy, 0, this.cx, this.cy, Math.max(this.w, this.h) * .7);
    g.addColorStop(0, '#101420'); g.addColorStop(.55, '#0a0c13'); g.addColorStop(1, '#06070b');
    c.fillStyle = g; c.fillRect(0, 0, this.w, this.h);
    // griglia di punti
    c.fillStyle = 'rgba(140,160,200,.07)';
    const p = 28;
    for (let x = (this.w % p) / 2; x < this.w; x += p) for (let y = (this.h % p) / 2; y < this.h; y += p) c.fillRect(x, y, 1, 1);
    // anelli orbitali attorno al cervello
    c.save(); c.translate(this.cx, this.cy);
    [[1.42, .98, .06], [1.05, .72, .045], [.7, .5, .035]].forEach(([kx, ky, a], i) => {
      c.strokeStyle = `rgba(150,170,220,${a})`; c.lineWidth = 1;
      c.setLineDash(i === 0 ? [] : [2, 6]); c.lineDashOffset = -T * (i + 1) * 6;
      c.beginPath(); c.ellipse(0, 0, this.R * kx * this.kx / 1.42, this.R * ky * this.ky / 0.98, 0, 0, TAU); c.stroke();
    });
    c.setLineDash([]);
    (this.settori || []).forEach((st) => {
      if (!st.multi) return;
      const kx = this.R * this.kx * 1.17, ky = this.R * this.ky * (this.comp ? 1.12 : 1.2);
      c.strokeStyle = rgba(st.colore, .35); c.lineWidth = 2; c.lineCap = 'round';
      c.beginPath(); c.ellipse(0, 0, kx, ky, 0, st.da, st.a); c.stroke();
      const g = c.createRadialGradient(0, 0, 0, 0, 0, kx);
      g.addColorStop(.55, rgba(st.colore, 0)); g.addColorStop(1, rgba(st.colore, .07));
      c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.ellipse(0, 0, kx, ky, 0, st.da, st.a); c.closePath(); c.fill();
    });
    c.restore();
    // polvere
    this.pol.forEach((q) => {
      q.y -= q.v * 16; if (q.y < 0) { q.y = 1; q.x = Math.random(); }
      c.fillStyle = `rgba(200,210,255,${q.a * (0.6 + 0.4 * Math.sin(T * 2 + q.x * 20))})`;
      c.beginPath(); c.arc(q.x * this.w, q.y * this.h, q.r, 0, TAU); c.fill();
    });
  }

  _collegamenti(c, T) {
    this.nodi.forEach((nd) => {
      const k = this._curva(nd);
      const attivo = nd.stato === 'al_lavoro';
      c.beginPath(); c.moveTo(k.x0, k.y0); c.quadraticCurveTo(k.cx, k.cy, k.x1, k.y1);
      c.strokeStyle = rgba(nd.a.colore, attivo ? .28 : nd.stato === 'fatto' ? .16 : .08);
      c.lineWidth = attivo ? 1.6 : 1; c.stroke();
      if (attivo) {
        c.setLineDash([3, 14]); c.lineDashOffset = -T * 60;
        c.strokeStyle = rgba(nd.a.colore, .85); c.lineWidth = 2;
        c.beginPath(); c.moveTo(k.x0, k.y0); c.quadraticCurveTo(k.cx, k.cy, k.x1, k.y1); c.stroke();
        c.setLineDash([]);
      }
    });
  }

  _cervello(c, T, dt) {
    const B = this.cervello;
    B.battito = Math.max(0, B.battito - dt / 900);
    const lavoro = this.nodi.some((n) => n.stato === 'al_lavoro') || this.impulsi.length;
    const r = this.rb * (1 + 0.025 * Math.sin(T * 2.2) + B.battito * 0.08);
    // alone
    const g = c.createRadialGradient(this.cx, this.cy, r * .1, this.cx, this.cy, r * 2.3);
    g.addColorStop(0, `rgba(212,162,76,${.22 + B.battito * .25})`);
    g.addColorStop(.45, `rgba(124,92,240,${lavoro ? .12 : .06})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.arc(this.cx, this.cy, r * 2.3, 0, TAU); c.fill();
    // rotazione 3D
    const ry = T * (lavoro ? .45 : .22), rx = 0.38 + Math.sin(T * .3) * .08;
    const cy_ = Math.cos(ry), sy = Math.sin(ry), cx_ = Math.cos(rx), sx = Math.sin(rx);
    const P = this.punti.map(([x, y, z]) => {
      const x1 = x * cy_ + z * sy, z1 = -x * sy + z * cy_;
      const y1 = y * cx_ - z1 * sx, z2 = y * sx + z1 * cx_;
      return [this.cx + x1 * r, this.cy + y1 * r, z2];
    });
    c.lineWidth = .8;
    for (const [i, k] of this.linkSfera) {
      const z = (P[i][2] + P[k][2]) / 2;
      c.strokeStyle = `rgba(214,180,120,${.05 + (z + 1) * .14})`;
      c.beginPath(); c.moveTo(P[i][0], P[i][1]); c.lineTo(P[k][0], P[k][1]); c.stroke();
    }
    // sinapsi che corrono lungo la rete
    this.sinapsi.forEach((s) => {
      s.t += (dt / 1000) * s.v * (lavoro ? 2.2 : 1);
      if (s.t > 1) { s.t = 0; s.l = (s.l * 31 + 17) % this.linkSfera.length; }
      const [i, k] = this.linkSfera[s.l];
      const x = lerp(P[i][0], P[k][0], s.t), y = lerp(P[i][1], P[k][1], s.t), z = lerp(P[i][2], P[k][2], s.t);
      if (z < -.2) return;
      c.fillStyle = 'rgba(255,230,170,.95)'; c.shadowColor = '#ffd27a'; c.shadowBlur = 10;
      c.beginPath(); c.arc(x, y, 1.8, 0, TAU); c.fill(); c.shadowBlur = 0;
    });
    for (const [x, y, z] of P) {
      const a = .25 + (z + 1) * .37;
      c.fillStyle = z > .3 ? `rgba(255,214,140,${a})` : `rgba(180,160,230,${a * .7})`;
      c.beginPath(); c.arc(x, y, z > .3 ? 1.9 : 1.2, 0, TAU); c.fill();
    }
    // nucleo
    const n = c.createRadialGradient(this.cx, this.cy, 0, this.cx, this.cy, r * .42);
    n.addColorStop(0, `rgba(255,236,190,${.85 + B.battito * .15})`); n.addColorStop(.4, 'rgba(212,162,76,.35)'); n.addColorStop(1, 'rgba(212,162,76,0)');
    c.fillStyle = n; c.beginPath(); c.arc(this.cx, this.cy, r * .42, 0, TAU); c.fill();
    if (this.sel === 'cervello') { c.strokeStyle = 'rgba(212,162,76,.6)'; c.lineWidth = 1.5; c.beginPath(); c.arc(this.cx, this.cy, r * 1.18, 0, TAU); c.stroke(); }
  }

  _nodo(c, nd, T, dt) {
    const { x, y } = nd, sc = this.comp ? .62 : 1, ra = this.ra / sc, col = nd.a.colore; // su telefono tutto il nodo è in scala
    const target = { in_attesa: .22, al_lavoro: 1, fatto: .6, errore: .8 }[nd.stato];
    nd.energia = lerp(nd.energia, target, Math.min(1, dt / 300));
    nd.progVis = lerp(nd.progVis, nd.prog, Math.min(1, dt / 250));
    nd.flash = Math.max(0, nd.flash - dt / 700);
    nd.scossa = Math.max(0, nd.scossa - dt / 900);
    nd.rot += (dt / 1000) * (nd.stato === 'al_lavoro' ? 2.4 : .35);
    const sx = nd.scossa ? Math.sin(T * 60) * 4 * nd.scossa : 0;
    const errCol = '#e5484d';
    const cc = nd.stato === 'errore' ? errCol : col;
    c.save(); c.translate(x + sx, y); c.scale(sc, sc);
    // alone
    const ag = c.createRadialGradient(0, 0, ra * .3, 0, 0, ra * 2.6);
    ag.addColorStop(0, rgba(cc, .30 * nd.energia + nd.flash * .35)); ag.addColorStop(1, rgba(cc, 0));
    c.fillStyle = ag; c.beginPath(); c.arc(0, 0, ra * 2.6, 0, TAU); c.fill();
    // nucleo
    const ng = c.createRadialGradient(-ra * .3, -ra * .35, ra * .1, 0, 0, ra);
    ng.addColorStop(0, rgba(cc, .30 + .35 * nd.energia)); ng.addColorStop(.7, 'rgba(14,16,24,.95)'); ng.addColorStop(1, 'rgba(10,12,18,1)');
    c.fillStyle = ng; c.beginPath(); c.arc(0, 0, ra, 0, TAU); c.fill();
    c.strokeStyle = rgba(cc, .35 + .5 * nd.energia); c.lineWidth = 1.2; c.stroke();
    // binario e progresso
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 3;
    c.beginPath(); c.arc(0, 0, ra + 8, 0, TAU); c.stroke();
    if (nd.progVis > .002) {
      c.strokeStyle = nd.stato === 'fatto' ? '#5fb37a' : cc; c.lineWidth = 3;
      c.shadowColor = cc; c.shadowBlur = 12 * nd.energia;
      c.beginPath(); c.arc(0, 0, ra + 8, -Math.PI / 2, -Math.PI / 2 + TAU * nd.progVis); c.stroke();
      c.shadowBlur = 0;
    }
    // anelli tecnici rotanti
    c.lineWidth = 1.2;
    c.strokeStyle = rgba(cc, .25 + .45 * nd.energia);
    c.beginPath(); c.arc(0, 0, ra + 16, nd.rot, nd.rot + 1.1); c.stroke();
    c.beginPath(); c.arc(0, 0, ra + 16, nd.rot + Math.PI, nd.rot + Math.PI + 1.1); c.stroke();
    c.strokeStyle = rgba(cc, .15 + .3 * nd.energia);
    c.setLineDash([2, 5]);
    c.beginPath(); c.arc(0, 0, ra + 22, -nd.rot * .7, -nd.rot * .7 + 2.4); c.stroke();
    c.setLineDash([]);
    // particelle in orbita mentre lavora
    if (nd.stato === 'al_lavoro') {
      for (let k = 0; k < 3; k++) {
        const a = nd.rot * 1.3 + (k * TAU) / 3, rr = ra + 16;
        c.fillStyle = '#fff'; c.shadowColor = col; c.shadowBlur = 10;
        c.beginPath(); c.arc(Math.cos(a) * rr, Math.sin(a) * rr, 2.2, 0, TAU); c.fill();
      }
      c.shadowBlur = 0;
      // battito interno
      const p = (T * 1.4) % 1;
      c.strokeStyle = rgba(col, .5 * (1 - p)); c.lineWidth = 1.5;
      c.beginPath(); c.arc(0, 0, ra * (.4 + p * .6), 0, TAU); c.stroke();
    }
    if (nd.stato === 'fatto') {
      c.fillStyle = '#5fb37a'; c.beginPath(); c.arc(ra * .78, -ra * .78, 8, 0, TAU); c.fill();
      c.strokeStyle = '#0b1a10'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(ra * .78 - 3.5, -ra * .78); c.lineTo(ra * .78 - 1, -ra * .78 + 2.6); c.lineTo(ra * .78 + 3.8, -ra * .78 - 2.8); c.stroke();
    }
    if (nd.stato === 'errore' && Math.sin(T * 8) > -.3) {
      c.fillStyle = errCol; c.beginPath(); c.arc(ra * .78, -ra * .78, 8, 0, TAU); c.fill();
      c.fillStyle = '#fff'; c.fillRect(ra * .78 - 1, -ra * .78 - 4.5, 2, 5.5); c.fillRect(ra * .78 - 1, -ra * .78 + 2.2, 2, 2);
    }
    if (this.sel === nd.a.codice) {
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1;
      c.setLineDash([4, 4]); c.beginPath(); c.arc(0, 0, ra + 30, 0, TAU); c.stroke(); c.setLineDash([]);
    }
    c.restore();
    nd.ic.style.opacity = .5 + .5 * nd.energia;
  }

  _impulsiDisegna(c, dt) {
    this.impulsi = this.impulsi.filter((p) => {
      p.t += dt / p.dur;
      const t = ease(Math.min(1, p.t));
      const nd = p.da || p.a, k = this._curva(nd);
      const [x, y] = this._sulla(k, p.da ? 1 - t : t);
      p.scia.push([x, y]); if (p.scia.length > 22) p.scia.shift();
      for (let i = 1; i < p.scia.length; i++) {
        const f = i / p.scia.length;
        c.strokeStyle = rgba(p.colore, f * .8); c.lineWidth = 1 + f * 4; c.lineCap = 'round';
        c.beginPath(); c.moveTo(p.scia[i - 1][0], p.scia[i - 1][1]); c.lineTo(p.scia[i][0], p.scia[i][1]); c.stroke();
      }
      c.fillStyle = '#fff'; c.shadowColor = p.colore; c.shadowBlur = 22;
      c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill(); c.shadowBlur = 0;
      if (p.t >= 1) { p.ok(); return false; }
      return true;
    });
  }

  _ondeDisegna(c, dt) {
    this.onde = this.onde.filter((o) => {
      o.t += dt / 900;
      const r = (o.grande ? this.rb * 1.1 : this.ra) + o.t * (o.grande ? 90 : 60);
      c.strokeStyle = rgba(o.c, (1 - o.t) * .7); c.lineWidth = 2 * (1 - o.t) + .5;
      c.beginPath(); c.arc(o.x, o.y, r, 0, TAU); c.stroke();
      return o.t < 1;
    });
  }
}
