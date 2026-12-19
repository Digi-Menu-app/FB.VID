// FB.VID — La Sede: la redazione come un'azienda digitale in 3D, stile Silicon Valley.
// Al centro il Cervello (nucleo olografico con i dati veri), intorno i reparti con le scrivanie.
// Gli agenti sono "vivi": lavorano alla loro scrivania quando hanno un compito, portano il lavoro al reparto
// successivo quando lo passano, e quando sono liberi vanno al bar, dal Cervello o a trovare i colleghi.
// Stessa interfaccia della Sala 2D (imposta, stato, fumetto, pensiero, evidenzia, consegna, distruggi).

const VER = '0.170.0';
const CDN = `https://cdn.jsdelivr.net/npm/three@${VER}`;
const carica = (p) => (window.__SEDE_IMPORT ? window.__SEDE_IMPORT(p) : import(`${CDN}${p}/+esm`));

// reparti: posizione (x, z) del centro, dimensioni, colore neon, scritta
const REPARTI = {
  direzione: { nome: 'DIREZIONE', x: 0, z: -11, w: 12, d: 6, col: '#a78bfa' },
  redazione: { nome: 'REDAZIONE', x: -13, z: -6, w: 10, d: 8, col: '#38bdf8' },
  regia: { nome: 'REGIA & IMMAGINI', x: 13, z: -6, w: 10, d: 8, col: '#f5b942' },
  voce: { nome: 'STUDIO VOCE', x: -13, z: 6, w: 10, d: 7, col: '#fb7185' },
  montaggio: { nome: 'MONTAGGIO', x: 13, z: 6, w: 10, d: 7, col: '#818cf8' },
  qualita: { nome: 'QUALITÀ', x: -5, z: 12, w: 8, d: 5, col: '#2dd4bf' },
  grafica: { nome: 'GRAFICA & SOCIAL', x: 5, z: 12, w: 8, d: 5, col: '#ff6b4a' },
  lounge: { nome: 'LOUNGE', x: 0, z: 2.5, w: 0, d: 0, col: '#94a3b8' },
};
const DOVE = {
  supervisore: 'direzione', sentinella: 'direzione', scout: 'redazione', ricercatore: 'redazione', sceneggiatore: 'redazione',
  regista: 'regia', photo_editor: 'regia', archivista: 'regia', voce: 'voce', montatore: 'montaggio', controllo: 'qualita', grafico: 'grafica',
};
// staff che lavora sempre in automatico (non ha una riga di lavoro nel database)
const STAFF = [
  { codice: 'supervisore', nome: 'Supervisore', colore: '#c4b5fd', ruolo: 'Controlla che la catena non si fermi' },
  { codice: 'sentinella', nome: 'Sentinella', colore: '#a5b4fc', ruolo: 'Sveglia gli agenti appena c\'è lavoro' },
  { codice: 'scout', nome: 'Scout', colore: '#7dd3fc', ruolo: 'Cerca storie nuove' },
];
const PELLE = ['#f1c7a5', '#d9a47a', '#b97c56', '#8d5a3b', '#f3d2b8', '#c68f68'];
const CAPELLI = ['#1f1a17', '#3b2a1e', '#6b4a2b', '#b9a27a', '#2a2a2a', '#8a8a8a'];
const hash = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

export class Sede {
  constructor(box, { onSeleziona } = {}) {
    this.box = box; this.onSeleziona = onSeleziona;
    this.agenti = new Map();      // codice → { dati, stato, progresso, messaggio, ... }
    this.pensieroTesto = 'In ascolto'; this.pensieroStato = 'ascolto';
    this.numeri = null; this.sel = null; this.morto = false;
    box.classList.add('sede'); box.innerHTML = '<div class="sede-carica">Accendo la sede…</div>';
    this.pronta = this._avvia().catch((e) => { console.warn('Sede 3D non disponibile:', e); this.errore = e; box.innerHTML = '<div class="sede-carica">La vista 3D non è disponibile su questo dispositivo.</div>'; });
  }

  // ---------------------------------------------------------------- interfaccia (uguale alla Sala)
  imposta(agenti) {
    const tutti = [...STAFF, ...agenti.filter((a) => !/tiktok|insta/i.test(a.codice))];
    const visti = new Set();
    for (const a of tutti) {
      visti.add(a.codice);
      const x = this.agenti.get(a.codice) || { stato: 'in_attesa', progresso: 0, staff: STAFF.some((s) => s.codice === a.codice) };
      x.dati = a; this.agenti.set(a.codice, x);
    }
    for (const c of [...this.agenti.keys()]) if (!visti.has(c)) { this._togliPersona(c); this.agenti.delete(c); }
    if (this.T) this._popola();
  }
  stato(codice, { stato, progresso = 0, messaggio } = {}) {
    const a = this.agenti.get(codice); if (!a) return;
    const prima = a.stato;
    Object.assign(a, { stato, progresso, messaggio });
    if (a.p && prima !== stato) this._decidi(a, true);
  }
  fumetto(codice, testo) {
    const a = this.agenti.get(codice); if (!a) return;
    a.fumetto = testo || null; a.fumettoFino = testo ? performance.now() + 6000 : 0;
  }
  pensiero(testo, stato = 'pensa') { this.pensieroTesto = testo; this.pensieroStato = stato; }
  dati(numeri) { this.numeri = numeri; }
  evidenzia(codice) {
    this.sel = codice || null;
    if (!this.T) return;
    const a = codice && codice !== 'cervello' ? this.agenti.get(codice) : null;
    this.fuoco = a?.p ? a.p.gruppo.position.clone() : codice === 'cervello' ? new this.T.Vector3(0, 0, 0) : null;
  }
  // l'agente che ha finito porta il lavoro (un cubo di luce) alla scrivania del successivo
  consegna(da, a, nota) {
    const A = this.agenti.get(da), B = this.agenti.get(a);
    if (nota && B) this.fumetto(a, nota);
    if (!this.T || !B?.p) return new Promise((r) => setTimeout(r, 600));
    if (A?.p) {
      A.porta = true; A.consegnaA = a;
      this._vai(A, this._postoScrivania(B, 0.9), () => { A.porta = false; this._impulso(A.p.gruppo.position, B.p.scrivania); setTimeout(() => this._decidi(A, true), 900); });
    } else this._impulso(new this.T.Vector3(0, 2.2, 0), B.p.scrivania);
    return new Promise((r) => setTimeout(r, 1300));
  }
  distruggi() {
    this.morto = true; cancelAnimationFrame(this.raf); this.ro?.disconnect();
    try { this.R?.dispose(); this.composer?.dispose?.(); } catch { /* niente */ }
  }

