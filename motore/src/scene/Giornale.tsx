import React from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { TEMA } from "../tema";
import { ease, useEntrata } from "./comuni";

// Ritaglio di giornale d'epoca: arriva ruotato, la camera si avvicina al titolo
export const Giornale: React.FC<{ testata: string; data: string; titolo: string; sottotitolo?: string; ricostruzione?: boolean }> = ({ testata, data, titolo, sottotitolo, ricostruzione }) => {
  const f = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const verticale = height > width;
  const a = useEntrata(0, 24);
  const z = interpolate(f, [0, durationInFrames], verticale ? [0.92, 1.04] : [0.84, 0.96], { easing: ease });
  const evid = interpolate(f, [30, 52], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const W = verticale ? 900 : 1060;

  return (
    <AbsoluteFill style={{ background: "#16120d", justifyContent: "center", alignItems: "center" }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, rgba(212,162,76,0.18), transparent 60%)" }} />
      <div
        style={{
          width: W,
          padding: "50px 60px 60px",
          background: TEMA.carta,
          backgroundImage: `url(${staticFile("fx/carta.png")})`,
          backgroundSize: "cover",
          color: TEMA.inchiostro,
          boxShadow: "0 40px 80px rgba(0,0,0,0.65)",
          transform: `scale(${z}) rotate(${interpolate(a, [0, 1], [-7, -1.5])}deg) translateY(${(1 - a) * 120 - (verticale ? 120 : 40)}px)`,
          opacity: a,
          clipPath: "polygon(0% 1%, 4% 0%, 12% 1.2%, 25% 0.2%, 40% 1%, 55% 0%, 70% 1.1%, 85% 0.3%, 100% 1%, 99.4% 30%, 100% 60%, 99.3% 100%, 80% 99%, 60% 100%, 40% 98.9%, 20% 100%, 0% 99%, 0.6% 60%, 0% 30%)",
        }}
      >
        <div style={{ textAlign: "center", fontFamily: "'Playfair Display', serif", fontWeight: 900, fontSize: verticale ? 64 : 72, letterSpacing: 2, borderBottom: `3px double ${TEMA.inchiostro}`, paddingBottom: 12 }}>
          {testata}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontFamily: "Georgia, serif", fontSize: 20, padding: "8px 0", borderBottom: `1px solid ${TEMA.inchiostro}`, textTransform: "uppercase", letterSpacing: 2 }}>
          <span>{data}</span>
          <span>Edizione del mattino</span>
        </div>
        <div style={{ position: "relative", marginTop: 34 }}>
          <div style={{ position: "absolute", left: -10, right: -10, top: "18%", height: "64%", background: "rgba(212,162,76,0.55)", transformOrigin: "left", transform: `scaleX(${evid})`, mixBlendMode: "multiply" }} />
          <div style={{ position: "relative", fontFamily: "'Playfair Display', serif", fontWeight: 900, fontSize: verticale ? 92 : 100, lineHeight: 1.02, textAlign: "center" }}>
            {titolo}
          </div>
        </div>
        {sottotitolo && (
          <div style={{ marginTop: 22, fontFamily: "Georgia, serif", fontStyle: "italic", fontSize: verticale ? 36 : 34, textAlign: "center", opacity: 0.85 }}>
            {sottotitolo}
          </div>
        )}
        <div style={{ display: "flex", gap: 30, marginTop: 30, opacity: 0.55 }}>
          {[0, 1, 2].map((c) => (
            <div key={c} style={{ flex: 1 }}>
              {Array.from({ length: 7 }).map((_, r) => (
                <div key={r} style={{ height: 8, background: TEMA.inchiostro, marginBottom: 10, width: `${70 + ((r * 37 + c * 13) % 30)}%`, opacity: 0.5 }} />
              ))}
            </div>
          ))}
        </div>
      </div>
      {ricostruzione && (
        <div style={{ position: "absolute", right: verticale ? 40 : 60, top: verticale ? 200 : 40, fontFamily: TEMA.fontTesto, fontSize: verticale ? 26 : 20, letterSpacing: 3, textTransform: "uppercase", color: TEMA.testoTenue }}>
          Ricostruzione grafica
        </div>
      )}
    </AbsoluteFill>
  );
};

// Numero grande che conta fino al valore
export const Numero: React.FC<{ valore: number; prefisso?: string; suffisso?: string; etichetta: string; separatore?: boolean }> = ({ valore, prefisso = "", suffisso = "", etichetta, separatore = true }) => {
  const f = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const verticale = height > width;
  const p = interpolate(f, [6, Math.min(70, durationInFrames - 20)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const v = Math.round(valore * p);
  const testo = separatore ? v.toLocaleString("it-IT") : String(v);
  const e = useEntrata(40, 20);
  const z = interpolate(f, [0, durationInFrames], [1, 1.06]);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 45%, #2a2118 0%, ${TEMA.sfondo} 70%)`, justifyContent: "center", alignItems: "center", transform: `scale(${z})` }}>
      <div style={{ fontFamily: TEMA.fontTitolo, fontWeight: 900, fontSize: verticale ? 240 : 300, color: TEMA.accento, letterSpacing: -4, fontVariantNumeric: "tabular-nums", textShadow: `0 0 60px rgba(212,162,76,${0.35 * p})` }}>
        {prefisso}
        {testo}
        {suffisso}
      </div>
      <div style={{ width: 300 * e, height: 2, background: TEMA.accento, margin: "10px 0 30px" }} />
      <div style={{ fontFamily: TEMA.fontTesto, fontWeight: 600, fontSize: verticale ? 46 : 40, letterSpacing: 6, textTransform: "uppercase", color: TEMA.testo, opacity: e, textAlign: "center", padding: "0 60px" }}>
        {etichetta}
      </div>
    </AbsoluteFill>
  );
};
