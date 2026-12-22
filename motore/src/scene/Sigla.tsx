// Sigla d'apertura e chiusura del canale BOOM! IL SUCCESSO: stesso marchio del profilo (anello d'oro, serif classici).
import React from "react";
import { AbsoluteFill, Audio, Easing, continueRender, delayRender, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

export const SIGLA = 138; // 4,6 secondi
export const CHIUSURA = 540; // 18 secondi: lo spazio per la schermata finale di YouTube (video consigliati e iscriviti)

const ORO = "linear-gradient(135deg,#f8e6a8 0%,#d9ae55 28%,#a8772f 50%,#ecca78 72%,#8a6424 100%)";
const ORO_T = "linear-gradient(180deg,#f6df9c 0%,#d4a24c 55%,#9c6f2b 100%)";
const FONT: [string, string, string][] = [["Marchio Playfair", "fonts/marchio-playfair-900.woff2", "900"], ["Marchio Cinzel", "fonts/marchio-cinzel-600.woff2", "600"], ["Marchio Inter", "fonts/marchio-inter-600.woff2", "600"]];
let caricati: Promise<unknown> | null = null;
const useFontMarchio = () => {
  const [h] = React.useState(() => delayRender("font del marchio"));
  React.useEffect(() => {
    caricati ||= Promise.all(FONT.map(async ([n, f, w]) => { const ff = new FontFace(n, `url(${staticFile(f)})`, { weight: w }); await ff.load(); document.fonts.add(ff); }));
    caricati.then(() => continueRender(h)).catch(() => continueRender(h));
  }, [h]);
};
const cl = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const esce = Easing.out(Easing.cubic);

// sfondo: nero caldo con un alone e pulviscolo d'oro che sale piano
const Sfondo: React.FC<{ alone?: number }> = ({ alone = 1 }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 44%, #221b12 0%, #0d0b09 52%, #050505 100%)" }}>
      <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 46%, rgba(212,162,76,0.16), transparent 45%)", opacity: alone }} />
      {Array.from({ length: 70 }, (_, i) => {
        const x = random(`px${i}`) * 1920, v = 0.25 + random(`pv${i}`) * 0.9, s = 1.2 + random(`ps${i}`) * 3.2;
        const y = (((random(`py${i}`) * 1200 - f * v * 1.6) % 1200) + 1200) % 1200 - 60;
        const o = (0.15 + random(`po${i}`) * 0.55) * (0.6 + 0.4 * Math.sin(f / 9 + i));
        return <div key={i} style={{ position: "absolute", left: x + Math.sin(f / 40 + i) * 14, top: y, width: s, height: s, borderRadius: "50%", background: "#f3d48a", opacity: o, boxShadow: `0 0 ${s * 4}px rgba(243,212,138,0.8)` }} />;
      })}
    </AbsoluteFill>
  );
};

