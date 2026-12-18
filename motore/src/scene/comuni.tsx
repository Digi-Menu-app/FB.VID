import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { TEMA } from "../tema";
import type { Parola } from "../tipi";

export const ease = Easing.bezier(0.22, 1, 0.36, 1);

// Entrata morbida: 0→1 tra i frame [da, da+durata]
export const useEntrata = (da = 0, durata = 18) => {
  const f = useCurrentFrame();
  return interpolate(f, [da, da + durata], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
};

// Grana da pellicola + vignetta: rende tutto "cinematografico"
export const Pellicola: React.FC = () => {
  const f = useCurrentFrame();
  const x = Math.floor(random(`gx${f}`) * 256);
  const y = Math.floor(random(`gy${f}`) * 256);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill
        style={{
          backgroundImage: `url(${staticFile("fx/grana.png")})`,
          backgroundPosition: `${x}px ${y}px`,
          opacity: 0.09,
          mixBlendMode: "overlay",
        }}
      />
      {/* luce che filtra dal bordo, lenta e irregolare come sulla pellicola */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at ${-5 + 10 * Math.sin(f / 210)}% ${30 + 25 * Math.sin(f / 157)}%, rgba(255,150,70,0.9), rgba(255,120,40,0) 45%)`,
          opacity: Math.max(0, Math.sin(f / 260) * Math.sin(f / 97)) * 0.10,
          mixBlendMode: "screen",
        }}
      />
      {/* polvere: qualche granello raro */}
      {random(`d${f}`) > 0.82 && (
        <div style={{ position: "absolute", left: `${random(`dx${f}`) * 100}%`, top: `${random(`dy${f}`) * 100}%`, width: 2 + random(`dw${f}`) * 3, height: 2 + random(`dh${f}`) * 3, borderRadius: 3, background: "rgba(255,248,230,0.55)", filter: "blur(0.6px)" }} />
      )}
      <AbsoluteFill
        style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)" }}
      />
    </AbsoluteFill>
  );
};

// Sottotitoli: frasi brevi, parola attiva evidenziata in oro
export const Sottotitoli: React.FC<{ voce?: string; parole?: Parola[]; durata: number }> = ({ voce, parole, durata }) => {
  const f = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  if (!voce && !parole) return null;
  const verticale = height > width;
  const t = f / fps;

  // Senza timing reale: distribuiamo le parole sulla durata (lasciando respiro a inizio/fine)
  const lista: Parola[] =
    parole ??
    (() => {
      const ws = voce!.split(/\s+/).filter(Boolean);
      const inizio = 0.35;
      const fine = durata - 0.5;
      const pesi = ws.map((w) => 0.6 + w.length * 0.08 + (/[.,;:!?]$/.test(w) ? 0.5 : 0));
      const tot = pesi.reduce((a, b) => a + b, 0);
      let acc = inizio;
      return ws.map((w, i) => {
        const p = { w, t: acc };
        acc += (pesi[i] / tot) * (fine - inizio);
        return p;
      });
    })();

  // Raggruppa in blocchi da max N parole (spezza sulla punteggiatura)
  const maxN = verticale ? 4 : 7;
  const blocchi: Parola[][] = [];
  let cur: Parola[] = [];
  lista.forEach((p) => {
    cur.push(p);
    if (cur.length >= maxN || /[.,;:!?]$/.test(p.w)) {
      blocchi.push(cur);
      cur = [];
    }
  });
  if (cur.length) blocchi.push(cur);

  // durante la dissolvenza verso la scena dopo (ultimi 12 frame) la frase esce: mai due sottotitoli sovrapposti
  if (f >= Math.round(durata * fps) - 12) return null;
  const idx = blocchi.findIndex((b, i) => t >= b[0].t && (i === blocchi.length - 1 || t < blocchi[i + 1][0].t));
  if (idx < 0) return null;
  const blocco = blocchi[idx];
  const comparsa = interpolate(t - blocco[0].t, [0, 0.18], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: verticale ? 480 : 90 }}>
      {/* velo scuro morbido dietro le parole: leggibili anche su immagini chiare */}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: verticale ? "42%" : "30%", background: "linear-gradient(0deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.28) 45%, rgba(0,0,0,0) 100%)", opacity: comparsa }} />
      <div
        style={{
          fontFamily: TEMA.fontTesto,
          fontWeight: verticale ? 800 : 600,
          fontSize: verticale ? 74 : 44,
          lineHeight: 1.25,
          textAlign: "center",
          maxWidth: verticale ? 900 : 1400,
          color: TEMA.testo,
          textShadow: "0 2px 14px rgba(0,0,0,0.9), 0 0 3px rgba(0,0,0,0.95), 0 1px 1px rgba(0,0,0,0.9)",
          position: "relative",
          opacity: comparsa,
          transform: `translateY(${(1 - comparsa) * 8}px)`,
          textTransform: verticale ? "uppercase" : "none",
        }}
      >
        {blocco.map((p, i) => {
          const attiva = t >= p.t;
          return (
            <span key={i} style={{ color: attiva ? (verticale ? TEMA.accento : TEMA.testo) : TEMA.testoTenue }}>
              {p.w}{" "}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// Immagine a tutto schermo con sfondo sfocato (per foto con proporzioni diverse)
export const ImgRiempi: React.FC<{ src: string; style?: React.CSSProperties; copri?: boolean; pos?: string }> = ({ src, style, copri, pos = "50% 50%" }) => (
  <AbsoluteFill style={{ overflow: "hidden" }}>
    <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", filter: "blur(30px) brightness(0.5)", transform: "scale(1.2)" }} />
    <AbsoluteFill style={style}>
      <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: copri ? "cover" : "contain", objectPosition: pos }} />
    </AbsoluteFill>
  </AbsoluteFill>
);
