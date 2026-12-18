import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { TEMA } from "../tema";
import { ease, useEntrata } from "./comuni";
import { Fondo, Lampo, oro } from "./look";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// Bande cinematografiche che si aprono
const Bande: React.FC<{ apertura: number }> = ({ apertura }) => (
  <>
    <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: `${12 * (1 - apertura) + 7}%`, background: "#000" }} />
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${12 * (1 - apertura) + 7}%`, background: "#000" }} />
  </>
);

export const Intro: React.FC<{ titolo: string; sottotitolo?: string }> = ({ titolo, sottotitolo }) => {
  const f = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const verticale = height > width;
  const apertura = useEntrata(0, 40);
  const riga = useEntrata(14, 30);
  const sub = useEntrata(34, 24);
  const uscita = interpolate(f, [durationInFrames - 14, durationInFrames], [1, 0], clamp);
  const scala = interpolate(f, [0, durationInFrames], [1.02, 1.08]);
  return (
    <AbsoluteFill style={{ opacity: uscita }}>
      <Fondo intensita={1.1} />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", transform: `scale(${scala})`, padding: verticale ? 70 : 160 }}>
        <div style={{ overflow: "hidden", padding: "0 0.1em 0.12em" }}>
          <div style={{ fontFamily: TEMA.fontTitolo, fontWeight: 900, fontSize: verticale ? (titolo.length > 18 ? 96 : 130) : titolo.length > 30 ? 96 : titolo.length > 16 ? 120 : 170, lineHeight: 1.08, letterSpacing: interpolate(f, [0, durationInFrames], [4, 1]), textAlign: "center", maxWidth: verticale ? 940 : 1600 }}>
            {/* parola per parola (le parole vanno a capo intere), lettera per lettera dentro la parola */}
            {titolo.split(" ").map((parola, j, tutte) => {
              const prima = tutte.slice(0, j).join(" ").length + (j ? 1 : 0);
              return (
                <span key={j} style={{ display: "inline-block", whiteSpace: "nowrap", marginRight: j < tutte.length - 1 ? "0.24em" : 0 }}>
                  {parola.split("").map((c, k) => {
                    const i = prima + k;
                    const e = interpolate(f, [6 + i * 1.2, 30 + i * 1.2], [0, 1], { ...clamp, easing: ease });
                    return <span key={k} style={{ display: "inline-block", transform: `translateY(${(1 - e) * 105}%)`, ...oro(f + i * 2) }}>{c}</span>;
                  })}
                </span>
              );
            })}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 22, marginTop: 34 }}>
          <div style={{ width: 160 * riga, height: 1, background: `linear-gradient(90deg, transparent, ${TEMA.accento})` }} />
          <div style={{ width: 8, height: 8, transform: `rotate(45deg) scale(${riga})`, background: TEMA.accento }} />
          <div style={{ width: 160 * riga, height: 1, background: `linear-gradient(90deg, ${TEMA.accento}, transparent)` }} />
        </div>
        {sottotitolo && (
          <div style={{ marginTop: 30, fontFamily: TEMA.fontTesto, fontWeight: 600, fontSize: verticale ? 38 : 28, letterSpacing: interpolate(sub, [0, 1], [18, 9]), textTransform: "uppercase", color: TEMA.testo, opacity: sub * 0.9, textAlign: "center" }}>
            {sottotitolo}
          </div>
        )}
      </AbsoluteFill>
      {!verticale && <Bande apertura={apertura} />}
      <Lampo durata={18} />
    </AbsoluteFill>
  );
};

export const Capitolo: React.FC<{ numero: number; titolo: string }> = ({ numero, titolo }) => {
  const f = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const verticale = height > width;
  const n = useEntrata(0, 34);
  const t = useEntrata(10, 26);
  const linea = useEntrata(16, 30);
  const deriva = interpolate(f, [0, durationInFrames], [0, -40]);
  const num = String(numero).padStart(2, "0");
  return (
    <AbsoluteFill>
      <Fondo intensita={0.9} />
      {/* numero gigante a contorno, dietro al titolo */}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <div style={{ fontFamily: TEMA.fontTitolo, fontWeight: 900, fontSize: verticale ? 620 : 640, lineHeight: 1, color: "transparent", WebkitTextStroke: `2.5px rgba(212,162,76,${0.55 * n})`, transform: `translateX(${deriva}px) translateY(-4%) scale(${1.08 - 0.08 * n})`, letterSpacing: -20 }}>
          {num}
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: verticale ? 60 : 140 }}>
        <div style={{ fontFamily: TEMA.fontTesto, fontWeight: 600, letterSpacing: interpolate(n, [0, 1], [22, 12]), fontSize: verticale ? 32 : 24, color: TEMA.accento, opacity: n, textTransform: "uppercase" }}>
          Capitolo {numero}
        </div>
        <div style={{ overflow: "hidden", marginTop: 20, padding: "0 0.1em 0.15em" }}>
          <div style={{ fontFamily: TEMA.fontTitolo, fontWeight: 700, fontStyle: "italic", fontSize: verticale ? 104 : titolo.length > 28 ? 96 : 118, lineHeight: 1.05, color: TEMA.testo, textAlign: "center", transform: `translateY(${(1 - t) * 100}%)`, textShadow: "0 10px 40px rgba(0,0,0,0.6)" }}>
            {titolo}
          </div>
        </div>
        <div style={{ width: 420 * linea, height: 1, marginTop: 30, background: `linear-gradient(90deg, transparent, ${TEMA.accento}, transparent)` }} />
      </AbsoluteFill>
      <Lampo />
    </AbsoluteFill>
  );
};

// Frase chiave: tipografia grande, parole che si accendono una alla volta (con o senza virgolette)
export const Citazione: React.FC<{ testo: string; autore?: string; virgolette?: boolean }> = ({ testo, autore, virgolette }) => {
  // le virgolette solo per una frase vera di qualcuno (con autore): una frase del narratore non deve sembrare una citazione
  const conVirgolette = virgolette ?? !!autore;
  const f = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const verticale = height > width;
  const parole = testo.split(/\s+/).filter(Boolean);
  const v = useEntrata(0, 24);
  const fineParole = 10 + parole.length * 4;
  const a = useEntrata(fineParole, 20);
  const z = interpolate(f, [0, durationInFrames], [1, 1.05]);
  const grande = parole.length <= 6;
  return (
    <AbsoluteFill>
      <Fondo />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: verticale ? 80 : 220, transform: `scale(${z})` }}>
        {conVirgolette && (
          <div style={{ fontFamily: TEMA.fontTitolo, fontSize: verticale ? 300 : 280, lineHeight: 0.5, height: verticale ? 130 : 120, opacity: v, transform: `translateY(${(1 - v) * 30}px)`, ...oro(f) }}>“</div>
        )}
        <div style={{ fontFamily: TEMA.fontTitolo, fontStyle: conVirgolette ? "italic" : "normal", fontWeight: conVirgolette ? 700 : 900, fontSize: verticale ? 76 : grande ? 96 : 72, lineHeight: 1.22, color: TEMA.testo, textAlign: "center", textShadow: "0 8px 40px rgba(0,0,0,0.65)", letterSpacing: conVirgolette ? 0 : -1 }}>
          {parole.map((w, i) => {
            const e = interpolate(f, [8 + i * 4, 22 + i * 4], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
            return <span key={i} style={{ display: "inline-block", marginRight: "0.26em", opacity: 0.12 + 0.88 * e, filter: `blur(${(1 - e) * 6}px)`, transform: `translateY(${(1 - e) * 14}px)` }}>{w}</span>;
          })}
        </div>
        {!conVirgolette && <div style={{ width: 200 * a, height: 2, marginTop: 36, background: TEMA.accento }} />}
        {autore && (
          <div style={{ marginTop: conVirgolette ? 44 : 22, fontFamily: TEMA.fontTesto, fontWeight: 600, fontSize: verticale ? 34 : 26, letterSpacing: 6, textTransform: "uppercase", color: TEMA.accento, opacity: a }}>
            {conVirgolette ? "— " : ""}{autore}
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