  // ---------------------------------------------------------------- costruzione
  async _avvia() {
    const [T, { OrbitControls }] = await Promise.all([carica(''), carica('/examples/jsm/controls/OrbitControls.js')]);
    let EC = null, RP = null, UB = null, OP = null;
    const leggero = matchMedia('(max-width: 760px)').matches || (navigator.hardwareConcurrency || 8) <= 4;
    if (!leggero) {
      try {
        [{ EffectComposer: EC }, { RenderPass: RP }, { UnrealBloomPass: UB }, { OutputPass: OP }] = await Promise.all([
          carica('/examples/jsm/postprocessing/EffectComposer.js'), carica('/examples/jsm/postprocessing/RenderPass.js'),
          carica('/examples/jsm/postprocessing/UnrealBloomPass.js'), carica('/examples/jsm/postprocessing/OutputPass.js')]);
      } catch { EC = null; }
    }
    if (this.morto) return;
    this.T = T;
    const box = this.box; box.innerHTML = '';
    const R = this.R = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(devicePixelRatio, leggero ? 1.75 : 2));
    R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    box.appendChild(R.domElement);
    this.sovra = document.createElement('div'); this.sovra.className = 'sede-sovra'; box.appendChild(this.sovra);
    this.aiuto = document.createElement('div'); this.aiuto.className = 'sede-aiuto'; this.aiuto.textContent = 'Trascina per girare · pizzica per avvicinarti · tocca un agente';
    box.appendChild(this.aiuto);

    const S = this.S = new T.Scene();
    S.background = new T.Color('#05070d');
    S.fog = new T.Fog('#05070d', 38, 75);
    const C = this.C = new T.PerspectiveCamera(42, 1, 0.1, 200);
    C.position.set(0, 23, 25);
    const ctl = this.ctl = new OrbitControls(C, R.domElement);
    Object.assign(ctl, { enableDamping: true, dampingFactor: 0.08, minDistance: 12, maxDistance: 62, maxPolarAngle: 1.22, minPolarAngle: 0.45, screenSpacePanning: false });
    ctl.target.set(0, 0, 1);
    ctl.addEventListener('start', () => { this.toccato = performance.now(); this.fuoco = null; this.aiuto.style.opacity = 0; });

    S.add(new T.HemisphereLight('#dbeafe', '#1e293b', 1.7));
    const sole = new T.DirectionalLight('#ffffff', 2.2); sole.position.set(10, 22, 12); S.add(sole);
    const contro = new T.DirectionalLight('#a5b4fc', 0.8); contro.position.set(-14, 10, -16); S.add(contro);

    this._pavimento(); this._cervello(); for (const k of Object.keys(REPARTI)) this._reparto(k); this._lounge();

    if (EC) {
      this.composer = new EC(R);
      this.composer.addPass(new RP(S, C));
      this.bloom = new UB(new T.Vector2(512, 512), 0.75, 0.55, 0.72);
      this.composer.addPass(this.bloom); this.composer.addPass(new OP());
    }
    this.ray = new T.Raycaster(); this.punta = new T.Vector2();
    R.domElement.addEventListener('pointerdown', (e) => { this._giu = [e.clientX, e.clientY]; });
    R.domElement.addEventListener('pointerup', (e) => { if (this._giu && Math.hypot(e.clientX - this._giu[0], e.clientY - this._giu[1]) < 8) this._tocca(e); });

