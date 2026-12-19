// FB.VID — La Sede: l'ufficio 3D vivo. Reparti arredati per il lavoro che fanno, agenti che camminano,
// lavorano alla scrivania, si passano il materiale, vanno al caffè; il Cervello al centro collegato a chi lavora.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const BASE = new URL('./m/', import.meta.url).href;
const TOUCH = matchMedia('(pointer: coarse)').matches;

// ---------- i reparti ----------
export const REPARTI = [
  { id: 'redazione', n: 'REDAZIONE', titolo: 'Redazione', desc: 'Trova le storie, verifica i fatti, scrive il copione', x: -12, z: -9, col: '#0ea5e9', agenti: ['ricercatore', 'sceneggiatore'], lato: false },
  { id: 'regia', n: 'REGIA & IMMAGINI', titolo: 'Regia & Immagini', desc: 'Decide cosa si vede e sceglie solo immagini giuste', x: 0, z: -9, col: '#f59e0b', agenti: ['regista', 'archivista', 'photo_editor'], lato: false },
  { id: 'montaggio', n: 'MONTAGGIO & QUALITÀ', titolo: 'Montaggio & Qualità', desc: 'Monta il video e controlla ogni scena', x: 12, z: -9, col: '#6366f1', agenti: ['montatore', 'controllo'], lato: false },
  { id: 'voce', n: 'STUDIO VOCE', titolo: 'Studio Voce', desc: 'Registra la narrazione con la tua voce', x: -12, z: 4, col: '#f43f5e', agenti: ['voce'], lato: true },
  { id: 'grafica', n: 'GRAFICA & SOCIAL', titolo: 'Grafica & Social', desc: 'Copertine YouTube, post Instagram, Short e testi', x: 12, z: 4, col: '#ef6c4a', agenti: ['grafico'], lato: false },
  { id: 'direzione', n: 'DIREZIONE', titolo: 'Direzione', desc: 'Il Supervisore controlla la catena, lo Scout cerca le storie', x: -12, z: 13, col: '#8b5cf6', agenti: ['supervisore', 'scout'], lato: true },
];
const SCRIVANIE = [[-2.6, -1.4], [2.6, -1.4], [-2.6, 1.6], [2.6, 1.6]];
// persone (Mixamo) e mosse: chi è chi nella Sede
const PERSONE = ['Ch12', 'Ch41', 'Ch06', 'Ch28', 'Remy', 'Ch32', 'Ch46', 'Ch07'];
const PERSONA_DI = { ricercatore: 'Ch12', sceneggiatore: 'Ch41', regista: 'Ch06', archivista: 'Ch28', photo_editor: 'Remy', voce: 'Ch32', montatore: 'Ch28', controllo: 'Ch12', grafico: 'Ch46', supervisore: 'Ch07', scout: 'Ch41' };
const MOSSE = ['Walking', 'Running', 'Typing', 'Sitting_Idle', 'Sitting_Talking', 'Stand_To_Sit', 'Sit_To_Stand', 'Talking', 'Talking_1', 'Talking_2', 'Talking_3', 'Drinking', 'Waving'];
const SEDUTA = 0.95; // dove sta il bacino di chi è seduto, rispetto al centro della scrivania
const SPOSTO = 0.25; // quanto ci si sposta sedendosi o alzandosi
// rete dei corridoi (punti a terra) e collegamenti
const NODI = { A: [-12, -4.4], B: [-6.2, -4.4], C: [-3.4, -4.4], D: [0, -4.4], E: [5.6, -4.4], F: [12, -4.4], G: [-6.2, 4], H: [-6.2, 13], I: [-3.6, 3.5], P: [3.6, 3.5], J: [5.6, 8.6], K: [12, 8.6], L: [5.6, 11], N: [11, 14] };
const ARCHI = ['AB', 'BC', 'CD', 'DE', 'EF', 'BG', 'GH', 'CI', 'DP', 'EP', 'EJ', 'JK', 'JL', 'LN', 'KN'];
const PORTA = { redazione: 'A', regia: 'D', montaggio: 'F', voce: 'G', direzione: 'H', grafica: 'K' };
const VICINI = {}; for (const [a, b] of ARCHI) { (VICINI[a] ||= []).push(b); (VICINI[b] ||= []).push(a); }
const percorso = (da, a) => { // BFS: pochi nodi, basta
  const prima = { [da]: null }, coda = [da];
  while (coda.length) { const n = coda.shift(); if (n === a) break; for (const v of VICINI[n] || []) if (!(v in prima)) { prima[v] = n; coda.push(v); } }
  const p = []; for (let n = a; n; n = prima[n]) p.unshift(n); return p[0] === da ? p : [da, a];
};
// posti dove andare nel tempo libero
const SVAGO = [
  { nodo: 'N', p: [[10.6, 13.2], [11.6, 13.0], [12.3, 13.6]], guarda: [12.6, 14.6], fumetti: ['Un caffè e riparto', 'Pausa di due minuti', 'Chi vuole un espresso?'] },
  { nodo: 'L', p: [[4.6, 12.3], [7.4, 12.3], [6, 12.0]], guarda: [6, 11.6], fumetti: ['Ripasso gli appunti', 'Penso alla prossima storia', 'Due minuti di pausa'] },
  { nodo: 'I', p: [[-3.6, 3.5], [-3.2, 5.2], [-3.2, 1.8]], guarda: [0, 3.5], fumetti: ['Aggiorno il Cervello', 'Controllo la coda dei lavori', 'Tutto sotto controllo'] },
  { nodo: 'P', p: [[3.6, 3.5], [3.2, 5.2], [3.2, 1.8]], guarda: [0, 3.5], fumetti: ['Guardo i numeri del mese', 'Che cosa arriva adesso?'] },
];

