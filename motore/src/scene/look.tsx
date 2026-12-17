// LOOK 2.0 — gli ingredienti visivi comuni: fondo con immagine, colore cinematografico, oro metallico, luci
import React, { createContext, useContext } from "react";
import { AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { TEMA } from "../tema";

// Immagine di contesto per le scene grafiche (la foto più vicina nel racconto): la scelgono gli agenti
export const SfondoCtx = createContext<string | undefined>(undefined);
export const useSfondo = () => useContext(SfondoCtx);

// Fondo delle grafiche: la foto vicina sfocata e scurita che respira, oppure un fondo vivo con fasci di luce
export const Fondo: React.FC<{ intensita?: number }> = ({ intensita = 1 }) => {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const src = useSfondo();
  const p = f / Math.max(1, durationInFrames);
  return (
    <AbsoluteFill style={{ backgroundColor: TEMA.sfondo, overflow: "hidden" }}>
      {src ? (
        <AbsoluteFill style={{ transform: `scale(${1.18 + 0.06 * p}) translateX(${-14 + 28 * p}px)` }}>
          <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", filter: `blur(26px) brightness(${0.34 * intensita}) saturate(0.7) sepia(0.25)` }} />
        </AbsoluteFill>
      ) : (
        <AbsoluteFill style={{ background: `radial-gradient(ellipse at ${48 + Math.sin(f / 70) * 8}% 42%, #31261a 0%, #17120d 42%, ${TEMA.sfondo} 78%)` }} />
      )}
      {/* fasci di luce lenti */}
      <AbsoluteFill
        style={{
          background: `conic-gradient(from ${200 + Math.sin(f / 90) * 8}deg at 18% -10%, transparent 0deg, rgba(255,214,150,0.07) 12deg, transparent 26deg, rgba(255,214,150,0.05) 40deg, transparent 55deg)`,
          mixBlendMode: "screen",
        }}
      />
      {/* pulviscolo nella luce */}
      {Array.from({ length: 26 }).map((_, i) => {
        const x = random(`px${i}`) * 100, y0 = random(`py${i}`) * 100, r = 2 + random(`pr${i}`) * 5;
        const y = (y0 - f * (0.02 + random(`pv${i}`) * 0.05) + 100) % 100;
        return <div key={i} style={{ position: "absolute", left: `${x + Math.sin(f / 40 + i) * 0.6}%`, top: `${y}%`, width: r, height: r, borderRadius: r, background: "rgba(255,222,170,0.5)", filter: `blur(${r > 5 ? 2 : 1}px)`, opacity: 0.18 + 0.25 * random(`po${i}`) }} />;
      })}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, transparent 35%, rgba(0,0,0,0.6) 100%)" }} />
    </AbsoluteFill>
  );
};

// Colore unico per tutte le foto e i filmati: neri profondi, luci calde, ombre fredde (look da documentario)
export const filtroGrado = "contrast(1.08) saturate(0.86) brightness(0.96)";
export const Grado: React.FC = () => (
  <>
    <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(255,196,128,0.10) 0%, rgba(0,0,0,0) 45%, rgba(18,42,54,0.30) 100%)", mixBlendMode: "soft-light" }} />
    <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(8,7,6,0.10), rgba(8,7,6,0.42))" }} />
  </>
);

// Testo in oro metallico (riflesso che scorre)
export const oro = (f: number, angolo = 100): React.CSSProperties => ({
  backgroundImage: `linear-gradient(${angolo}deg, #8a6424 0%, #d4a24c 22%, #f7dc97 ${38 + Math.sin(f / 30) * 6}%, #d4a24c 52%, #a77a30 74%, #f0cf86 92%)`,
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
  filter: "drop-shadow(0 8px 30px rgba(0,0,0,0.55))",
});

// Lampo di luce dorata all'ingresso di un capitolo
export const Lampo: React.FC<{ durata?: number }> = ({ durata = 14 }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 3, durata], [0, 0.85, 0], { extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(255,226,170,1), rgba(212,162,76,0.4) 45%, transparent 75%)", opacity: o, mixBlendMode: "screen", pointerEvents: "none" }} />;
};

// Numeri in formato italiano, con i decimali giusti
export const numeroIt = (v: number, decimali: number, separatore = true) =>
  separatore ? v.toLocaleString("it-IT", { minimumFractionDigits: decimali, maximumFractionDigits: decimali }) : v.toFixed(decimali).replace(".", ",");
export const decimaliDi = (v: number) => {
  const s = String(v);
  return s.includes(".") ? Math.min(2, s.split(".")[1].length) : 0;
};
