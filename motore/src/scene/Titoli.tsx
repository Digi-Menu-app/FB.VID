import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { TEMA } from "../tema";
import { ease, useEntrata } from "./comuni";

const Fondo: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse at ${50 + Math.sin(f / 60) * 6}% 45%, #2a2118 0%, ${TEMA.sfondo} 70%)`,
      }}
    />
  );
};

export const Intro: React.FC<{ titolo: string; sottotitolo?: string }> = ({ titolo, sottotitolo }) => {
  const f = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const verticale = height > width;
  const linea = useEntrata(4, 26);
  const parole = titolo.split(" ");
  const sub = useEntrata(26, 20);
  const uscita = interpolate(f, [durationInFrames - 12, durationInFrames], [1, 0], { extrapolateLeft: "clamp" });
  const scala = interpolate(f, [0, durationInFrames], [1, 1.04]);

  return (
    <AbsoluteFill style={{ opacity: uscita }}>
      <Fondo />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", transform: `scale(${scala})`, padding: verticale ? 70 : 160 }}>
        <div style={{ width: (verticale ? 300 : 420) * linea, height: 2, background: TEMA.accento, marginBottom: 40 }} />
        <div style={{ textAlign: "center", fontFamily: TEMA.fontTitolo, fontWeight: 900, fontSize: verticale ? 104 : 104, lineHeight: 1.08, color: TEMA.testo }}>
          {parole.map((w, i) => {
            const e = interpolate(f, [8 + i * 3, 26 + i * 3], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
            return (
              <span key={i} style={{ display: "inline-block", opacity: e, transform: `translateY(${(1 - e) * 30}px)`, filter: `blur(${(1 - e) * 8}px)`, marginRight: "0.25em" }}>
                {w}
              </span>
            );
          })}
        </div>
        {sottotitolo && (
          <div style={{ marginTop: 34, fontFamily: TEMA.fontTesto, fontWeight: 600, fontSize: verticale ? 40 : 30, letterSpacing: 10, textTransform: "uppercase", color: TEMA.accento, opacity: sub }}>
            {sottotitolo}
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const Capitolo: React.FC<{ numero: number; titolo: string }> = ({ numero, titolo }) => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const verticale = height > width;
  const n = useEntrata(0, 22);
  const t = useEntrata(10, 24);
  const linea = useEntrata(6, 30);
  return (
    <AbsoluteFill>
      <Fondo />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <div style={{ fontFamily: TEMA.fontTesto, fontWeight: 600, letterSpacing: 12, fontSize: verticale ? 34 : 26, color: TEMA.accento, opacity: n, textTransform: "uppercase" }}>
          Capitolo {numero}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 36, marginTop: 24 }}>
          <div style={{ width: 120 * linea, height: 1, background: TEMA.accento }} />
          <div style={{ fontFamily: TEMA.fontTitolo, fontWeight: 700, fontStyle: "italic", fontSize: verticale ? 110 : 120, color: TEMA.testo, opacity: t, transform: `scale(${0.94 + 0.06 * t})`, letterSpacing: interpolate(f, [0, 90], [6, 0], { extrapolateRight: "clamp" }) }}>
            {titolo}
          </div>
          <div style={{ width: 120 * linea, height: 1, background: TEMA.accento }} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const Citazione: React.FC<{ testo: string; autore?: string; virgolette?: boolean }> = ({ testo, autore, virgolette: conVirgolette = true }) => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const verticale = height > width;
  const virgolette = useEntrata(0, 20);
  const caratteri = Math.floor(interpolate(f, [12, 12 + testo.length * 1.1], [0, testo.length], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const a = useEntrata(Math.ceil(12 + testo.length * 1.1), 18);
  return (
    <AbsoluteFill>
      <Fondo />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: verticale ? 80 : 240 }}>
        <div style={{ fontFamily: TEMA.fontTitolo, fontSize: verticale ? 260 : 220, color: TEMA.accento, lineHeight: 0.6, opacity: conVirgolette ? virgolette : 0, transform: `translateY(${(1 - virgolette) * 20}px)` }}>“</div>
        <div style={{ fontFamily: TEMA.fontTitolo, fontStyle: "italic", fontWeight: 700, fontSize: verticale ? 70 : 68, lineHeight: 1.3, color: TEMA.testo, textAlign: "center", marginTop: 30 }}>
          <span>{testo.slice(0, caratteri)}</span>
          <span style={{ opacity: 0 }}>{testo.slice(caratteri)}</span>
        </div>
        {autore && (
          <div style={{ marginTop: 40, fontFamily: TEMA.fontTesto, fontSize: verticale ? 36 : 28, letterSpacing: 5, textTransform: "uppercase", color: TEMA.accento, opacity: a }}>
            — {autore}
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