const facile = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const caso = (a, b) => a + Math.random() * (b - a);
const sceglie = (l) => l[Math.floor(Math.random() * l.length)];
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class Mondo {
  constructor(box, { onTocca, onCarica } = {}) {
    this.box = box; this.onTocca = onTocca || (() => {}); this.onCarica = onCarica || (() => {});
    this.agentiMap = new Map(); this.animati = []; this.schermi = []; this.fili = new Map(); this.t = 0; this.volo = null; this.vista = { tipo: 'sede' };
    this.pronto = this._crea();
  }

  // =====================================================================
  async _crea() {
    const R = (this.R = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }));
    R.setPixelRatio(Math.min(devicePixelRatio || 1, TOUCH ? 1.6 : 2));
    R.shadowMap.enabled = true; R.shadowMap.type = TOUCH ? T.PCFShadowMap : T.PCFSoftShadowMap;
    R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.0; R.outputColorSpace = T.SRGBColorSpace;
    this.box.appendChild(R.domElement);
    const S = (this.S = new T.Scene());
    const pm = new T.PMREMGenerator(R); S.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; S.environmentIntensity = 0.55;
    S.background = new T.Color('#cfdbe6'); S.fog = new T.Fog('#cfdbe6', 70, 130);
    const C = (this.C = new T.PerspectiveCamera(36, 1, 0.1, 300));
    const sole = (this.sole = new T.DirectionalLight('#fff4e5', 2.4)); sole.position.set(-18, 26, 12); sole.castShadow = true;
    Object.assign(sole.shadow.camera, { left: -26, right: 26, top: 24, bottom: -24, far: 80 }); const sm = TOUCH ? 1024 : 2048; sole.shadow.mapSize.set(sm, sm); sole.shadow.bias = -0.0005; sole.shadow.normalBias = 0.02; sole.shadow.radius = 4; S.add(sole);
    S.add((this.emi = new T.HemisphereLight('#ffffff', '#b8a58c', 0.6)));
    this._ambiente(); this._reparti(); this._arredi(); this._cervello();
    const gl = new GLTFLoader();
    // prima solo le persone (servono subito); divano, poltrone e piante arrivano dopo, con la Sede già aperta
    gl.setMeshoptDecoder(MeshoptDecoder);
    this.onCarica(0.1, 'Arrivano gli agenti…');
    let fatti = 0; const tot = PERSONE.length + MOSSE.length; const uno = (x) => { fatti++; this.onCarica(0.1 + 0.85 * (fatti / tot), fatti < PERSONE.length ? 'Arrivano gli agenti…' : 'Si scaldano…'); return x; };
    const [scene, mosse] = await Promise.all([
      Promise.all(PERSONE.map((n) => gl.loadAsync(BASE + 'persone/' + n + '.glb').then(uno).catch(() => null))),
      Promise.all(MOSSE.map((n) => gl.loadAsync(BASE + 'mosse/' + n + '.glb').then(uno).catch(() => null))),
    ]);
    const base = {}; MOSSE.forEach((n, i) => { const c = mosse[i]?.animations?.[0]; if (c) { c.tracks.forEach((t) => (t.name = t.name.replace(/^mixamorig\d*:?/, ''))); base[n] = c; } });
    const rif = base.Talking?.tracks.find((t) => t.name === 'Hips.position')?.values[1] || 0.94;
    this.persone = {};
    PERSONE.forEach((n, i) => {
      const g = scene[i]; if (!g) return; const sc = g.scene; const ossa = new Set(); let hips = null, cima = null, testa = null;
      sc.traverse((x) => { if (x.isBone) { x.name = x.name.replace(/^mixamorig\d*:?/, ''); ossa.add(x.name); if (x.name === 'Hips') hips = x; if (x.name === 'HeadTop_End') cima = x; if (x.name === 'Head') testa = x; } });
      sc.updateMatrixWorld(true); const h = (cima || testa).getWorldPosition(new T.Vector3()).y * (cima ? 1 : 1.08);
      const scala = h < 1.3 || h > 2.1 ? 1.72 / h : 1; const f = (hips?.position.y || rif) / rif;
      const clips = {};
      for (const [m, c0] of Object.entries(base)) {
        const c = c0.clone(); c.tracks = c.tracks.filter((t) => ossa.has(t.name.split('.')[0]));
        const pos = c.tracks.find((t) => t.name === 'Hips.position');
        if (pos) {
          const v = pos.values; const zf = /Stand_To_Sit|Sit_To_Stand/.test(m) ? SPOSTO / Math.max(0.1, Math.abs(m === 'Stand_To_Sit' ? v[v.length - 1] : v[v.length - 1] - v[2]) * f * scala) : 1;
          const z0 = m === 'Sit_To_Stand' ? v[2] : 0;
          for (let k = 0; k < v.length; k += 3) { v[k] *= f; v[k + 1] *= f; v[k + 2] = (z0 + (v[k + 2] - z0) * zf) * f; }
          if (/Walking|Running|Talking|Drinking|Waving|Typing|Sitting/.test(m)) for (let k = 0; k < v.length; k += 3) { v[k] = v[0]; v[k + 2] = v[2]; } // sul posto: niente scivolate
        }
        clips[m] = c;
      }
      this.persone[n] = { scena: sc, scala, clips };
    });
    if (!Object.keys(this.persone).length) throw new Error('personaggi non caricati');
    this.onCarica(0.97, 'Accendo le luci…');
    const metti = (g, x, z, s, ry = 0) => { const o = SkeletonUtils.clone(g.scene); o.position.set(x, 0, z); o.scale.setScalar(s); o.rotation.y = ry; o.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); S.add(o); return o; };
    setTimeout(async () => {
      try {
        const [divano, poltrona] = await Promise.all([gl.loadAsync(BASE + 'Divano.glb'), gl.loadAsync(BASE + 'Poltrona.glb')]);
        metti(divano, 6, 13.6, 1.6, Math.PI); metti(poltrona, 3.2, 11.8, 1.5, Math.PI * 0.75); metti(poltrona, 8.8, 11.8, 1.5, -Math.PI * 0.75);
        const pianta = await gl.loadAsync(BASE + 'Pianta.glb');
        this.piante = [[-6.6, -5.6], [6.6, -5.6], [-6.6, 7.8], [17.6, 9.2], [1.6, 13.2], [10.4, 10.2], [-18.6, 8.6], [19.5, -4.4]].map(([x, z], i) => metti(pianta, x, z, 3.0 + (i % 3) * 0.25, i));
      } catch (e) { console.warn('arredi', e); }
    }, 300);
    // telecamera e tocchi
    const O = (this.O = new OrbitControls(C, R.domElement));
    Object.assign(O, { enableDamping: true, dampingFactor: 0.085, screenSpacePanning: false, minDistance: 5, maxDistance: 62, maxPolarAngle: 1.22, minPolarAngle: 0.28, rotateSpeed: 0.55, zoomSpeed: 0.9, panSpeed: 1.1 });
    O.touches = { ONE: T.TOUCH.PAN, TWO: T.TOUCH.DOLLY_ROTATE };
    O.mouseButtons = { LEFT: T.MOUSE.PAN, MIDDLE: T.MOUSE.DOLLY, RIGHT: T.MOUSE.ROTATE };
    O.addEventListener('start', () => { this.ultimoTocco = performance.now(); this.volo = null; });
    this._tocchi();
    this.etichette = document.createElement('div'); this.etichette.className = 'mondo-et'; this.box.appendChild(this.etichette);
    this.tagCerv = document.createElement('button'); this.tagCerv.className = 'tag-cerv'; this.tagCerv.innerHTML = '<b>CERVELLO</b><span>In ascolto</span>'; this.tagCerv.onclick = () => this.onTocca({ tipo: 'cervello' }); this.etichette.appendChild(this.tagCerv);
    this.ridimensiona(); this.ro = new ResizeObserver(() => this.ridimensiona()); this.ro.observe(this.box);
    this.inquadra('sede', null, 0);
    this.orologio = new T.Clock(); this.ultimoTocco = performance.now();
    const giro = () => { this.raf = requestAnimationFrame(giro); if (document.hidden) return; this._passo(Math.min(this.orologio.getDelta(), 0.05)); };
    giro();
    this._luceDelGiorno(); this.timerLuce = setInterval(() => this._luceDelGiorno(), 5 * 60000);
    this.ok = true;
  }

  ridimensiona() {
    const w = this.box.clientWidth || innerWidth, h = this.box.clientHeight || innerHeight;
    this.R.setSize(w, h); this.C.aspect = w / h; this.C.updateProjectionMatrix(); this.W = w; this.H = h;
  }

  // ---------- texture disegnate al volo ----------
  tela(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t._c = c; return t; }
  mat(o) { return new T.MeshStandardMaterial(o); }
  box3(w, h, d, m, x, y, z, par) { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); return o; }

  _ambiente() {
    const S = this.S;
    const parquet = this.tela(1024, 1024, (x, w, h) => { x.fillStyle = '#8a6540'; x.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) for (let k = 0; k < 5; k++) { const off = (r % 2) * 128, X = k * 256 + off - 256; x.fillStyle = `hsl(${30 + Math.random() * 6},${38 + Math.random() * 10}%,${52 + Math.random() * 14}%)`; x.fillRect(X, r * 64, 254, 62); for (let g = 0; g < 16; g++) { x.strokeStyle = `rgba(80,50,20,${Math.random() * 0.12})`; x.beginPath(); const y = r * 64 + Math.random() * 62; x.moveTo(X, y); x.bezierCurveTo(X + 86, y + caso(-3, 3), X + 166, y + caso(-3, 3), X + 254, y); x.stroke(); } } });
    parquet.wrapS = parquet.wrapT = T.RepeatWrapping; parquet.repeat.set(5, 4);
    const pav = new T.Mesh(new T.PlaneGeometry(46, 36), this.mat({ map: parquet, roughness: 0.42 })); pav.rotation.x = -Math.PI / 2; pav.position.set(0, 0, 0); pav.receiveShadow = true; S.add(pav);
    this.pavimento = pav;
    const muro = this.mat({ color: '#f1f5f9', roughness: 0.9 });
    this.finestre = this.mat({ color: '#9fb6cc', roughness: 0.08, metalness: 0.6, envMapIntensity: 1.6, emissive: '#000000' });
    const frase = (righe, sotto, col) => () => new T.Mesh(new T.PlaneGeometry(3.6, 2.4), new T.MeshBasicMaterial({ map: this.tela(900, 600, (x, w, h) => { x.fillStyle = '#f8fafc'; x.fillRect(0, 0, w, h); x.fillStyle = col; x.fillRect(60, 120, 90, 12); x.fillStyle = '#0f172a'; x.font = '900 92px Inter, system-ui, sans-serif'; let y = 232; for (const r of righe) { x.fillText(r, 60, y); y += 104; } x.fillStyle = '#64748b'; x.font = '600 36px Inter, system-ui, sans-serif'; x.fillText(sotto, 60, y + 20); }) }));
    const quadro = (seme) => () => { const g = new T.Group(); this.box3(2.6, 2.0, 0.08, this.mat({ color: '#1f2937', roughness: 0.5 }), 0, 0, 0, g); const tele = new T.Mesh(new T.PlaneGeometry(2.4, 1.8), new T.MeshBasicMaterial({ map: this.tela(600, 450, (x, w, h) => { const pal = [['#f59e0b', '#ef4444', '#0ea5e9', '#f1f5f9'], ['#0f172a', '#f43f5e', '#fbbf24', '#e2e8f0'], ['#14b8a6', '#6366f1', '#f97316', '#fefce8']][seme]; x.fillStyle = pal[3]; x.fillRect(0, 0, w, h); for (let k = 0; k < 9; k++) { x.fillStyle = pal[k % 3]; x.globalAlpha = 0.85; x.beginPath(); if (k % 2) x.arc(80 + ((k * 137 + seme * 50) % 440), 60 + ((k * 89) % 330), 30 + ((k * 23) % 90), 0, 7); else x.rect((k * 97 + seme * 30) % 480, (k * 61) % 380, 60 + ((k * 31) % 150), 14 + ((k * 17) % 60)); x.fill(); } }) })); tele.position.z = 0.045; g.add(tele); return g; };
    const neon = () => { const t = this.tela(900, 620, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5b3a22'); gr.addColorStop(1, '#3b2414'); x.fillStyle = gr; x.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 30) { x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(i, 0, 4, h); } x.textAlign = 'center'; x.shadowColor = '#fbbf24'; x.shadowBlur = 40; x.fillStyle = '#fff7d6'; x.font = '900 190px Inter, system-ui, sans-serif'; x.fillText('BOOM!', w / 2, 300); x.shadowColor = '#38bdf8'; x.fillStyle = '#e0f2fe'; x.font = '800 70px Inter, system-ui, sans-serif'; x.fillText('IL SUCCESSO', w / 2, 420); x.shadowBlur = 0; x.fillStyle = 'rgba(255,255,255,.55)'; x.font = '600 30px Inter, system-ui, sans-serif'; x.fillText('storie vere di aziende e imprenditori', w / 2, 520); }); return new T.Mesh(new T.PlaneGeometry(3.8, 2.6), new T.MeshBasicMaterial({ map: t })); };
    const DECO = { B0: frase(['PENSA', 'IN GRANDE.'], 'Ogni impero è partito da un garage', '#f59e0b'), B2: quadro(0), B4: frase(['LA VERITÀ', 'È LA STORIA'], 'migliore che esista', '#0ea5e9'), B6: quadro(1), B8: frase(['OGNI GIORNO', 'UN VIDEO'], 'migliore di ieri', '#ef4444'), L1: quadro(2), L3: neon, L5: frase(['FATTI,', 'NON PAROLE.'], 'BOOM! IL SUCCESSO', '#8b5cf6') };
    for (const [w, x, z, ry, k] of [[46, 0, -18, 0, 'B'], [36, -23, 0, Math.PI / 2, 'L']]) {
      const m = new T.Mesh(new T.BoxGeometry(w, 4.4, 0.3), muro); m.position.set(x, 2.2, z); m.rotation.y = ry; m.receiveShadow = true; S.add(m);
      let slot = 0;
      for (let i = -w / 2 + 3; i < w / 2 - 2; i += 4.2, slot++) {
        const d = DECO[k + slot]; const f = d ? d() : new T.Mesh(new T.PlaneGeometry(3.6, 2.6), this.finestre);
        f.position.set(ry ? x + 0.17 : x + i, 2.25, ry ? i : z + 0.17); f.rotation.y = ry; S.add(f);
      }
    }
    // battiscopa di luce sul bordo del pavimento: dà profondità
    const bordo = new T.Mesh(new T.BoxGeometry(46, 0.12, 0.05), this.mat({ color: '#e2e8f0' })); bordo.position.set(0, 0.06, -17.8); S.add(bordo);
  }

  _schermo(col, tipo = 'grafici') {
    const t = this.tela(512, 640, (x, w, h) => {
      x.fillStyle = '#0f172a'; x.fillRect(0, 0, w, h);
      for (let p = 0; p < 2; p++) { const y0 = p * 320; x.fillStyle = col; x.fillRect(0, y0, w, 22); x.fillStyle = '#1e293b'; x.fillRect(12, y0 + 36, 140, 272);
        for (let i = 0; i < 9; i++) { x.fillStyle = i === 2 + p ? col : '#334155'; x.fillRect(22, y0 + 48 + i * 28, 110 - (i * 7) % 40, 12); }
        if (tipo === 'testo') for (let i = 0; i < 12; i++) { x.fillStyle = i % 4 === 0 ? col : '#475569'; x.fillRect(168, y0 + 44 + i * 22, 300 - ((i * 53) % 120), 9); }
        else { for (let c = 0; c < 3; c++) { x.fillStyle = '#1e293b'; x.fillRect(166 + c * 110, y0 + 36, 100, 110); x.fillStyle = col; for (let b = 0; b < 6; b++) { const hh = 15 + Math.random() * 70; x.fillRect(176 + c * 110 + b * 14, y0 + 136 - hh, 9, hh); } }
          x.strokeStyle = col; x.lineWidth = 3; x.beginPath(); for (let i = 0; i < 40; i++) x.lineTo(166 + i * 8, y0 + 250 - Math.sin(i / 4 + p) * 30 - Math.random() * 20); x.stroke(); }
      }
    });
    t.wrapT = T.RepeatWrapping; t.repeat.set(1, 0.5); return t;
  }

  _reparti() {
    const S = this.S;
    const legno = (this.legno = this.mat({ color: '#b98a5e', roughness: 0.55 })), bianco = (this.bianco = this.mat({ color: '#f8fafc', roughness: 0.35 })), nero = (this.nero = this.mat({ color: '#111827', roughness: 0.4, metalness: 0.4 }));
    const vetro = (this.vetro = new T.MeshStandardMaterial({ color: '#dbeafe', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.24, depthWrite: false }));
    this.colpi = [];
    for (const r of REPARTI) {
      const g = new T.Group(); g.position.set(r.x, 0, r.z); S.add(g); r.g = g; r.scrivanie = [];
      const tappeto = new T.Mesh(new T.PlaneGeometry(10, 7.5), this.mat({ color: new T.Color(r.col).lerp(new T.Color('#e5e7eb'), 0.8), roughness: 0.95 })); tappeto.rotation.x = -Math.PI / 2; tappeto.position.y = 0.012; tappeto.receiveShadow = true; g.add(tappeto);
      // bordo luminoso del tappeto: si accende quando il reparto lavora
      const alone = new T.Mesh(new T.RingGeometry(0.01, 1, 4, 1), new T.MeshBasicMaterial({ color: r.col, transparent: true, opacity: 0 })); alone.visible = false;
      const contorno = new T.LineSegments(new T.EdgesGeometry(new T.PlaneGeometry(10, 7.5)), new T.LineBasicMaterial({ color: r.col, transparent: true, opacity: 0 })); contorno.rotation.x = -Math.PI / 2; contorno.position.y = 0.02; g.add(contorno); r.contorno = contorno;
      for (const [w, px, pz, ry] of [[10, 0, -3.75, 0], [7.5, -5, 0, Math.PI / 2]]) { const p = new T.Mesh(new T.BoxGeometry(w, 2.4, 0.06), vetro); p.position.set(px, 1.2, pz); p.rotation.y = ry; g.add(p); const tel = new T.Mesh(new T.BoxGeometry(w, 0.07, 0.09), nero); tel.position.set(px, 2.43, pz); tel.rotation.y = ry; g.add(tel); const piede = new T.Mesh(new T.BoxGeometry(w, 0.05, 0.09), nero); piede.position.set(px, 0.03, pz); piede.rotation.y = ry; g.add(piede); }
      const ins = new T.Mesh(new T.PlaneGeometry(5.2, 0.7), new T.MeshBasicMaterial({ map: this.tela(1110, 150, (x, w, h) => { x.fillStyle = '#0f172a'; x.fillRect(0, 0, w, h); x.fillStyle = r.col; x.fillRect(0, h - 10, w, 10); x.font = '800 66px Inter, system-ui, sans-serif'; x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(r.n, 40, 72); }) }));
      ins.position.set(0, 2.05, -3.7); g.add(ins);
      const feltro = this.mat({ color: new T.Color(r.col).lerp(new T.Color('#64748b'), 0.55), roughness: 1 });
      SCRIVANIE.forEach(([dx, dz], k) => {
        const d = new T.Group(); d.position.set(dx, 0, dz); g.add(d);
        this.box3(2.4, 0.06, 1.1, legno, 0, 0.76, 0, d);
        for (const s of [-1.1, 1.1]) this.box3(0.06, 0.74, 1, bianco, s, 0.37, 0, d);
        this.box3(2.4, 0.5, 0.05, feltro, 0, 1.02, -0.57, d);
        const mon = this.box3(1.2, 0.7, 0.04, nero, 0, 1.25, -0.38, d);
        const tex = this._schermo(r.col, ['redazione', 'direzione'].includes(r.id) ? 'testo' : 'grafici');
        const scr = new T.Mesh(new T.PlaneGeometry(1.14, 0.64), new T.MeshBasicMaterial({ map: tex, color: '#9aa3b2' })); scr.position.set(0, 1.25, -0.357); d.add(scr);
        this.box3(0.06, 0.4, 0.06, nero, 0, 0.98, -0.4, d); this.box3(0.5, 0.02, 0.16, bianco, 0, 0.8, 0.3, d);
        const tazza = new T.Mesh(new T.CylinderGeometry(0.045, 0.04, 0.1, 16), this.mat({ color: ['#f8fafc', r.col, '#1f2937'][k % 3], roughness: 0.4 })); tazza.position.set(0.85, 0.84, 0.2); d.add(tazza);
        const sedia = new T.Group(); sedia.position.set(0, 0, SEDUTA - 0.02); d.add(sedia);
        this.box3(0.55, 0.08, 0.5, nero, 0, 0.5, 0, sedia); this.box3(0.55, 0.62, 0.06, nero, 0, 0.85, 0.24, sedia); this.box3(0.06, 0.45, 0.06, nero, 0, 0.25, 0, sedia);
        const stella = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.03, 5), nero); stella.position.y = 0.04; sedia.add(stella);
        r.scrivanie.push({ g: d, k, tex, scr, sedia, libera: true });
        this.schermi.push({ tex, scr, r, k, attivo: false });
      });
      // invisibile, serve a capire dove tocchi
      const colpo = new T.Mesh(new T.BoxGeometry(10, 2.6, 7.5), new T.MeshBasicMaterial({ visible: false })); colpo.position.y = 1.3; colpo.userData = { tipo: 'reparto', id: r.id }; g.add(colpo); this.colpi.push(colpo);
      // lampade a sospensione
      for (const lx of [-2.6, 2.6]) { const l = new T.Group(); l.position.set(lx, 0, -0.2); g.add(l); const cav = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 1.3), nero); cav.position.y = 3.75; l.add(cav); const cup = new T.Mesh(new T.CylinderGeometry(0.12, 0.42, 0.3, 32, 1, true), this.mat({ color: '#111827', side: T.DoubleSide, roughness: 0.4 })); cup.position.y = 3.0; l.add(cup); const b = new T.Mesh(new T.SphereGeometry(0.1, 16, 12), new T.MeshBasicMaterial({ color: '#fff1c1' })); b.position.y = 2.93; l.add(b); }
    }
  }

  // arredi su misura per ogni reparto
  _arredi() {
    const { legno, bianco, nero, vetro } = this; const gR = (id) => REPARTI.find((r) => r.id === id);
    const box = (...a) => this.box3(...a);
    // REDAZIONE: libreria piena, bacheca dell'inchiesta con fili rossi e il titolo della storia del momento
    { const r = gR('redazione'), g = r.g; const lib = new T.Group(); lib.position.set(-4.6, 0, 0.6); lib.rotation.y = Math.PI / 2; g.add(lib);
      box(3.2, 2.2, 0.04, legno, 0, 1.1, -0.18, lib); for (const sx of [-1.58, 1.58]) box(0.04, 2.2, 0.4, legno, sx, 1.1, 0, lib); box(3.2, 0.04, 0.4, legno, 0, 2.2, 0, lib);
      const libri = []; for (let s = 0; s < 4; s++) { box(3.1, 0.04, 0.38, bianco, 0, 0.3 + s * 0.5, 0.02, lib); let xx = -1.45; while (xx < 1.4) { const w = caso(0.05, 0.11), hh = caso(0.28, 0.42); libri.push([w, hh, xx + w / 2, 0.32 + s * 0.5 + hh / 2]); xx += w + 0.012; if (Math.random() < 0.08) xx += 0.25; } }
      const lg = new T.BoxGeometry(1, 1, 0.26), im = new T.InstancedMesh(lg, this.mat({ roughness: 0.8 }), libri.length); const M = new T.Matrix4(), Q = new T.Quaternion(), c = new T.Color();
      libri.forEach(([w, hh, x, y], i) => { M.compose(new T.Vector3(x, y, 0.05), Q, new T.Vector3(w, hh, 1)); im.setMatrixAt(i, M); im.setColorAt(i, c.setHSL(Math.random(), caso(0.35, 0.6), caso(0.35, 0.55))); }); im.castShadow = true; lib.add(im);
      this.texBacheca = this.tela(960, 400, (x) => this._disegnaBacheca(x, '')); const b = new T.Mesh(new T.PlaneGeometry(3.6, 1.5), new T.MeshBasicMaterial({ map: this.texBacheca })); b.position.set(2.6, 1.55, -3.68); g.add(b); }
    // REGIA: parete moodboard con le foto scelte davvero, doppio monitor
    { const r = gR('regia'), g = r.g; this.mood = [];
      for (let k = 0; k < 8; k++) { const ph = new T.Mesh(new T.PlaneGeometry(0.62, 0.78), new T.MeshBasicMaterial({ map: this._segnaposto(k) })); ph.position.set(-4.0 + (k % 4) * 0.74 + (k > 3 ? 0.37 : 0), k > 3 ? 1.0 : 1.88, -3.68); ph.rotation.z = (((k * 7) % 5) - 2) * 0.02; g.add(ph); this.mood.push(ph); }
      for (const s of r.scrivanie) { const m2 = new T.Mesh(new T.BoxGeometry(0.7, 0.5, 0.04), nero); m2.position.set(0.85, 1.15, -0.3); m2.rotation.y = -0.4; s.g.add(m2); const sc = new T.Mesh(new T.PlaneGeometry(0.66, 0.46), new T.MeshBasicMaterial({ map: this._segnaposto(s.k + 2) })); sc.position.set(0.84, 1.15, -0.278); sc.rotation.y = -0.4; s.g.add(sc); this.mood.push(sc); } }
    // MONTAGGIO: monitor ultrawide con la timeline, casse da studio, pannelli fonoassorbenti
    { const r = gR('montaggio'), g = r.g;
      const tl = (this.timeline = this.tela(1024, 300, (x, w, h) => { x.fillStyle = '#0b1020'; x.fillRect(0, 0, w, h); x.fillStyle = '#1e293b'; x.fillRect(0, 0, w, 140); x.fillStyle = '#334155'; x.fillRect(330, 12, 360, 118); for (let t = 0; t < 5; t++) { let xx = 10; while (xx < w * 2) { const l = caso(30, 150); x.fillStyle = ['#6366f1', '#22c55e', '#f59e0b', '#38bdf8', '#f43f5e'][t]; x.globalAlpha = 0.8; x.fillRect(xx % w, 150 + t * 28, l, 22); xx += l + 6; } } x.globalAlpha = 1; }));
      tl.wrapS = T.RepeatWrapping;
      this.anteprimaMont = new T.MeshBasicMaterial({ map: this._segnaposto(5) });
      for (const s of r.scrivanie) { s.scr.visible = false; s.g.children.filter((c) => c.geometry?.parameters?.width === 1.2).forEach((c) => (c.visible = false)); box(2.0, 0.6, 0.05, nero, 0, 1.25, -0.4, s.g); const sc = new T.Mesh(new T.PlaneGeometry(1.94, 0.56), new T.MeshBasicMaterial({ map: tl })); sc.position.set(0, 1.25, -0.372); s.g.add(sc); s.tex = tl;
        const pv = new T.Mesh(new T.PlaneGeometry(0.42, 0.236), this.anteprimaMont); pv.position.set(0, 1.42, -0.37); s.g.add(pv);
        for (const sx of [-1.05, 1.05]) { box(0.2, 0.32, 0.22, nero, sx, 0.95, -0.25, s.g); const cono = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.01, 20), this.mat({ color: '#d4d4d8' })); cono.rotation.x = Math.PI / 2; cono.position.set(sx, 0.93, -0.135); s.g.add(cono); } }
      this.schermi.filter((x) => x.r === r).forEach((x) => (x.tex = tl));
      for (let k = 0; k < 10; k++) box(0.55, 0.55, 0.06, this.mat({ color: k % 3 ? '#1f2937' : '#4338ca', roughness: 1 }), -4.2 + (k % 5) * 0.62, 0.9 + Math.floor(k / 5) * 0.62, -3.66, g); }
    // STUDIO VOCE: cabina, microfono, pannelli piramidali, ON AIR che si accende quando registra
    { const r = gR('voce'), g = r.g; const cab = new T.Group(); cab.position.set(2.4, 0, -1.2); g.add(cab);
      r.scrivanie.filter((s) => s.g.position.x > 0).forEach((s) => { s.g.visible = false; s.libera = false; s.nascosta = true; });
      box(3.6, 0.05, 3.4, this.mat({ color: '#334155', roughness: 0.9 }), 0, 0.03, 0.6, cab);
      for (const [w, x, z, ry] of [[3.4, -1.8, 0.6, Math.PI / 2], [3.6, 0, 2.3, 0]]) { const p = new T.Mesh(new T.BoxGeometry(w, 2.4, 0.06), vetro); p.position.set(x, 1.2, z); p.rotation.y = ry; cab.add(p); }
      const foam = this.mat({ color: '#1e1b4b', roughness: 1 }); const cg = new T.ConeGeometry(0.2, 0.18, 4); const fi = new T.InstancedMesh(cg, foam, 24); const M = new T.Matrix4(), Q = new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, Math.PI / 4, 0, 'YXZ'));
      for (let i = 0; i < 24; i++) { M.compose(new T.Vector3(-1.45 + (i % 6) * 0.58, 0.6 + Math.floor(i / 6) * 0.45, -1.05), Q, new T.Vector3(1, 1, 1)); fi.setMatrixAt(i, M); } cab.add(fi);
      box(3.6, 2.4, 0.1, this.mat({ color: '#111827', roughness: 1 }), 0, 1.2, -1.15, cab);
      box(0.03, 1.5, 0.03, nero, 0, 0.75, 0.4, cab); const mic = new T.Mesh(new T.CapsuleGeometry(0.07, 0.16, 8, 16), this.mat({ color: '#a1a1aa', metalness: 0.9, roughness: 0.25 })); mic.position.set(0, 1.55, 0.45); mic.rotation.x = 0.4; cab.add(mic);
      const pop = new T.Mesh(new T.CircleGeometry(0.13, 32), new T.MeshBasicMaterial({ color: '#111', transparent: true, opacity: 0.55, side: T.DoubleSide })); pop.position.set(0, 1.55, 0.68); cab.add(pop);
      box(1.4, 0.05, 0.6, legno, 0.6, 0.9, -0.1, cab); box(0.05, 0.9, 0.5, bianco, 0, 0.45, -0.1, cab); box(0.05, 0.9, 0.5, bianco, 1.25, 0.45, -0.1, cab);
      this.onAir = new T.MeshBasicMaterial({ map: this.tela(480, 160, (x, w, h) => { x.fillStyle = '#7f1d1d'; x.fillRect(0, 0, w, h); x.textAlign = 'center'; x.shadowColor = '#ff4d4d'; x.shadowBlur = 30; x.fillStyle = '#ffe4e6'; x.font = '900 96px Inter, system-ui, sans-serif'; x.fillText('ON AIR', w / 2, 118); }), color: '#555' });
      const oa = new T.Mesh(new T.PlaneGeometry(1.2, 0.4), this.onAir); oa.position.set(0, 2.25, -1.08); cab.add(oa);
      this.luceOnAir = new T.PointLight('#ff6b6b', 0, 4.5); this.luceOnAir.position.set(0, 2.0, -0.4); cab.add(this.luceOnAir);
      // il posto di chi registra: in piedi davanti al microfono
      r.posti = [{ locale: [2.4, -0.15], verso: Math.PI, via: [[5.8, 0], [3.4, 0.6]], cabina: true }]; }
    // GRAFICA: parete con le copertine vere, tavolette grafiche, ring light
    { const r = gR('grafica'), g = r.g; this.cornici = [];
      for (let k = 0; k < 6; k++) { const c = new T.Group(); c.position.set(-3.3 + (k % 3) * 1.75, k > 2 ? 0.95 : 1.85, -3.66); g.add(c); box(1.62, 0.95, 0.04, this.mat({ color: '#0f172a' }), 0, 0, 0, c); const ph = new T.Mesh(new T.PlaneGeometry(1.52, 0.855), new T.MeshBasicMaterial({ map: this._segnaposto(k, true) })); ph.position.z = 0.025; c.add(ph); this.cornici.push(ph); }
      for (const s of r.scrivanie) { box(0.5, 0.015, 0.34, nero, 0.65, 0.8, 0.1, s.g); box(0.01, 0.01, 0.2, bianco, 0.95, 0.81, 0.1, s.g); this.cornici.push(s.scr); }
      const rl = new T.Group(); rl.position.set(4.0, 0, 2.6); g.add(rl); box(0.03, 1.7, 0.03, nero, 0, 0.85, 0, rl);
      this.anello = new T.MeshBasicMaterial({ color: '#a8a29e' }); const an = new T.Mesh(new T.TorusGeometry(0.32, 0.035, 12, 48), this.anello); an.position.y = 1.85; an.rotation.y = -0.8; rl.add(an); }
    // DIREZIONE: TV coi numeri del canale, tavolo riunioni
    { const r = gR('direzione'), g = r.g; r.scrivanie.filter((s) => s.g.position.z > 0).forEach((s) => { s.g.visible = false; s.libera = false; s.nascosta = true; });
      this.texTv = this.tela(1040, 584, (x) => this._disegnaTv(x, {})); const tv = new T.Mesh(new T.PlaneGeometry(2.6, 1.46), new T.MeshBasicMaterial({ map: this.texTv })); tv.position.set(0, 1.6, -3.68); g.add(tv); box(2.7, 1.55, 0.04, nero, 0, 1.6, -3.71, g);
      const tav = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 0.05, 48), legno); tav.position.set(0, 0.75, 1.9); tav.castShadow = true; g.add(tav); box(0.1, 0.72, 0.1, nero, 0, 0.37, 1.9, g);
      for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; const sd = new T.Group(); sd.position.set(Math.cos(a) * 1.55, 0, 1.9 + Math.sin(a) * 1.55); sd.rotation.y = -a - Math.PI / 2; g.add(sd); box(0.5, 0.08, 0.5, this.mat({ color: '#e5e7eb', roughness: 0.6 }), 0, 0.48, 0, sd); box(0.5, 0.5, 0.06, this.mat({ color: '#e5e7eb', roughness: 0.6 }), 0, 0.75, 0.24, sd); box(0.05, 0.44, 0.05, nero, 0, 0.22, 0, sd); } }
    // ANGOLO CAFFÈ nella lounge
    { const g = new T.Group(); g.position.set(12.6, 0, 15.2); this.S.add(g);
      box(3.4, 0.95, 0.7, legno, 0, 0.475, 0, g); box(3.5, 0.05, 0.78, bianco, 0, 0.97, 0, g);
      box(0.55, 0.6, 0.45, this.mat({ color: '#9ca3af', metalness: 0.85, roughness: 0.25 }), -0.8, 1.3, -0.05, g); box(0.4, 0.08, 0.3, nero, -0.8, 1.06, 0.1, g);
      for (let i = 0; i < 4; i++) { const t = new T.Mesh(new T.CylinderGeometry(0.045, 0.04, 0.1, 14), this.mat({ color: '#f8fafc' })); t.position.set(0.2 + i * 0.22, 1.05, 0.1); g.add(t); }
      const ins = new T.Mesh(new T.PlaneGeometry(1.6, 0.45), new T.MeshBasicMaterial({ map: this.tela(640, 180, (x, w, h) => { x.fillStyle = '#1c1917'; x.fillRect(0, 0, w, h); x.fillStyle = '#fbbf24'; x.font = '800 64px Inter, system-ui, sans-serif'; x.textAlign = 'center'; x.fillText('☕ CAFFÈ', w / 2, 112); }) })); ins.position.set(0.6, 2.1, -0.36); g.add(ins); box(1.7, 0.5, 0.04, nero, 0.6, 2.1, -0.4, g); }
    const tavolino = new T.Mesh(new T.CylinderGeometry(0.7, 0.7, 0.45, 32), legno); tavolino.position.set(6, 0.22, 11.6); tavolino.castShadow = true; this.S.add(tavolino);
  }

  _segnaposto(k, largo = false) {
    const cols = [['#0ea5e9', '#1e3a8a'], ['#f59e0b', '#7c2d12'], ['#ef4444', '#450a0a'], ['#22c55e', '#14532d'], ['#a855f7', '#3b0764'], ['#64748b', '#0f172a']][k % 6];
    return this.tela(largo ? 512 : 300, largo ? 288 : 380, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.12)'; x.beginPath(); x.arc(w * 0.7, h * 0.35, h * 0.28, 0, 7); x.fill(); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, h * 0.72, w, h * 0.28); });
  }
  _disegnaBacheca(x, titolo) {
    const w = 960, h = 400; x.fillStyle = '#b08850'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(60,35,10,${Math.random() * 0.15})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    const pts = []; for (let k = 0; k < 9; k++) { const px = 60 + (k % 5) * 190 + (k > 4 ? 90 : 0), py = k > 4 ? 270 : 90; pts.push([px + 50, py + 40]); x.save(); x.translate(px + 50, py + 45); x.rotate(((k % 3) - 1) * 0.05); x.fillStyle = k % 3 ? '#fefce8' : '#e2e8f0'; x.fillRect(-55, -45, 110, 90); x.fillStyle = '#94a3b8'; x.fillRect(-45, -35, 90, 50); x.fillStyle = '#334155'; x.fillRect(-45, 22, 70, 6); x.restore(); }
    x.strokeStyle = '#dc2626'; x.lineWidth = 3; x.beginPath(); for (const [a, b] of [[0, 5], [5, 2], [2, 7], [1, 6], [6, 3], [3, 8], [4, 8]]) { x.moveTo(...pts[a]); x.lineTo(...pts[b]); } x.stroke(); for (const p of pts) { x.fillStyle = '#ef4444'; x.beginPath(); x.arc(p[0], p[1] - 40, 7, 0, 7); x.fill(); }
    if (titolo) { x.save(); x.translate(w / 2, 196); x.rotate(-0.02); x.fillStyle = '#fef9c3'; x.fillRect(-300, -34, 600, 68); x.fillStyle = '#111'; x.font = '800 34px Inter, system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; let t = titolo; while (x.measureText(t).width > 570 && t.length > 8) t = t.slice(0, -2); x.fillText(t === titolo ? t : t + '…', 0, 2); x.restore(); }
  }
  _disegnaTv(x, d) {
    const w = 1040, h = 584; x.fillStyle = '#0b1020'; x.fillRect(0, 0, w, h); x.fillStyle = '#e2e8f0'; x.font = '800 40px Inter, system-ui, sans-serif'; x.fillText('BOOM! IL SUCCESSO · ' + new Date().toLocaleDateString('it-IT', { month: 'long' }), 40, 70);
    const kp = [['Da guardare', d.daGuardare ?? '–'], ['In lavorazione', d.inLavoro ?? '–'], ['Pronti', d.pronti ?? '–'], ['Spesa mese', d.spesa != null ? d.spesa + ' $' : '–']];
    kp.forEach(([a, b], i) => { x.fillStyle = '#1e293b'; x.fillRect(40 + i * 245, 110, 225, 150); x.fillStyle = '#94a3b8'; x.font = '600 26px Inter, system-ui, sans-serif'; x.fillText(a, 60 + i * 245, 155); x.fillStyle = '#fff'; x.font = '900 60px Inter, system-ui, sans-serif'; x.fillText(String(b), 60 + i * 245, 232); });
    const pct = d.budget ? Math.min(1, parseFloat(String(d.spesa).replace(',', '.')) / d.budget) : 0; x.fillStyle = '#1e293b'; x.fillRect(40, 300, 960, 22); x.fillStyle = pct > 0.9 ? '#ef4444' : '#8b5cf6'; x.fillRect(40, 300, 960 * pct, 22); x.fillStyle = '#94a3b8'; x.font = '600 24px Inter, system-ui, sans-serif'; x.fillText(`Budget del mese: ${d.budget ?? '–'} $`, 40, 360);
    x.strokeStyle = '#8b5cf6'; x.lineWidth = 6; x.beginPath(); for (let i = 0; i < 30; i++) x.lineTo(40 + i * 33, 540 - i * 4 - Math.sin(i) * 22); x.stroke();
  }

  _cervello() {
    const S = this.S; const cg = (this.cg = new T.Group()); cg.position.set(0, 0, 3.5); S.add(cg);
    const tav = new T.Mesh(new T.CylinderGeometry(2.4, 2.6, 0.9, 64), this.mat({ color: '#e2e8f0', roughness: 0.2, metalness: 0.3 })); tav.position.y = 0.45; tav.castShadow = tav.receiveShadow = true; cg.add(tav);
    this.piano = new T.Mesh(new T.CylinderGeometry(2.3, 2.3, 0.04, 64), new T.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.5 })); this.piano.position.y = 0.92; cg.add(this.piano);
    this.fascio = new T.Mesh(new T.CylinderGeometry(1.4, 2.0, 3.2, 48, 1, true), new T.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.1, side: T.DoubleSide, depthWrite: false })); this.fascio.position.y = 2.5; cg.add(this.fascio);
    this.globo = new T.Mesh(new T.IcosahedronGeometry(0.9, 3), new T.MeshBasicMaterial({ color: '#38bdf8', wireframe: true, transparent: true, opacity: 0.75 })); this.globo.position.y = 2.6; cg.add(this.globo);
    this.nucleo = new T.Mesh(new T.SphereGeometry(0.42, 32, 24), new T.MeshBasicMaterial({ color: '#e0f2fe' })); this.nucleo.position.y = 2.6; cg.add(this.nucleo);
    this.anelli = [0, 1, 2].map((k) => { const a = new T.Mesh(new T.TorusGeometry(1.3 + k * 0.3, 0.015, 8, 128), new T.MeshBasicMaterial({ color: k === 1 ? '#a78bfa' : '#7dd3fc' })); a.position.y = 2.6; a.rotation.set(Math.PI / 2 + k * 0.6, k * 0.8, 0); cg.add(a); return a; });
    // particelle che salgono dal tavolo
    const n = 60, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * 7, r = Math.random() * 1.8; pos.set([Math.cos(a) * r, 1 + Math.random() * 3, Math.sin(a) * r], i * 3); }
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3)); this.scintille = new T.Points(pg, new T.PointsMaterial({ color: '#bae6fd', size: 0.07, transparent: true, opacity: 0.8, depthWrite: false })); cg.add(this.scintille);
    const colpo = new T.Mesh(new T.CylinderGeometry(2.6, 2.6, 4.5, 16), new T.MeshBasicMaterial({ visible: false })); colpo.position.y = 2.2; colpo.userData = { tipo: 'cervello' }; cg.add(colpo); this.colpi.push(colpo);
    // il filo di dati che va dal Cervello a chi lavora: texture a trattini che scorre
    this.texFilo = this.tela(256, 16, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(125,211,252,0)'); g.addColorStop(0.5, 'rgba(186,230,253,1)'); g.addColorStop(1, 'rgba(125,211,252,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
    this.texFilo.wrapS = T.RepeatWrapping;
  }

  // ---------- luce: giorno, tramonto, sera ----------
  _luceDelGiorno() {
    const h = new Date().getHours() + new Date().getMinutes() / 60;
    const giorno = h >= 7.5 && h <= 18.5, sera = !giorno;
    this.sole.intensity = giorno ? 2.4 : 0.7; this.sole.color.set(giorno ? (h > 17 ? '#ffd9a8' : '#fff4e5') : '#c7d2fe');
    this.S.background.set(giorno ? '#cfdbe6' : '#1e293b'); this.S.fog.color.copy(this.S.background);
    this.finestre.color.set(giorno ? '#9fb6cc' : '#1e2a44'); this.finestre.emissive.set(sera ? '#0b1430' : '#000');
    this.emi.intensity = giorno ? 0.6 : 0.95; this.S.environmentIntensity = giorno ? 0.55 : 0.75;
    this.sera = sera;
  }

  // =====================================================================
  // AGENTI
  // =====================================================================
  repartoDi(codice) { return REPARTI.find((r) => r.agenti.includes(codice)) || REPARTI.find((r) => /grafic|social|tiktok|insta/.test(codice) && r.id === 'grafica') || REPARTI[1]; }

  // lista: [{ codice, nome, colore }]
  agenti(lista) {
    for (const a of lista) {
      if (this.agentiMap.has(a.codice)) { Object.assign(this.agentiMap.get(a.codice).info, a); continue; }
      const r = this.repartoDi(a.codice);
      let posto;
      if (r.posti?.length && !r.posti[0].preso) { posto = r.posti[0]; posto.preso = true; }
      else { const s = r.scrivanie.find((x) => x.libera) || r.scrivanie.find((x) => !x.nascosta); s.libera = false; const [dx, dz] = SCRIVANIE[s.k]; posto = { locale: [dx, dz + SEDUTA], verso: Math.PI, scrivania: s }; }
      // ogni agente è una persona diversa (Mixamo), con le sue mosse adattate al suo corpo
      const chi = PERSONA_DI[a.codice] || PERSONE[this.agentiMap.size % PERSONE.length];
      const P = this.persone[chi] || Object.values(this.persone)[0];
      const corpo = SkeletonUtils.clone(P.scena); corpo.scale.setScalar(P.scala); corpo.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; } });
      let testa = null; corpo.traverse((x) => { if (x.isBone && (x.name === 'Head' || (!testa && x.name === 'Neck'))) testa = x; });
      const o = new T.Group(); o.add(corpo);
      const mx = new T.AnimationMixer(corpo);
      const cart = new T.Mesh(new T.BoxGeometry(0.32, 0.04, 0.24), new T.MeshStandardMaterial({ color: a.colore || '#f59e0b', emissive: a.colore || '#f59e0b', emissiveIntensity: 0.6 })); cart.position.set(0.2, 0.95, 0.28); cart.visible = false; o.add(cart);
      const anello = new T.Mesh(new T.RingGeometry(0.42, 0.5, 48), new T.MeshBasicMaterial({ color: a.colore || '#38bdf8', transparent: true, opacity: 0, depthWrite: false })); anello.rotation.x = -Math.PI / 2; anello.position.y = 0.03; o.add(anello);
      const colpo = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 1.9, 8), new T.MeshBasicMaterial({ visible: false })); colpo.position.y = 0.95; colpo.userData = { tipo: 'agente', codice: a.codice }; o.add(colpo); this.colpi.unshift(colpo);
      const tag = document.createElement('button'); tag.className = 'tag-ag'; tag.style.setProperty('--c', a.colore || '#38bdf8');
      tag.innerHTML = `<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="8"/><circle cx="10" cy="10" r="8" class="v"/></svg><span class="tn">${esc(a.nome)}</span><span class="ts"></span>`;
      tag.onclick = (e) => { e.stopPropagation(); this.onTocca({ tipo: 'agente', codice: a.codice }); };
      const fum = document.createElement('div'); fum.className = 'fum-ag'; this.etichette.append(tag, fum);
      const ag = { info: a, r, posto, o, mx, P, testa, azioni: {}, cart, anello, tag, fum, stato: 'in_attesa', progresso: 0, piano: [], attesa: caso(6, 25), dove: 'posto', att: null, vel: 1.4, seduto: !posto.inPiedi };
      mx.addEventListener('finished', (e) => { if (e.action === ag.unaVolta) { const f = ag.fineUnaVolta; ag.unaVolta = ag.fineUnaVolta = null; f?.(); } });
      const [px, pz] = this._mondo(r, posto.locale); o.position.set(px, 0, pz); o.rotation.y = posto.verso; ag.verso = posto.verso; this.S.add(o);
      this.agentiMap.set(a.codice, ag); this.animati.push(mx);
      this._fermo(ag, 0); mx.setTime(Math.random() * 4);
    }
    // chi non c'è più esce di scena
    for (const [c, ag] of this.agentiMap) if (!lista.some((a) => a.codice === c)) { this.S.remove(ag.o); ag.tag.remove(); ag.fum.remove(); if (ag.posto.scrivania) ag.posto.scrivania.libera = true; if (ag.posto.cabina) ag.posto.preso = false; this.agentiMap.delete(c); }
  }

  // ---------- il corpo: quale mossa fa adesso ----------
  _mossa(ag, nome, { fade = 0.35, unaVolta = false, poi = null, vel = 1 } = {}) {
    const clip = ag.P.clips[nome]; if (!clip) { poi?.(); return; }
    const a = (ag.azioni[nome] ||= ag.mx.clipAction(clip));
    const prima = ag.att ? ag.azioni[ag.att] : null;
    if (ag.att === nome && !unaVolta) { a.timeScale = vel; return; }
    a.reset(); a.timeScale = vel; a.setLoop(unaVolta ? T.LoopOnce : T.LoopRepeat); a.clampWhenFinished = unaVolta; a.enabled = true; a.setEffectiveWeight(1); a.play();
    if (prima && prima !== a) { if (fade > 0) prima.crossFadeTo(a, fade, false); else prima.stop(); }
    if (!unaVolta) a.time = Math.random() * clip.duration;
    ag.att = nome;
    if (unaVolta) { ag.unaVolta = a; ag.fineUnaVolta = poi; }
  }
  // cosa fa quando è fermo, secondo dove si trova e cosa deve fare
  _fermo(ag, fade = 0.4) {
    const lav = ag.stato === 'al_lavoro';
    if (ag.dove === 'posto') {
      if (ag.posto.inPiedi) return this._mossa(ag, sceglie(['Talking', 'Talking_1', 'Talking_3']), { fade, vel: lav ? 1 : 0.6 });
      if (lav) return this._mossa(ag, 'Typing', { fade });
      if (ag.stato === 'errore') return this._mossa(ag, 'Sitting_Idle', { fade, vel: 0.6 });
      return this._mossa(ag, Math.random() < 0.3 ? 'Sitting_Talking' : 'Sitting_Idle', { fade });
    }
    if (ag.dove === 'svago') return this._mossa(ag, ag.nodo === 'N' ? 'Drinking' : sceglie(['Talking', 'Talking_1', 'Talking_2', 'Talking_3']), { fade });
    return this._mossa(ag, sceglie(['Talking', 'Talking_1', 'Talking_2', 'Talking_3']), { fade });
  }
  _avanti(ag) { return new T.Vector3(Math.sin(ag.o.rotation.y), 0, Math.cos(ag.o.rotation.y)); }

  _mondo(r, [lx, lz]) { return [r.x + lx, r.z + lz]; }
  _porta(r) { return r.lato ? [5.8, 0] : [0, 4.6]; }
  // punto davanti alla sedia dove ci si ferma prima di sedersi
  _davanti(posto) { if (posto.inPiedi) return posto.locale; const [x, z] = posto.locale; return [x - Math.sin(posto.verso) * SPOSTO, z - Math.cos(posto.verso) * SPOSTO]; }
  // punti per andare dalla porta del reparto al posto (e al contrario)
  _dentro(r, posto) {
    if (posto.via) return [...posto.via, posto.locale];
    const d = this._davanti(posto); const p = [this._porta(r)]; if (r.lato) p.push([0, 0]); p.push([0, d[1]], d); return p;
  }
  _strada(ag, meta) { // meta: { tipo:'posto' } | { tipo:'svago', s, punto } | { tipo:'visita', r, posto }
    const pts = []; const r0 = ag.r;
    let nodo;
    if (ag.dove === 'posto') { const d = this._dentro(r0, ag.posto).reverse().slice(1); d.forEach((p) => pts.push(this._mondo(r0, p))); nodo = PORTA[r0.id]; }
    else if (ag.dove === 'visita') { const d = this._dentro(ag.visita.r, ag.visita.posto).reverse(); d.forEach((p, i) => i && pts.push(this._mondo(ag.visita.r, p))); nodo = PORTA[ag.visita.r.id]; }
    else if (ag.dove === 'dentro') { const r = ag.dentro, lz = Math.max(-3, Math.min(3.4, ag.o.position.z - r.z)); pts.push(this._mondo(r, [0, lz])); if (r.lato) pts.push(this._mondo(r, [0, 0])); pts.push(this._mondo(r, this._porta(r))); nodo = PORTA[r.id]; }
    else { nodo = ag.nodo; pts.push(NODI[nodo]); }
    const fine = meta.tipo === 'svago' ? meta.s.nodo : PORTA[(meta.r || r0).id];
    percorso(nodo, fine).slice(1).forEach((n) => pts.push(NODI[n]));
    if (meta.tipo === 'svago') pts.push(meta.punto);
    else { const rr = meta.r || r0, po = meta.posto || ag.posto; const d = this._dentro(rr, po); (meta.tipo === 'visita' ? d.slice(1, -1).concat([this._accanto(po)]) : d.slice(1)).forEach((p) => pts.push(this._mondo(rr, p))); }
    return pts;
  }
  _accanto(po) { const [x, z] = this._davanti(po); return po.inPiedi ? [x + 1.0, z + 0.6] : [x + (x > 0 ? -1.0 : 1.0), z + 0.25]; }
  _vai(ag, meta, poi) {
    // seduto: prima si alza (con la sedia che resta lì), poi parte
    if (ag.seduto && ag.dove === 'posto' && !ag.cammina) {
      if (ag.alzandosi) { ag.dopo = () => this._vai(ag, meta, poi); return; }
      ag.alzandosi = true; ag.sedendosi = false;
      return this._mossa(ag, 'Sit_To_Stand', { fade: 0.25, unaVolta: true, poi: () => {
        const f = this._avanti(ag); ag.o.position.addScaledVector(f, SPOSTO); ag.seduto = false; ag.alzandosi = false;
        const d = ag.dopo; ag.dopo = null; ag.dove = 'posto'; ag.seduto = false; if (d) d(); else this._vai(ag, meta, poi);
      } });
    }
    if (ag.sedendosi) { ag.dopo = () => this._vai(ag, meta, poi); return; }
    if (ag.cammina) { // cambio di programma a metà strada: riparte da dove si trova
      const p = ag.o.position; const r = REPARTI.find((x) => Math.abs(p.x - x.x) < 5.3 && Math.abs(p.z - x.z) < 4);
      if (r) { ag.dove = 'dentro'; ag.dentro = r; } else { ag.dove = 'nodo'; ag.nodo = Object.keys(NODI).sort((a, b) => Math.hypot(NODI[a][0] - p.x, NODI[a][1] - p.z) - Math.hypot(NODI[b][0] - p.x, NODI[b][1] - p.z))[0]; }
    }
    ag.piano = this._strada(ag, meta).map(([x, z]) => new T.Vector3(x, 0, z));
    ag.meta = meta; ag.poi = poi; ag.cammina = true; ag.giro = null;
    ag.vel = ag.fretta ? 3.0 : caso(1.25, 1.5);
    this._mossa(ag, ag.fretta ? 'Running' : 'Walking', { fade: 0.3, vel: ag.fretta ? 1 : ag.vel / 1.35 });
  }
  _arrivato(ag) {
    ag.cammina = false; const m = ag.meta;
    if (m.tipo === 'posto') {
      ag.dove = 'posto'; ag.fretta = false; ag.verso = ag.posto.verso;
      if (ag.posto.inPiedi) { ag.seduto = false; this._fermo(ag); }
      else { // si gira verso la scrivania, poi si siede
        this._mossa(ag, 'Talking_3', { fade: 0.25, vel: 0.5 }); ag.sedendosi = true;
        ag.giro = () => this._mossa(ag, 'Stand_To_Sit', { fade: 0.2, unaVolta: true, poi: () => {
          const [x, z] = this._mondo(ag.r, ag.posto.locale); ag.o.position.set(x, 0, z); ag.seduto = true; ag.sedendosi = false;
          this._fermo(ag, 0); const d = ag.dopo; ag.dopo = null; d?.();
        } });
      }
    } else if (m.tipo === 'svago') { ag.dove = 'svago'; ag.nodo = m.s.nodo; ag.verso = Math.atan2(m.s.guarda[0] - m.punto[0], m.s.guarda[1] - m.punto[1]); this._fermo(ag); }
    else if (m.tipo === 'visita') {
      ag.dove = 'visita'; ag.visita = { r: m.r, posto: m.posto }; const [x, z] = this._mondo(m.r, m.posto.locale); const p = ag.o.position; ag.verso = Math.atan2(x - p.x, z - p.z);
      this._mossa(ag, 'Waving', { fade: 0.25, unaVolta: true, poi: () => this._fermo(ag) });
    }
    ag.poi?.(); ag.poi = null;
  }

  // stato che arriva dai dati: in_attesa | al_lavoro | fatto | errore
  stato(codice, { stato = 'in_attesa', progresso = 0, testo = '' } = {}) {
    const ag = this.agentiMap.get(codice); if (!ag) return;
    const prima = ag.stato; ag.stato = stato; ag.progresso = progresso; ag.testo = testo;
    const lavora = stato === 'al_lavoro' || stato === 'errore';
    ag.tag.classList.toggle('lav', stato === 'al_lavoro'); ag.tag.classList.toggle('err', stato === 'errore');
    ag.tag.querySelector('.ts').textContent = stato === 'al_lavoro' ? (progresso ? `${progresso}%` : 'al lavoro') : stato === 'errore' ? 'fermo' : '';
    const C = 2 * Math.PI * 8; ag.tag.querySelector('.v').style.strokeDashoffset = C * (1 - (stato === 'al_lavoro' ? Math.max(0.06, progresso / 100) : 0)); ag.tag.querySelector('.v').style.strokeDasharray = C;
    if (prima !== stato) {
      if (lavora && (ag.dove !== 'posto' || ag.cammina)) { ag.fretta = true; ag.consegnando = false; ag.cart.visible = false; this._vai(ag, { tipo: 'posto' }); }
      else if (ag.dove === 'posto' && !ag.cammina && !ag.sedendosi && !ag.alzandosi && !ag.unaVolta) this._fermo(ag);
    }
    this._accessori();
  }

  // il lavoro passa da un agente all'altro: chi ha finito porta la cartellina a chi parte
  consegna(da, a) {
    const A = this.agentiMap.get(da), B = this.agentiMap.get(a); if (!A || !B || A === B) return;
    if (A.stato === 'al_lavoro' || A.consegnando) return;
    A.consegnando = true; A.fretta = false;
    this.fumetto(da, `Porto il materiale a ${B.info.nome}`);
    this._vai(A, { tipo: 'visita', r: B.r, posto: B.posto }, () => {
      A.cart.visible = false; this.fumetto(da, sceglie(['Ecco qua, tocca a te', 'Tutto tuo', 'Pronto, vai pure'])); setTimeout(() => this.fumetto(a, sceglie(['Grazie, ci penso io', 'Ricevuto!', 'Parto subito'])), 1400);
      setTimeout(() => { A.consegnando = false; if (A.stato !== 'al_lavoro') this._vai(A, { tipo: 'posto' }); }, 3600);
    });
    A.cart.visible = true;
  }

  fumetto(codice, testo) {
    const ag = this.agentiMap.get(codice); if (!ag || !testo) return;
    ag.fum.textContent = String(testo).slice(0, 90); ag.fum.classList.remove('su'); void ag.fum.offsetWidth; ag.fum.classList.add('su');
    clearTimeout(ag.tFum); ag.tFum = setTimeout(() => ag.fum.classList.remove('su'), 5200);
  }
  pensiero(testo) { const s = this.tagCerv.querySelector('span'); if (s.textContent !== testo) { s.textContent = testo; this.tagCerv.classList.remove('pulsa'); void this.tagCerv.offsetWidth; this.tagCerv.classList.add('pulsa'); } }

  // tempo libero: caffè, Cervello, lounge, due chiacchiere con un collega
  _tempoLibero(ag, dt) {
    if (ag.cammina || ag.consegnando || ag.sedendosi || ag.alzandosi || ag.stato === 'al_lavoro' || ag.stato === 'errore') return;
    ag.attesa -= dt; if (ag.attesa > 0) return;
    if (ag.dove !== 'posto') { ag.attesa = caso(35, 80); return this._vai(ag, { tipo: 'posto' }); }
    const tira = Math.random();
    if (tira < 0.55) {
      const s = tira < 0.28 ? SVAGO[0] : sceglie(SVAGO); const occupati = [...this.agentiMap.values()].filter((x) => x.meta?.tipo === 'svago' && x.meta.s === s && x.dove !== 'posto').map((x) => x.meta.punto);
      const punto = s.p.find((p) => !occupati.includes(p)); if (!punto) { ag.attesa = caso(10, 20); return; }
      ag.attesa = caso(14, 28); this._vai(ag, { tipo: 'svago', s, punto }, () => Math.random() < 0.7 && this.fumetto(ag.info.codice, sceglie(s.fumetti)));
    } else if (tira < 0.78) {
      const altri = [...this.agentiMap.values()].filter((x) => x !== ag && x.dove === 'posto' && !x.cammina && !x.sedendosi && !x.alzandosi); if (!altri.length) { ag.attesa = caso(15, 30); return; }
      const b = sceglie(altri); ag.attesa = caso(9, 15);
      this._vai(ag, { tipo: 'visita', r: b.r, posto: b.posto }, () => {
        this.fumetto(ag.info.codice, sceglie(['Come va con la storia?', 'Hai visto i numeri di ieri?', 'Ti serve una mano?', 'Bella questa scena']));
        if (b.seduto && b.stato !== 'al_lavoro' && !b.unaVolta) this._mossa(b, 'Sitting_Talking', { fade: 0.4 });
        setTimeout(() => this.fumetto(b.info.codice, sceglie(['Tutto bene, quasi finito', 'Sì, ottimi!', 'Per ora no, grazie', 'Grazie!'])), 1600);
        setTimeout(() => { if (b.dove === 'posto' && !b.cammina && !b.unaVolta && !b.sedendosi) this._fermo(b); }, 9000);
      });
    } else { ag.attesa = caso(20, 45); if (ag.seduto && !ag.unaVolta) this._fermo(ag); }
  }

  // ON AIR, ring light, schermi accesi, fili verso il Cervello
  _accessori() {
    const st = (c) => this.agentiMap.get(c)?.stato;
    const voce = st('voce') === 'al_lavoro'; this.onAir.color.set(voce ? '#ffffff' : '#555555'); this.luceOnAir.intensity = voce ? 2.2 : 0;
    this.anello.color.set(st('grafico') === 'al_lavoro' ? '#fff7ed' : '#a8a29e');
    for (const s of this.schermi) { const ag = [...this.agentiMap.values()].find((a) => a.posto.scrivania && a.posto.scrivania.g === s.r.scrivanie[s.k].g); s.attivo = ag?.stato === 'al_lavoro'; s.scr.material.color.set(s.attivo ? '#ffffff' : ag ? '#9aa3b2' : '#5b6372'); }
    for (const r of REPARTI) r.attivo = r.agenti.some((c) => st(c) === 'al_lavoro');
    // fili
    for (const [c, ag] of this.agentiMap) {
      const vuole = ag.stato === 'al_lavoro'; let f = this.fili.get(c);
      if (vuole && !f) {
        const [x, z] = this._mondo(ag.r, ag.posto.locale); const a = new T.Vector3(0, 2.6, 3.5), b = new T.Vector3(x, 1.9, z); const m = a.clone().lerp(b, 0.5); m.y = 5.5 + a.distanceTo(b) * 0.12;
        const tex = this.texFilo.clone(); tex.wrapS = T.RepeatWrapping; tex.repeat.set(3, 1); tex.needsUpdate = true;
        const mesh = new T.Mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(a, m, b), 48, 0.035, 6), new T.MeshBasicMaterial({ map: tex, color: ag.info.colore || '#7dd3fc', transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
        this.S.add(mesh); f = { mesh, tex, op: 0, vuole: true }; this.fili.set(c, f);
      }
      if (f) f.vuole = vuole;
    }
  }

  // dati che si vedono negli arredi: titolo in bacheca, foto nella moodboard, copertine alla parete, numeri sulla TV
  bacheca(titolo) { if (this._tit === titolo) return; this._tit = titolo; this._disegnaBacheca(this.texBacheca._c.getContext('2d'), titolo || ''); this.texBacheca.needsUpdate = true; }
  tv(d) { const k = JSON.stringify(d); if (this._tvK === k) return; this._tvK = k; this._disegnaTv(this.texTv._c.getContext('2d'), d); this.texTv.needsUpdate = true; }
  _carica(url, mesh) { if (!url) return; const l = new T.TextureLoader(); l.setCrossOrigin('anonymous'); l.load(url, (t) => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = mesh.material; m.map = t; m.color?.set('#ffffff'); m.needsUpdate = true; }, undefined, () => {}); }
  foto(urls = []) { const k = urls.join('|'); if (!urls.length || this._fotoK === k) return; this._fotoK = k; this.mood.forEach((m, i) => this._carica(urls[i % urls.length], m)); }
  copertine(urls = []) { const k = urls.join('|'); if (!urls.length || this._copK === k) return; this._copK = k; this.cornici.forEach((m, i) => this._carica(urls[i % urls.length], m)); }
  anteprima(url) { if (!url || this._antK === url) return; this._antK = url; this._carica(url, { material: this.anteprimaMont }); }

  // =====================================================================
  // TELECAMERA
  // =====================================================================
  _vistaPer(tipo, id) {
    const larga = this.W / this.H > 1.3, alta = this.W / this.H < 0.8; const V = (x, y, z) => new T.Vector3(x, y, z);
    if (alta) { // telefono in verticale: il pannello sale dal basso, la scena sta nella parte alta
      if (tipo === 'reparto') { const r = REPARTI.find((x) => x.id === id); const t = V(r.x + 3, 0.5, r.z + 7.5); return { t, p: t.clone().add(V(5, 17, 13)) }; }
      if (tipo === 'agente') { const q = this.agentiMap.get(id).o.position; const t = V(q.x + 1, 0.6, q.z + 2.6); return { t, p: t.clone().add(V(2.5, 5.5, 6)) }; }
      if (tipo === 'cervello') { const t = V(2, 1.5, 10); return { t, p: t.clone().add(V(5, 15, 13)) }; }
    }
    // in orizzontale il pannello sta a destra: il punto guardato si sposta a destra, la scena resta nella parte libera
    const sposta = (t, off, k) => { if (!larga) return t; const r = V(off.z, 0, -off.x).normalize(); return t.add(r.multiplyScalar(k)); };
    if (tipo === 'reparto') { const r = REPARTI.find((x) => x.id === id); const off = V(8, 12.5, 13); const t = sposta(V(r.x, 0.9, r.z), off, 5.2); return { t, p: t.clone().add(off) }; }
    if (tipo === 'agente') { const ag = this.agentiMap.get(id), q = ag.o.position, ry = ag.o.rotation.y; const off = V(Math.cos(ry) * 4 - Math.sin(ry) * 1.6, 3.4, -Math.sin(ry) * 4 - Math.cos(ry) * 1.6); const t = sposta(V(q.x, 0.95, q.z), off, 1.7); return { t, p: t.clone().add(off) }; }
    if (tipo === 'cervello') { const off = V(7.5, 8.5, 11.5); const t = sposta(V(0, 2.0, 3.5), off, 4.2); return { t, p: t.clone().add(off) }; }
    const d = larga ? 1 : 1.55; return { t: V(-0.5, 0, 1.5), p: V(20 * d, 21 * d, 23 * d) };
  }
  inquadra(tipo, id, durata = 1.15) {
    this.vista = { tipo, id }; const v = this._vistaPer(tipo, id);
    if (!durata) { this.C.position.copy(v.p); this.O.target.copy(v.t); this.O.update(); return; }
    this.volo = { p0: this.C.position.clone(), t0: this.O.target.clone(), p1: v.p, t1: v.t, s: 0, d: durata, segui: tipo === 'agente' ? id : null };
  }

  _tocchi() {
    const el = this.R.domElement; let giu = null; const ray = new T.Raycaster(), v = new T.Vector2();
    el.addEventListener('pointerdown', (e) => { giu = { x: e.clientX, y: e.clientY, t: performance.now(), n: e.isPrimary }; });
    el.addEventListener('pointerup', (e) => {
      if (!giu || Math.hypot(e.clientX - giu.x, e.clientY - giu.y) > 9 || performance.now() - giu.t > 450) return; giu = null;
      const b = el.getBoundingClientRect(); v.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(v, this.C);
      const h = ray.intersectObjects(this.colpi, false)[0];
      this.onTocca(h ? h.object.userData : { tipo: 'vuoto' });
    });
  }

  // =====================================================================
  _passo(dt) {
    this.t += dt; const t = this.t;
    for (const m of this.animati) m.update(dt);
    // agenti: cammino lungo il percorso, girarsi con dolcezza
    for (const ag of this.agentiMap.values()) {
      if (ag.cammina) {
        const p = ag.o.position, q = ag.piano[0];
        if (!q) { this._arrivato(ag); continue; }
        const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
        if (d < 0.08) { ag.piano.shift(); if (!ag.piano.length) this._arrivato(ag); continue; }
        const passo = Math.min(d, ag.vel * dt); p.x += (dx / d) * passo; p.z += (dz / d) * passo;
        ag.verso = Math.atan2(dx, dz);
      } else this._tempoLibero(ag, dt);
      if (ag.verso != null) { let dr = ag.verso - ag.o.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); ag.o.rotation.y += dr * Math.min(1, dt * 7); }
      const lav = ag.stato === 'al_lavoro' && !ag.cammina; ag.anello.material.opacity += ((lav ? 0.55 + Math.sin(t * 3) * 0.2 : ag.stato === 'errore' ? 0.7 : 0) - ag.anello.material.opacity) * Math.min(1, dt * 4);
      if (ag.stato === 'errore') ag.anello.material.color.set('#ef4444'); else ag.anello.material.color.set(ag.info.colore || '#38bdf8');
      if (ag.giro) { let dr = ag.verso - ag.o.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); if (Math.abs(dr) < 0.06) { const g = ag.giro; ag.giro = null; ag.o.rotation.y = ag.verso; g(); } }
      if (ag.cart.visible) ag.cart.position.y = 0.95 + Math.sin(t * 6) * 0.01;
    }
    // schermi che scorrono, timeline che avanza
    for (const s of this.schermi) if (s.attivo) s.tex.offset.y = (s.tex.offset.y + dt * 0.04) % 1;
    if (REPARTI.find((r) => r.id === 'montaggio').attivo) this.timeline.offset.x = (this.timeline.offset.x + dt * 0.03) % 1;
    for (const r of REPARTI) { const m = r.contorno.material; m.opacity += ((r.attivo ? 0.55 + Math.sin(t * 2.4) * 0.25 : 0) - m.opacity) * Math.min(1, dt * 3); }
    // Cervello: gira, respira, accelera quando c'è lavoro
    const lavoro = [...this.agentiMap.values()].filter((a) => a.stato === 'al_lavoro').length;
    const vel = 0.25 + lavoro * 0.18;
    this.globo.rotation.y += dt * vel; this.globo.rotation.x = Math.sin(t * 0.3) * 0.2;
    this.anelli.forEach((a, k) => { a.rotation.z += dt * (0.3 + k * 0.15) * (k % 2 ? -1 : 1) * (1 + lavoro * 0.3); });
    const resp = 1 + Math.sin(t * (1.5 + lavoro * 0.6)) * 0.06; this.nucleo.scale.setScalar(resp);
    this.fascio.material.opacity = 0.08 + Math.sin(t * 1.3) * 0.03 + lavoro * 0.015; this.piano.material.opacity = 0.42 + Math.sin(t * 2) * 0.08;
    const pa = this.scintille.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { let y = pa.getY(i) + dt * (0.35 + (i % 5) * 0.08) * (1 + lavoro * 0.4); if (y > 4.6) y = 1; pa.setY(i, y); } pa.needsUpdate = true;
    // fili di dati
    for (const [c, f] of this.fili) { f.tex.offset.x -= dt * 0.9; const m = f.mesh.material; m.opacity += ((f.vuole ? 0.9 : 0) - m.opacity) * Math.min(1, dt * 3); if (!f.vuole && m.opacity < 0.02) { this.S.remove(f.mesh); f.mesh.geometry.dispose(); m.dispose(); f.tex.dispose(); this.fili.delete(c); } }
    // piante che ondeggiano appena
    this.piante?.forEach((p, i) => { p.rotation.z = Math.sin(t * 0.8 + i) * 0.012; });
    // volo della telecamera
    if (this.volo) {
      const v = this.volo; v.s = Math.min(1, v.s + dt / v.d); const k = facile(v.s);
      if (v.segui) { const ag = this.agentiMap.get(v.segui); if (ag) { const n = this._vistaPer('agente', v.segui); v.p1 = n.p; v.t1 = n.t; } }
      this.C.position.lerpVectors(v.p0, v.p1, k); this.O.target.lerpVectors(v.t0, v.t1, k);
      if (v.s >= 1) this.volo = null;
    } else if (this.vista.tipo === 'agente') { // la telecamera segue l'agente se cammina
      const ag = this.agentiMap.get(this.vista.id); if (ag?.cammina) { const n = this._vistaPer('agente', this.vista.id); this.O.target.lerp(n.t, Math.min(1, dt * 2)); }
    } else if (this.vista.tipo === 'sede' && performance.now() - this.ultimoTocco > 25000) { // fermo da un po': la telecamera gira piano da sola
      const a = 0.025 * dt; const o = this.O.target, p = this.C.position; const x = p.x - o.x, z = p.z - o.z; p.x = o.x + x * Math.cos(a) - z * Math.sin(a); p.z = o.z + x * Math.sin(a) + z * Math.cos(a);
    }
    // l'ufficio non scappa: il centro resta dentro la sede
    const tg = this.O.target; tg.x = Math.max(-21, Math.min(21, tg.x)); tg.z = Math.max(-16, Math.min(17, tg.z)); tg.y = Math.max(0, Math.min(3, tg.y));
    this.O.update();
    this.R.render(this.S, this.C);
    this._etichette();
  }

  _etichette() {
    const v = new T.Vector3(), v2 = new T.Vector3(), W = this.W, H = this.H; const dist = this.C.position.distanceTo(this.O.target);
    const compatte = dist > (this.W > 1000 ? 50 : 30); this.etichette.classList.toggle('compatte', compatte);
    const metti = (el, pos, dy = 0) => { v.copy(pos).project(this.C); const dietro = v.z > 1; const x = ((v.x + 1) / 2) * W, y = ((1 - v.y) / 2) * H + dy; el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-100%)`; el.style.visibility = dietro || x < -80 || x > W + 80 || y < -60 || y > H + 60 ? 'hidden' : ''; };
    for (const ag of this.agentiMap.values()) { const p = ag.testa ? ag.testa.getWorldPosition(v2) : ag.o.position.clone(); p.y += ag.testa ? 0.42 : 2.05; metti(ag.tag, p); metti(ag.fum, p, -30); }
    metti(this.tagCerv, new T.Vector3(0, 4.5, 3.5));
  }

  distruggi() { cancelAnimationFrame(this.raf); clearInterval(this.timerLuce); this.ro?.disconnect(); this.R.dispose(); this.box.innerHTML = ''; }
}