const testoOro = (bg: string, pos = "0% 0%"): React.CSSProperties => ({ backgroundImage: bg, backgroundSize: "100% 100%", backgroundPosition: pos, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" });

// il marchio: anello d'oro che si disegna, BOOM! che esplode, IL SUCCESSO che si allarga
const Marchio: React.FC<{ f: number; scala?: number; rapido?: boolean }> = ({ f, scala = 1, rapido = false }) => {
  const { fps } = useVideoConfig();
  const R = 300, C = 2 * Math.PI * R;
  const t0 = rapido ? -26 : 0; // nella chiusura il marchio arriva già quasi formato
  const anello = interpolate(f, [4 + t0, 36 + t0], [C, 0], { ...cl, easing: esce });
  const sottili = interpolate(f, [22 + t0, 44 + t0], [0, 1], cl);
  const colpo = 31 + t0;
  const sp = spring({ frame: f - colpo, fps, config: { damping: 11, stiffness: 170, mass: 0.7 } });
  const boomScala = interpolate(sp, [0, 1], [1.45, 1]);
  const boomOp = interpolate(f, [colpo, colpo + 3], [0, 1], cl);
  const boomBlur = interpolate(f, [colpo, colpo + 7], [14, 0], cl);
  const esc = spring({ frame: f - (colpo + 8), fps, config: { damping: 9, stiffness: 140 } });
  const spaz = interpolate(f, [48 + t0, 80 + t0], [34, 11], { ...cl, easing: esce });
  const sucOp = interpolate(f, [48 + t0, 64 + t0], [0, 1], cl);
  const luce = interpolate(f, [58 + t0, 100 + t0], [-60, 160], cl);
  const tag = interpolate(f, [70 + t0, 92 + t0], [0, 1], cl);
  return (
    <div style={{ position: "absolute", left: "50%", top: "50%", width: 760, height: 760, transform: `translate(-50%,-50%) scale(${scala})` }}>
      <svg width="760" height="760" viewBox="0 0 760 760" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <defs>
          <linearGradient id="oroA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f8e6a8" /><stop offset=".28" stopColor="#d9ae55" /><stop offset=".5" stopColor="#a8772f" /><stop offset=".72" stopColor="#ecca78" /><stop offset="1" stopColor="#8a6424" /></linearGradient>
          <filter id="bagliore"><feGaussianBlur stdDeviation="6" /></filter>
        </defs>
        <circle cx="380" cy="380" r={R} fill="none" stroke="#f3d48a" strokeWidth="14" opacity={0.25} strokeDasharray={C} strokeDashoffset={anello} filter="url(#bagliore)" transform="rotate(-90 380 380)" />
        <circle cx="380" cy="380" r={R} fill="none" stroke="url(#oroA)" strokeWidth="8" strokeDasharray={C} strokeDashoffset={anello} strokeLinecap="round" transform="rotate(-90 380 380)" />
        <circle cx="380" cy="380" r={R - 18} fill="none" stroke="#d4a24c" strokeWidth="1.6" opacity={0.55 * sottili} />
        <circle cx="380" cy="380" r={R - 26} fill="none" stroke="#d4a24c" strokeWidth="0.8" opacity={0.3 * sottili} />
        <g fill="url(#oroA)" opacity={sottili}><path d={`M380 ${380 - R - 8} l8 8 -8 8 -8 -8z`} /><path d={`M380 ${380 + R - 8} l8 8 -8 8 -8 -8z`} /></g>
      </svg>
      <div style={{ position: "absolute", left: 0, right: 0, top: 268, textAlign: "center", opacity: boomOp, transform: `scale(${boomScala})`, filter: `blur(${boomBlur}px) drop-shadow(0 8px 18px rgba(0,0,0,0.7))`, fontFamily: "Marchio Playfair", fontWeight: 900, fontSize: 150, lineHeight: 1, letterSpacing: -1, color: "#f4efe6", whiteSpace: "nowrap" }}>
        BOOM<span style={{ display: "inline-block", marginLeft: 6, transform: `translateY(${interpolate(esc, [0, 1], [-70, 0])}px)`, opacity: interpolate(f, [colpo + 8, colpo + 11], [0, 1], cl), ...testoOro(ORO_T) }}>!</span>
      </div>
      <div style={{ position: "absolute", left: -200, right: -200, top: 448, textAlign: "center", opacity: sucOp, fontFamily: "Marchio Cinzel", fontWeight: 600, fontSize: 40, letterSpacing: spaz, whiteSpace: "nowrap", ...testoOro(`linear-gradient(100deg, #d4a24c 0%, #d4a24c ${luce - 18}%, #fff6d8 ${luce}%, #d4a24c ${luce + 18}%, #9c6f2b 100%)`) }}>IL SUCCESSO</div>
      {!rapido && <div style={{ position: "absolute", left: -300, right: -300, top: 712, textAlign: "center", opacity: tag * 0.8, fontFamily: "Marchio Inter", fontWeight: 600, fontSize: 21, letterSpacing: 7, color: "#e9dcc0", whiteSpace: "nowrap", transform: `translateY(${(1 - tag) * 10}px)` }}>STORIE VERE DI AZIENDE E IMPRENDITORI</div>}
    </div>
  );
};

export const Sigla: React.FC = () => {
  useFontMarchio();
  const f = useCurrentFrame();
  const colpo = 31;
  const scossa = f >= colpo && f < colpo + 12 ? (1 - (f - colpo) / 12) * 9 : 0;
  const lampo = interpolate(f, [colpo - 1, colpo + 1, colpo + 16], [0, 0.55, 0], cl);
  const uscita = interpolate(f, [SIGLA - 36, SIGLA - 10], [0, 1], { ...cl, easing: Easing.in(Easing.cubic) });
  return (
    <AbsoluteFill style={{ background: "#050505", overflow: "hidden" }}>
      <Sfondo alone={interpolate(f, [0, 30], [0, 1], cl)} />
      <AbsoluteFill style={{ transform: `translate(${Math.sin(f * 2.1) * scossa}px, ${Math.cos(f * 1.7) * scossa}px) scale(${1 + uscita * 0.4})`, opacity: 1 - uscita, filter: `blur(${uscita * 6}px)` }}>
        <Marchio f={f} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 48%, rgba(255,240,200,1), rgba(212,162,76,0.4) 30%, transparent 65%)", opacity: lampo, mixBlendMode: "screen" }} />
      <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 50%, rgba(255,236,190,0.9), rgba(212,162,76,0.25) 40%, transparent 70%)", opacity: interpolate(f, [SIGLA - 32, SIGLA - 16, SIGLA - 2], [0, 0.7, 0], cl), mixBlendMode: "screen" }} />
      <Audio src={staticFile("suoni/sigla.wav")} />
    </AbsoluteFill>
  );
};

