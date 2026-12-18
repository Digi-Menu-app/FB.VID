import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { TEMA } from "../tema";
import { ease, useEntrata } from "./comuni";
import { Fondo, oro } from "./look";

// Linea del tempo che si disegna da sinistra a destra, anno per anno
export const Timeline: React.FC<{ titolo?: string; eventi: { anno: string; testo: string }[] }> = ({ titolo, eventi: grezzi }) => {
  // niente fonti tra parentesi; la data sta sempre su una riga sola, il corpo si adatta alla lunghezza
  const eventi = grezzi.map((e) => ({ anno: String(e.anno).replace(/\s*\([^)]*\)/g, "").trim(), testo: String(e.testo).replace(/\s*\([^)]*\)/g, "").trim() }));
  const corpoData = (t: string) => (t.length <= 4 ? 92 : t.length <= 8 ? 70 : t.length <= 12 ? 54 : 42);
  const f = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const verticale = height > width;
  const n = eventi.length;
  const t0 = 14;
  const passo = Math.max(2, (durationInFrames - t0 - 30) / n); // scene brevi: mai un intervallo nullo o negativo
  const avanz = interpolate(f, [t0, t0 + passo * n], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const tit = useEntrata(0, 18);
  const camera = interpolate(f, [0, durationInFrames], [1.0, 1.05]);

  if (verticale) {
    // versione verticale: linea dall'alto in basso
    return (
      <AbsoluteFill>
        <Fondo />
        {titolo && <div style={{ position: "absolute", top: 230, width: "100%", textAlign: "center", fontFamily: TEMA.fontTitolo, fontWeight: 900, fontSize: 64, color: TEMA.testo, opacity: tit, padding: "0 60px" }}>{titolo}</div>}
        <div style={{ position: "absolute", left: 200, top: 440, width: 3, height: 680 * avanz, background: TEMA.accento }} />
        {eventi.map((e, i) => {
          const a = interpolate(f, [t0 + passo * i, t0 + passo * i + 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
          const y = 440 + (680 / (n - 1 || 1)) * i;
          return (
            <div key={i} style={{ position: "absolute", left: 186, top: y - 14, display: "flex", alignItems: "center", gap: 40, opacity: a }}>
              <div style={{ width: 30, height: 30, borderRadius: 15, background: TEMA.accento, transform: `scale(${a})` }} />
              <div>
                <div style={{ fontFamily: TEMA.fontTitolo, fontWeight: 900, fontSize: Math.min(72, corpoData(e.anno)), color: TEMA.accento, whiteSpace: "nowrap" }}>{e.anno}</div>
                <div style={{ fontFamily: TEMA.fontTesto, fontWeight: 600, fontSize: 40, color: TEMA.testo }}>{e.testo}</div>
              </div>
            </div>
          );
        })}
      </AbsoluteFill>
    );
  }

  // Orizzontale: binario che si accende, la camera scorre verso l'evento attivo, ogni anno ha la sua scheda
  const margine = 300, passoX = n > 1 ? Math.max(520, (width - margine * 2) / (n - 1)) : 0;
  const larghezza = passoX * (n - 1);
  const yLinea = 560;
  const attivo = Math.min(n - 1, Math.max(0, (f - t0) / passo));
  const centro = n > 1 ? interpolate(attivo, [0, n - 1], [0, larghezza]) : 0;
  const camX = larghezza <= width - margine * 2 ? (width - larghezza) / 2 : Math.min(margine, Math.max(width - margine - larghezza, width / 2 - centro));
  return (
    <AbsoluteFill>
      <Fondo />
      {titolo && (
        <div style={{ position: "absolute", top: 150, width: "100%", textAlign: "center", opacity: tit, transform: `translateY(${(1 - tit) * 16}px)` }}>
          <div style={{ fontFamily: TEMA.fontTesto, fontWeight: 600, fontSize: 22, letterSpacing: 10, textTransform: "uppercase", color: TEMA.accento }}>Cronologia</div>
          <div style={{ fontFamily: TEMA.fontTitolo, fontWeight: 900, fontSize: 64, color: TEMA.testo, marginTop: 8, textShadow: "0 8px 30px rgba(0,0,0,0.6)" }}>{titolo}</div>
        </div>
      )}
      <AbsoluteFill style={{ transform: `translateX(${camX}px) scale(${camera})`, transformOrigin: `${centro}px ${yLinea}px` }}>
        <div style={{ position: "absolute", left: -2000, top: yLinea, width: larghezza + 4000, height: 1, background: "rgba(244,239,230,0.12)" }} />
        <div style={{ position: "absolute", left: 0, top: yLinea - 1, width: larghezza * avanz, height: 3, background: `linear-gradient(90deg, ${TEMA.accentoScuro}, ${TEMA.accento} 70%, #f7dc97)`, boxShadow: `0 0 24px ${TEMA.accento}`, borderRadius: 2 }} />
        {eventi.map((e, i) => {
          const a = interpolate(f, [t0 + passo * i - 6, t0 + passo * i + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
          const luce = 1 - Math.min(1, Math.abs(attivo - i));
          const x = passoX * i, sopra = i % 2 === 0;
          return (
            <div key={i} style={{ position: "absolute", left: x, top: yLinea }}>
              <div style={{ position: "absolute", left: -9, top: -9, width: 18, height: 18, borderRadius: 9, background: a > 0.5 ? TEMA.accento : TEMA.sfondo, border: `2px solid ${TEMA.accento}`, transform: `scale(${0.6 + 0.6 * a})`, boxShadow: `0 0 ${10 + 30 * luce}px rgba(247,220,151,${0.4 + 0.5 * luce})` }} />
              <div style={{ position: "absolute", left: 0, top: sopra ? -36 * a : 9, width: 1, height: 36 * a, background: TEMA.accento, opacity: 0.6 }} />
              <div style={{ position: "absolute", width: 460, left: -230, ...(sopra ? { bottom: 52 } : { top: 52 }), textAlign: "center", opacity: a, transform: `translateY(${(1 - a) * (sopra ? 24 : -24)}px) scale(${0.96 + 0.06 * luce})` }}>
                <div style={{ fontFamily: TEMA.fontTitolo, fontWeight: 900, fontSize: corpoData(e.anno), lineHeight: 1, whiteSpace: "nowrap", ...oro(f + i * 10) }}>{e.anno}</div>
                <div style={{ fontFamily: TEMA.fontTesto, fontWeight: 600, fontSize: 28, lineHeight: 1.3, color: TEMA.testo, marginTop: 12, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", opacity: 0.55 + 0.45 * Math.max(luce, i < attivo ? 0.6 : 0), textShadow: "0 4px 18px rgba(0,0,0,0.7)" }}>{e.testo}</div>
              </div>
            </div>
          );
        })}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