    this.ro = new ResizeObserver(() => this._misura()); this.ro.observe(box); this._misura();
    this._popola();
    if (this.sel) this.evidenzia(this.sel);
    this.t0 = performance.now(); this.prima = this.t0;
    const ciclo = (now) => { if (this.morto) return; this.raf = requestAnimationFrame(ciclo); this._passo(now); };
    this.raf = requestAnimationFrame(ciclo);
  }

  _misura() {
    const w = this.box.clientWidth || 360, h = this.box.clientHeight || 480;
    this.R.setSize(w, h, false); this.R.domElement.style.width = w + 'px'; this.R.domElement.style.height = h + 'px';
    this.C.aspect = w / h;
    // telefono in verticale: si guarda da più lontano per vedere tutta la sede
    this.C.fov = w < h ? 54 : 42; this.C.updateProjectionMatrix();
    if (w < h && !this._mobPos) { this._mobPos = true; this.C.position.set(0, 21, 21); }
    this.composer?.setSize(w, h);
  }

  _mat(col, extra = {}) { return new this.T.MeshStandardMaterial({ color: col, roughness: 0.55, metalness: 0.1, ...extra }); }
  _neon(col, forza = 2.2) { return new this.T.MeshStandardMaterial({ color: '#000', emissive: col, emissiveIntensity: forza }); }

  // testo su una tela (insegne dei reparti)
  _scritta(testo, col, larghezza = 6) {
    const T = this.T, c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = 1024; c.height = 160;
    x.font = '800 92px Inter, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.shadowColor = col; x.shadowBlur = 30; x.fillStyle = col; x.fillText(testo, 512, 84);
    x.shadowBlur = 0; x.fillStyle = '#ffffff'; x.globalAlpha = 0.85; x.fillText(testo, 512, 84);
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
    const m = new T.Mesh(new T.PlaneGeometry(larghezza, larghezza * 160 / 1024), new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false }));
    return m;
  }

  _pavimento() {
    const T = this.T, S = this.S;
    const p = new T.Mesh(new T.PlaneGeometry(46, 34), this._mat('#1a2133', { roughness: 0.3, metalness: 0.35 }));
    p.rotation.x = -Math.PI / 2; S.add(p);
    const g = new T.GridHelper(46, 46, '#1e293b', '#111827'); g.position.y = 0.01; g.material.transparent = true; g.material.opacity = 0.5; S.add(g);
    // corridoi di luce che collegano i reparti al Cervello
    for (const k of Object.keys(REPARTI)) {
      const r = REPARTI[k]; if (k === 'lounge') continue;
      const len = Math.hypot(r.x, r.z) - 4.5, ang = Math.atan2(r.x, r.z);
      const l = new T.Mesh(new T.PlaneGeometry(0.12, len), this._neon(r.col, 1.4));
      l.rotation.x = -Math.PI / 2; l.rotation.z = -ang; l.position.set(Math.sin(ang) * (4.5 + len / 2) * 0.98, 0.02, Math.cos(ang) * (4.5 + len / 2) * 0.98);
      S.add(l);
    }
  }

  _cervello() {
    const T = this.T, S = this.S, g = new T.Group(); S.add(g); this.cerv = g;
    const base = new T.Mesh(new T.CylinderGeometry(3.6, 3.9, 0.35, 64), this._mat('#111827', { metalness: 0.7, roughness: 0.25 })); base.position.y = 0.17; g.add(base);
    const anello = new T.Mesh(new T.TorusGeometry(3.7, 0.05, 8, 96), this._neon('#7c3aed', 3)); anello.rotation.x = Math.PI / 2; anello.position.y = 0.36; g.add(anello);
    const fascio = new T.Mesh(new T.CylinderGeometry(1.1, 1.6, 6, 32, 1, true), new T.MeshBasicMaterial({ color: '#7c3aed', transparent: true, opacity: 0.08, side: T.DoubleSide, depthWrite: false }));
    fascio.position.y = 3.3; g.add(fascio);
    const nucleo = new T.Mesh(new T.IcosahedronGeometry(1.05, 2), new T.MeshStandardMaterial({ color: '#0b0b1a', emissive: '#8b5cf6', emissiveIntensity: 1.6, roughness: 0.2, metalness: 0.3 }));
    nucleo.position.y = 3.2; g.add(nucleo); this.nucleo = nucleo;
    const rete = new T.Mesh(new T.IcosahedronGeometry(1.55, 1), new T.MeshBasicMaterial({ color: '#22d3ee', wireframe: true, transparent: true, opacity: 0.55 }));
    rete.position.y = 3.2; g.add(rete); this.rete = rete;
    this.anelli = [0, 1, 2].map((k) => {
      const t = new T.Mesh(new T.TorusGeometry(2 + k * 0.45, 0.035, 8, 120), this._neon(k === 1 ? '#22d3ee' : '#a78bfa', 2.6));
      t.position.y = 3.2; t.rotation.set(Math.PI / 2 + k * 0.5, k * 0.7, 0); g.add(t); return t;
    });
    // particelle che salgono dal nucleo
    const n = 160, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, r = Math.random() * 3; pos.set([Math.cos(a) * r, Math.random() * 6.5, Math.sin(a) * r], i * 3); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    this.scintille = new T.Points(geo, new T.PointsMaterial({ color: '#a5f3fc', size: 0.07, transparent: true, opacity: 0.8, depthWrite: false }));
    g.add(this.scintille);
    // pannello olografico con i dati veri (HTML sopra la scena)
    this.pannello = document.createElement('button'); this.pannello.className = 'sede-cervello';
    this.pannello.onclick = () => this.onSeleziona?.('cervello');
    this.sovra.appendChild(this.pannello);
  }

  _reparto(k) {
    if (k === 'lounge') return;
    const T = this.T, r = REPARTI[k], g = new T.Group(); g.position.set(r.x, 0, r.z); this.S.add(g);
    // pedana del reparto e pareti di vetro basse con il bordo al neon
    const tinta = new T.Color(r.col).lerp(new T.Color('#cbd5e1'), 0.6).multiplyScalar(0.3);
    const ped = new T.Mesh(new T.BoxGeometry(r.w, 0.12, r.d), this._mat(tinta, { metalness: 0.2, roughness: 0.45 })); ped.position.y = 0.06; g.add(ped);
    const tappeto = new T.Mesh(new T.PlaneGeometry(r.w - 1.2, r.d - 1.2), this._mat(new T.Color(r.col).lerp(new T.Color('#0f172a'), 0.55).multiplyScalar(0.55), { roughness: 0.9 })); tappeto.rotation.x = -Math.PI / 2; tappeto.position.y = 0.125; g.add(tappeto);
    const lampada = new T.PointLight(r.col, 9, 10, 1.8); lampada.position.set(0, 3.2, 0); g.add(lampada);
    r.cartello = document.createElement('div'); r.cartello.className = 'sede-reparto'; r.cartello.textContent = r.nome; r.cartello.style.setProperty('--c', r.col); this.sovra.appendChild(r.cartello);
    const bordo = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(r.w, 0.12, r.d)), new T.LineBasicMaterial({ color: r.col })); bordo.position.y = 0.06; g.add(bordo);
    const vetro = new T.MeshPhysicalMaterial({ color: r.col, transparent: true, opacity: 0.1, roughness: 0.1, metalness: 0, side: T.DoubleSide, depthWrite: false });
    const lato = (lw, x, z, rot) => {
      const m = new T.Mesh(new T.PlaneGeometry(lw, 1.4), vetro); m.position.set(x, 0.82, z); m.rotation.y = rot; g.add(m);
      const top = new T.Mesh(new T.BoxGeometry(lw, 0.04, 0.04), this._neon(r.col, 1.8)); top.position.set(x, 1.52, z); top.rotation.y = rot; g.add(top);
    };
    // la parete verso il centro ha un varco (la porta)
    const verso = Math.abs(r.x) > Math.abs(r.z) ? (r.x > 0 ? 'ovest' : 'est') : r.z > 0 ? 'nord' : 'sud';
    const muro = (dir) => {
      const L = dir === 'nord' || dir === 'sud' ? r.w : r.d, z = dir === 'nord' ? -r.d / 2 : dir === 'sud' ? r.d / 2 : 0, x = dir === 'ovest' ? -r.w / 2 : dir === 'est' ? r.w / 2 : 0, rot = dir === 'nord' || dir === 'sud' ? 0 : Math.PI / 2;
      if (dir !== verso) return lato(L, x, z, rot);
      const s = (L - 2.4) / 2;
      if (rot === 0) { lato(s, -L / 2 + s / 2, z, 0); lato(s, L / 2 - s / 2, z, 0); } else { lato(s, x, -L / 2 + s / 2, rot); lato(s, x, L / 2 - s / 2, rot); }
    };
    ['nord', 'sud', 'est', 'ovest'].forEach(muro);
    // porta: punto di passaggio per entrare e uscire
    const porta = new T.Vector3(r.x + (verso === 'ovest' ? -r.w / 2 - 0.8 : verso === 'est' ? r.w / 2 + 0.8 : 0), 0, r.z + (verso === 'nord' ? -r.d / 2 - 0.8 : verso === 'sud' ? r.d / 2 + 0.8 : 0));
    r.porta = porta; r.dentro = new T.Vector3(r.x + (porta.x - r.x) * 0.55, 0, r.z + (porta.z - r.z) * 0.55);
    // insegna luminosa sulla parete di fondo
    const ins = this._scritta(r.nome, r.col, Math.min(r.w * 0.8, 7)); ins.position.set(0, 2.25, verso === 'sud' ? -r.d / 2 : verso === 'nord' ? r.d / 2 : 0);
    if (verso === 'ovest') { ins.position.set(r.w / 2, 2.25, 0); ins.rotation.y = -Math.PI / 2; }
    if (verso === 'est') { ins.position.set(-r.w / 2, 2.25, 0); ins.rotation.y = Math.PI / 2; }
    if (verso === 'nord') ins.rotation.y = Math.PI;
    g.add(ins);
    // piante e dettagli
    for (const [px, pz] of [[r.w / 2 - 0.6, -r.d / 2 + 0.6], [-r.w / 2 + 0.6, r.d / 2 - 0.6]]) {
      const vaso = new T.Mesh(new T.CylinderGeometry(0.25, 0.2, 0.45, 12), this._mat('#e5e7eb')); vaso.position.set(px, 0.35, pz); g.add(vaso);
      const foglie = new T.Mesh(new T.IcosahedronGeometry(0.45, 0), this._mat('#16a34a', { flatShading: true })); foglie.position.set(px, 0.85, pz); g.add(foglie);
    }
    r.gruppo = g; r.posti = 0; r.verso = verso;
  }

  _lounge() {
    const T = this.T, g = new T.Group(); g.position.set(0, 0, 0); this.S.add(g);
    // il bar: bancone curvo dietro il Cervello verso sud, divani
    const banco = new T.Mesh(new T.TorusGeometry(6.2, 0.35, 8, 48, Math.PI * 0.55), this._mat('#e5e7eb', { roughness: 0.2 }));
    banco.rotation.x = -Math.PI / 2; banco.rotation.z = Math.PI * 0.225 + Math.PI; banco.position.y = 0.55; banco.scale.set(1, 1, 1.6); g.add(banco);
    const luce = new T.Mesh(new T.TorusGeometry(6.2, 0.03, 6, 48, Math.PI * 0.55), this._neon('#f59e0b', 2)); luce.rotation.copy(banco.rotation); luce.position.y = 0.9; g.add(luce);
    for (const a of [-0.9, 0.9]) {
      const div = new T.Mesh(new T.BoxGeometry(2.2, 0.5, 0.9), this._mat('#334155')); div.position.set(Math.sin(a) * 8.2, 0.3, Math.cos(a) * 8.2 - 0.5); div.rotation.y = a; g.add(div);
      const sch = new T.Mesh(new T.BoxGeometry(2.2, 0.6, 0.2), this._mat('#334155')); sch.position.set(Math.sin(a) * 8.7, 0.65, Math.cos(a) * 8.7 - 0.5); sch.rotation.y = a; g.add(sch);
    }
    REPARTI.lounge.punti = [new T.Vector3(-3.2, 0, 7.2), new T.Vector3(3.2, 0, 7.2), new T.Vector3(-1.4, 0, 7.9), new T.Vector3(1.4, 0, 7.9), new T.Vector3(-5.4, 0, 5.4), new T.Vector3(5.4, 0, 5.4)];
    const ins = this._scritta('LOUNGE · CAFFÈ', '#f59e0b', 3.6); ins.position.set(0, 1.6, 9.6); ins.rotation.y = Math.PI; g.add(ins);
  }

  // ---------------------------------------------------------------- persone
  _popola() {
    for (const a of this.agenti.values()) if (!a.p) this._persona(a);
  }
  _togliPersona(c) { const a = this.agenti.get(c); if (a?.p) { this.S?.remove(a.p.gruppo); a.p.scrivaniaG && this.S.remove(a.p.scrivaniaG); a.p.et?.remove(); a.p.bolla?.remove(); } }

  _persona(a) {
    const T = this.T, d = a.dati, k = DOVE[d.codice] || 'redazione', r = REPARTI[k];
    const h = hash(d.codice), col = d.colore || '#94a3b8';
    // scrivania nel reparto (in fila, rivolta verso l'insegna)
    const n = r.posti++, cols = 2, cx = (n % cols) - (cols - 1) / 2, rz = Math.floor(n / cols);
    const sg = new T.Group();
    const dx = r.verso === 'ovest' || r.verso === 'est';
    const px = dx ? (rz - 0.3) * 2.6 * (r.verso === 'ovest' ? 1 : -1) : cx * 3.4, pz = dx ? cx * 3.2 : (rz - 0.3) * 2.6 * (r.verso === 'nord' ? -1 : 1);
    sg.position.set(r.x + px, 0, r.z + pz);
    const facciaY = r.verso === 'ovest' ? -Math.PI / 2 : r.verso === 'est' ? Math.PI / 2 : r.verso === 'nord' ? 0 : Math.PI;
    sg.rotation.y = facciaY;
    const piano = new T.Mesh(new T.BoxGeometry(2.1, 0.08, 1), this._mat('#f8fafc', { roughness: 0.2, metalness: 0.05 })); piano.position.y = 0.78; sg.add(piano);
    const bordoS = new T.Mesh(new T.BoxGeometry(2.1, 0.02, 0.02), this._neon(col, 1.5)); bordoS.position.set(0, 0.74, -0.5); sg.add(bordoS);
    const gamba = new T.Mesh(new T.BoxGeometry(1.9, 0.7, 0.06), this._mat('#1f2937', { metalness: 0.6 })); gamba.position.set(0, 0.4, 0.35); sg.add(gamba);
    const schermo = new T.Mesh(new T.BoxGeometry(1.4, 0.8, 0.05), this._mat('#0f172a', { metalness: 0.6 })); schermo.position.set(0, 1.32, 0.34); sg.add(schermo);
    const vetro = new T.Mesh(new T.PlaneGeometry(1.3, 0.7), new T.MeshStandardMaterial({ color: '#000', emissive: col, emissiveIntensity: 0.35 })); vetro.position.set(0, 1.32, 0.31); vetro.rotation.y = Math.PI; sg.add(vetro);
    const piede = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 0.3, 8), this._mat('#334155')); piede.position.set(0, 0.95, 0.36); sg.add(piede);
    const sedia = new T.Mesh(new T.CylinderGeometry(0.32, 0.32, 0.1, 16), this._mat('#111827')); sedia.position.set(0, 0.5, -0.55); sg.add(sedia);
    this.S.add(sg);
    const davanti = new T.Vector3(0, 0, -0.72).applyAxisAngle(new T.Vector3(0, 1, 0), facciaY).add(sg.position);

    // la persona: corpo, testa, capelli, gambe, braccia, anello di stato a terra
    const g = new T.Group();
    const giacca = this._mat(col, { roughness: 0.6 });
    const corpo = new T.Mesh(new T.CapsuleGeometry(0.27, 0.5, 6, 12), giacca); corpo.position.y = 1.08; g.add(corpo);
    const testa = new T.Mesh(new T.SphereGeometry(0.2, 18, 14), this._mat(PELLE[h % PELLE.length], { roughness: 0.7 })); testa.position.y = 1.68; g.add(testa);
    const capelli = new T.Mesh(new T.SphereGeometry(0.215, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), this._mat(CAPELLI[(h >> 3) % CAPELLI.length], { roughness: 0.9 })); capelli.position.y = 1.71; capelli.rotation.x = -0.25; g.add(capelli);
    const occhiali = new T.Mesh(new T.BoxGeometry(0.26, 0.05, 0.04), this._neon('#67e8f9', 1.2)); occhiali.position.set(0, 1.7, 0.18); g.add(occhiali);
    const gamba1 = new T.Mesh(new T.CapsuleGeometry(0.09, 0.5, 4, 8), this._mat('#1e293b')); gamba1.position.set(-0.11, 0.42, 0); g.add(gamba1);
    const gamba2 = gamba1.clone(); gamba2.position.x = 0.11; g.add(gamba2);
    const braccio1 = new T.Mesh(new T.CapsuleGeometry(0.07, 0.42, 4, 8), giacca); braccio1.position.set(-0.34, 1.12, 0); g.add(braccio1);
    const braccio2 = braccio1.clone(); braccio2.position.x = 0.34; g.add(braccio2);
    const anello = new T.Mesh(new T.RingGeometry(0.42, 0.52, 40), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.0, side: T.DoubleSide, depthWrite: false }));
    anello.rotation.x = -Math.PI / 2; anello.position.y = 0.03; g.add(anello);
    const ombra = new T.Mesh(new T.CircleGeometry(0.38, 24), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.35, depthWrite: false })); ombra.rotation.x = -Math.PI / 2; ombra.position.y = 0.025; g.add(ombra);
    const pacco = new T.Mesh(new T.BoxGeometry(0.26, 0.26, 0.26), this._neon(col, 3)); pacco.position.set(0, 1.25, 0.38); pacco.visible = false; g.add(pacco);
    g.position.copy(davanti); g.rotation.y = facciaY;
    g.userData.codice = d.codice; g.traverse((m) => { m.userData.codice = d.codice; });
    this.S.add(g);

    const et = document.createElement('button'); et.className = 'sede-et'; et.onclick = () => this.onSeleziona?.(d.codice);
    const bolla = document.createElement('div'); bolla.className = 'sede-bolla';
    this.sovra.append(et, bolla);
    a.p = { gruppo: g, corpo, testa, gamba1, gamba2, braccio1, braccio2, anello, pacco, vetro, scrivaniaG: sg, scrivania: davanti.clone().setY(1.2), davanti, faccia: facciaY, reparto: k, et, bolla, fase: Math.random() * 10, percorso: [], prossimo: 0 };
    this._decidi(a, true);
  }

  _postoScrivania(a, dist = 0) { const p = a.p; return dist ? p.davanti.clone().add(new this.T.Vector3(Math.sin(p.faccia + Math.PI), 0, Math.cos(p.faccia + Math.PI)).multiplyScalar(-dist)) : p.davanti.clone(); }

  // percorso: dal punto attuale esce dalla porta del suo reparto, passa per l'anello attorno al Cervello, entra nel reparto di arrivo
  _vai(a, meta, poi) {
    const T = this.T, p = a.p, qui = p.gruppo.position.clone();
    const repDi = (v) => Object.entries(REPARTI).find(([k, r]) => k !== 'lounge' && Math.abs(v.x - r.x) < r.w / 2 + 0.3 && Math.abs(v.z - r.z) < r.d / 2 + 0.3)?.[1];
    const da = repDi(qui), a2 = repDi(meta), tappe = [];
    if (da !== a2) {
      if (da) tappe.push(da.dentro, da.porta);
      const angolo = (v) => Math.atan2(v.x, v.z), r0 = 5.6;
      const ang1 = angolo(tappe.at(-1) || qui), ang2 = angolo(a2 ? a2.porta : meta);
      let delta = ang2 - ang1; while (delta > Math.PI) delta -= Math.PI * 2; while (delta < -Math.PI) delta += Math.PI * 2;
      const passi = Math.max(1, Math.round(Math.abs(delta) / 0.5));
      for (let i = 0; i <= passi; i++) { const t = ang1 + (delta * i) / passi; tappe.push(new T.Vector3(Math.sin(t) * r0, 0, Math.cos(t) * r0)); }
      if (a2) tappe.push(a2.porta, a2.dentro);
    }
    tappe.push(meta);
    p.percorso = tappe.map((v) => v.clone()); p.prossimo = 0; p.dopo = poi || null; p.cammina = true;
  }

  // cosa fa un agente adesso, in base al suo stato vero
  _decidi(a, subito = false) {
    const p = a.p; if (!p) return;
    clearTimeout(p.timer);
    if (a.stato === 'al_lavoro' || a.stato === 'errore') { this._vai(a, p.davanti, () => { p.seduto = true; }); return; }
    p.seduto = false;
    const giro = () => {
      if (a.stato === 'al_lavoro' || this.morto) return;
      const T = this.T, x = Math.random();
      let meta;
      if (x < 0.55) meta = p.davanti.clone();                                   // torna alla scrivania
      else if (x < 0.78) meta = REPARTI.lounge.punti[(hash(a.dati.codice) + Math.floor(Math.random() * 6)) % 6].clone().add(new T.Vector3((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6)); // caffè
      else if (x < 0.88) { const t = Math.random() * Math.PI * 2; meta = new T.Vector3(Math.sin(t) * 4.6, 0, Math.cos(t) * 4.6); } // dal Cervello
      else { const altri = [...this.agenti.values()].filter((b) => b !== a && b.p); const b = altri[Math.floor(Math.random() * altri.length)]; meta = b ? this._postoScrivania(b, 0.9) : p.davanti.clone(); } // da un collega
      this._vai(a, meta, () => { p.timer = setTimeout(giro, 9000 + Math.random() * 14000); });
    };
    p.timer = setTimeout(giro, subito ? 400 + Math.random() * 2500 : 4000);
  }

  _impulso(da, verso) {
    const T = this.T;
    const m = new T.Mesh(new T.SphereGeometry(0.16, 12, 10), this._neon('#67e8f9', 4));
    const curva = new T.QuadraticBezierCurve3(da.clone().setY(1.4), new T.Vector3((da.x + verso.x) / 2, 4.2, (da.z + verso.z) / 2), verso.clone());
    this.S.add(m); (this.impulsi ||= []).push({ m, curva, t: 0 });
  }

  _tocca(e) {
    const r = this.R.domElement.getBoundingClientRect();
    this.punta.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.punta, this.C);
    const persone = [...this.agenti.values()].filter((a) => a.p).map((a) => a.p.gruppo);
    const hit = this.ray.intersectObjects([...persone, this.cerv], true)[0];
    if (!hit) return;
    let o = hit.object; while (o && !o.userData.codice && o !== this.cerv) o = o.parent;
    if (o === this.cerv || (!o?.userData.codice && hit.object.parent === this.cerv)) return this.onSeleziona?.('cervello');
    if (o?.userData.codice) this.onSeleziona?.(o.userData.codice);
  }

  // ---------------------------------------------------------------- animazione
  _passo(now) {
    const T = this.T, dt = Math.min(0.05, (now - this.prima) / 1000); this.prima = now;
    const t = (now - this.t0) / 1000;
    const lavorano = [...this.agenti.values()].filter((a) => a.stato === 'al_lavoro').length;
    // Cervello: gira più veloce quando la catena lavora
    const vel = 0.4 + lavorano * 0.35;
    this.anelli.forEach((r, k) => { r.rotation.z += dt * vel * (k % 2 ? -1 : 1) * (1 + k * 0.3); r.rotation.x += dt * 0.15 * (k - 1); });
    this.rete.rotation.y += dt * vel * 0.6; this.rete.rotation.x += dt * 0.1;
    this.nucleo.material.emissiveIntensity = 1.3 + Math.sin(t * (2 + lavorano)) * 0.45 + (this.pensieroStato === 'ascolto' ? 0 : 0.3);
    const pos = this.scintille.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) { let y = pos.getY(i) + dt * (0.6 + lavorano * 0.4); if (y > 6.5) y = 0.4; pos.setY(i, y); }
    pos.needsUpdate = true;

    // persone
    const asse = new T.Vector3(0, 1, 0);
    for (const a of this.agenti.values()) {
      const p = a.p; if (!p) continue;
      const g = p.gruppo;
      if (p.cammina && p.percorso.length) {
        const meta = p.percorso[p.prossimo], dir = meta.clone().sub(g.position); dir.y = 0;
        const dist = dir.length(), vel2 = a.porta ? 3.2 : 2.3;
        if (dist < 0.08) { p.prossimo++; if (p.prossimo >= p.percorso.length) { p.cammina = false; p.percorso = []; const f = p.dopo; p.dopo = null; f?.(); } }
        else {
          g.position.add(dir.multiplyScalar(Math.min(1, (vel2 * dt) / dist)));
          const ang = Math.atan2(meta.x - g.position.x, meta.z - g.position.z);
          let d = ang - g.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
          g.rotation.y += d * Math.min(1, dt * 10);
        }
        p.fase += dt * 9;
        const s = Math.sin(p.fase);
        p.gamba1.rotation.x = s * 0.55; p.gamba2.rotation.x = -s * 0.55; p.braccio1.rotation.x = -s * 0.45; p.braccio2.rotation.x = s * 0.45;
        p.corpo.position.y = 1.08 + Math.abs(Math.cos(p.fase)) * 0.05;
      } else {
        p.gamba1.rotation.x *= 0.8; p.gamba2.rotation.x *= 0.8;
        if (p.seduto) {
          // al lavoro: girato verso lo schermo, braccia che scrivono
          let d = p.faccia - g.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; g.rotation.y += d * Math.min(1, dt * 6);
          p.braccio1.rotation.x = -1.1 + Math.sin(t * 14 + p.fase) * 0.12; p.braccio2.rotation.x = -1.1 + Math.cos(t * 13 + p.fase) * 0.12;
          p.corpo.position.y = 1.08 + Math.sin(t * 2 + p.fase) * 0.01;
        } else { p.braccio1.rotation.x *= 0.85; p.braccio2.rotation.x *= 0.85; p.corpo.position.y = 1.08 + Math.sin(t * 1.6 + p.fase) * 0.012; }
      }
      p.pacco.visible = !!a.porta; if (a.porta) p.pacco.rotation.y += dt * 4;
      // anello di stato e schermo della scrivania
      const colStato = a.stato === 'errore' ? '#ef4444' : a.stato === 'al_lavoro' ? a.dati.colore || '#22d3ee' : a.stato === 'fatto' ? '#22c55e' : null;
      p.anello.material.opacity = colStato ? 0.55 + Math.sin(t * 5) * 0.3 : (this.sel === a.dati.codice ? 0.8 : 0);
      if (colStato) p.anello.material.color.set(colStato); else if (this.sel === a.dati.codice) p.anello.material.color.set('#ffffff');
      p.vetro.material.emissiveIntensity = a.stato === 'al_lavoro' ? 1.6 + Math.sin(t * 6 + p.fase) * 0.3 : a.stato === 'errore' ? 2 : 0.25;
      if (a.stato === 'errore') p.vetro.material.emissive.set('#ef4444'); else p.vetro.material.emissive.set(a.dati.colore || '#64748b');
    }
    // impulsi di lavoro
    for (const i of this.impulsi || []) { i.t += dt * 1.3; i.m.position.copy(i.curva.getPoint(Math.min(1, i.t))); if (i.t >= 1) { this.S.remove(i.m); i.morto = true; } }
    if (this.impulsi) this.impulsi = this.impulsi.filter((i) => !i.morto);

    // telecamera: segue l'agente scelto
    if (this.fuoco) { const f = this.fuoco; this.ctl.target.lerp(new T.Vector3(f.x, 0.8, f.z), Math.min(1, dt * 3)); }
    else if (!this.toccato || now - this.toccato > 20000) this.ctl.target.lerp(new T.Vector3(0, 0, 1), dt * 0.5);
    if (this.sel && this.sel !== 'cervello') { const a = this.agenti.get(this.sel); if (a?.p) this.fuoco = a.p.gruppo.position.clone(); }
    this.ctl.update();
    if (this.composer) this.composer.render(); else this.R.render(this.S, this.C);
    this._etichette(now);
  }

  _proietta(v) {
    const w = this.box.clientWidth, h = this.box.clientHeight, q = v.clone().project(this.C);
    return { x: (q.x * 0.5 + 0.5) * w, y: (-q.y * 0.5 + 0.5) * h, dentro: q.z < 1 && Math.abs(q.x) < 1.15 && Math.abs(q.y) < 1.15 };
  }

  _etichette(now) {
    const T = this.T;
    // pannello del Cervello
    const c = this._proietta(new T.Vector3(0, 7.6, 0));
    const n = this.numeri;
    const html = `<b>CERVELLO</b><span>${this.pensieroTesto}</span>${n ? `<i>${n.inLavoro} in produzione · ${n.daGuardare} da guardare · ${n.pronti} pronti</i><i>Spesa ${n.spesa} / ${n.budget} $ · controllo ${n.controllo}</i>` : ''}`;
    if (this.pannello._h !== html) { this.pannello.innerHTML = html; this.pannello._h = html; }
    this.pannello.style.transform = `translate(${c.x}px, ${c.y}px) translate(-50%, -100%)`;
    this.pannello.classList.toggle('pensa', this.pensieroStato !== 'ascolto');
    for (const r of Object.values(REPARTI)) {
      if (!r.cartello) continue;
      const len = Math.hypot(r.x, r.z) || 1, fuori = Math.max(r.w, r.d) / 2;
      const q = this._proietta(new T.Vector3(r.x + (r.x / len) * fuori * 1.05, 2.6, r.z + (r.z / len) * fuori * 1.05));
      r.cartello.style.display = q.dentro ? '' : 'none';
      r.cartello.style.transform = `translate(${q.x}px, ${q.y}px) translate(-50%, -50%)`;
    }
    // etichette degli agenti: nome + stato; fumetti
    const vicino = this.C.position.distanceTo(this.ctl.target) < 22;
    for (const a of this.agenti.values()) {
      const p = a.p; if (!p) continue;
      const q = this._proietta(p.gruppo.position.clone().setY(2.25));
      const stato = a.stato === 'al_lavoro' ? `al lavoro${a.progresso ? ' ' + a.progresso + '%' : ''}` : a.stato === 'errore' ? 'fermo' : a.stato === 'fatto' ? 'fatto' : a.porta ? 'porta il lavoro' : p.cammina ? 'in giro' : 'libero';
      const h = `<i class="${a.stato}"></i>${a.dati.nome}${vicino || a.stato === 'al_lavoro' || this.sel === a.dati.codice ? `<small>${stato}</small>` : ''}`;
      if (p.et._h !== h) { p.et.innerHTML = h; p.et._h = h; }
      p.et.style.display = q.dentro ? '' : 'none';
      p.et.style.transform = `translate(${q.x}px, ${q.y}px) translate(-50%, -100%)`;
      p.et.classList.toggle('sel', this.sel === a.dati.codice);
      p.et.classList.toggle('lavora', a.stato === 'al_lavoro');
      const fum = a.fumetto && now < (a.fumettoFino || 0) ? a.fumetto : a.stato === 'al_lavoro' && a.messaggio ? a.messaggio : a.stato === 'errore' && a.messaggio ? a.messaggio : '';
      if (p.bolla._t !== fum) { p.bolla.textContent = fum; p.bolla._t = fum; }
      p.bolla.style.display = fum && q.dentro ? '' : 'none';
      p.bolla.style.transform = `translate(${q.x}px, ${q.y - 34}px) translate(-50%, -100%)`;
    }
  }
}