// riquadro d'oro dove YouTube mette i video consigliati: si disegna da solo
const Riquadro: React.FC<{ x: number; y: number; w: number; h: number; da: number; titolo: string }> = ({ x, y, w, h, da, titolo }) => {
  const f = useCurrentFrame();
  const P = 2 * (w + h), dis = interpolate(f, [da, da + 34], [P, 0], { ...cl, easing: esce });
  const op = interpolate(f, [da, da + 14], [0, 1], cl), lab = interpolate(f, [da + 16, da + 34], [0, 1], cl);
  const luce = ((f - da) * 1.4) % 260 - 80;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, opacity: op }}>
      <div style={{ position: "absolute", inset: 0, borderRadius: 14, background: "linear-gradient(160deg, rgba(40,32,20,0.75), rgba(10,9,8,0.85))", overflow: "hidden" }}>
        <div style={{ position: "absolute", top: 0, bottom: 0, width: "40%", left: `${luce}%`, background: "linear-gradient(100deg, transparent, rgba(243,212,138,0.035), transparent)" }} />
      </div>
      <svg width={w + 4} height={h + 4} style={{ position: "absolute", left: -2, top: -2, overflow: "visible" }}>
        <defs><linearGradient id={`oroR${x}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f8e6a8" /><stop offset=".5" stopColor="#a8772f" /><stop offset="1" stopColor="#ecca78" /></linearGradient></defs>
        <rect x="2" y="2" width={w} height={h} rx="14" fill="none" stroke={`url(#oroR${x})`} strokeWidth="3" strokeDasharray={P} strokeDashoffset={dis} />
      </svg>
      <div style={{ position: "absolute", left: 0, right: 0, top: -50, textAlign: "center", opacity: lab, fontFamily: "Marchio Cinzel", fontWeight: 600, fontSize: 26, letterSpacing: 6, ...testoOro(ORO_T) }}>{titolo}</div>
    </div>
  );
};

export const Chiusura: React.FC = () => {
  useFontMarchio();
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const marchio = spring({ frame: f - 2, fps, config: { damping: 16, stiffness: 90 } });
  const tit = interpolate(f, [14, 40], [0, 1], { ...cl, easing: esce });
  const iscr = spring({ frame: f - 70, fps, config: { damping: 10, stiffness: 120 } });
  const pulsa = 1 + Math.sin(Math.max(0, f - 95) / 9) * 0.035;
  const fine = interpolate(f, [CHIUSURA - 36, CHIUSURA], [0, 1], cl);
  return (
    <AbsoluteFill style={{ background: "#050505", overflow: "hidden" }}>
      <Sfondo alone={0.7} />
      <div style={{ position: "absolute", left: 960, top: 128, transform: `translate(-50%,-50%) scale(${interpolate(marchio, [0, 1], [0.6, 1])})`, opacity: marchio, width: 0, height: 0 }}>
        <div style={{ position: "absolute", left: 0, top: 0 }}><Marchio f={f + 60} scala={0.27} rapido /></div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 258, textAlign: "center", opacity: tit, transform: `translateY(${(1 - tit) * 18}px)` }}>
        <div style={{ fontFamily: "Marchio Playfair", fontWeight: 900, fontSize: 64, color: "#f4efe6", textShadow: "0 6px 24px rgba(0,0,0,0.7)" }}>Grazie per aver guardato</div>
        <div style={{ marginTop: 12, fontFamily: "Marchio Inter", fontWeight: 600, fontSize: 24, letterSpacing: 6, color: "#e9dcc0", opacity: 0.85 }}>LA PROSSIMA STORIA TI ASPETTA</div>
      </div>
      <Riquadro x={250} y={470} w={640} h={360} da={30} titolo="GUARDA ADESSO" />
      <Riquadro x={1030} y={470} w={640} h={360} da={42} titolo="TI PIACERÀ ANCHE" />
      <div style={{ position: "absolute", left: 960, top: 955, transform: `translate(-50%,-50%) scale(${iscr * pulsa})`, opacity: Math.min(1, iscr) }}>
        <div style={{ width: 150, height: 150, borderRadius: "50%", border: "3px solid #d4a24c", boxShadow: "0 0 30px rgba(212,162,76,0.45), inset 0 0 20px rgba(212,162,76,0.25)", background: "rgba(10,9,8,0.6)" }} />
      </div>
      <div style={{ position: "absolute", left: 1060, top: 955, transform: "translateY(-50%)", opacity: interpolate(f, [88, 108], [0, 1], cl), fontFamily: "Marchio Cinzel", fontWeight: 600, fontSize: 28, letterSpacing: 5, ...testoOro(ORO_T) }}>ISCRIVITI</div>
      <AbsoluteFill style={{ background: "#000", opacity: fine }} />
    </AbsoluteFill>
  );
};
