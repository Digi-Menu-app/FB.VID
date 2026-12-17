import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { TEMA } from "../tema";
import { ease, useEntrata } from "./comuni";

// Linea del tempo che si disegna da sinistra a destra, anno per anno
export const Timeline: React.FC<{ titolo?: string; eventi: { anno: string; testo: string }[] }> = ({ titolo, eventi }) => {
  const f = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const verticale = height > width;
  const n = eventi.length;
  const t0 = 14;
  const passo = (durationInFrames - t0 - 30) / n;
  const avanz = interpolate(f, [t0, t0 + passo * n], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const tit = useEntrata(0, 18);
  const camera = interpolate(f, [0, durationInFrames], [1.0, 1.05]);

  if (verticale) {
    // versione verticale: linea dall'alto in basso
    return (
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 40%, #241c14, ${TEMA.sfondo} 75%)` }}>
        {titolo && <div style={{ position: "absolute", top: 230, width: "100%", textAlign: "center", fontFamily: TEMA.fontTitolo, fontWeight: 900, fontSize: 64, color: TEMA.testo, opacity: tit, padding: "0 60px" }}>{titolo}</div>}
        <div style={{ position: "absolute", left: 200, top: 440, width: 3, height: 680 * avanz, background: TEMA.accento }} />
        {eventi.map((e, i) => {
          const a = interpolate(f, [t0 + passo * i, t0 + passo * i + 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
          const y = 440 + (680 / (n - 1 || 1)) * i;
          return (
            <div key={i} style={{ position: "absolute", left: 186, top: y - 14, display: "flex", alignItems: "center", gap: 40, opacity: a }}>
              <div style={{ width: 30, height: 30, borderRadius: 15, background: TEMA.accento, transform: `scale(${a})` }} />
              <div>
                <div style={{ fontFamily: TEMA.fontTitolo, fontWeight: 900, fontSize: 72, color: TEMA.accento }}>{e.anno}</div>
                <div style={{ fontFamily: TEMA.fontTesto, fontWeight: 600, fontSize: 40, color: TEMA.testo }}>{e.testo}</div>
              </div>
            </div>
          );
        })}
      </AbsoluteFill>
    );
  }

  const sx = 200, dx = width - 200, y = 600;
  const pos = (i: number) => sx + ((dx - sx) / (n - 1 || 1)) * i;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 40%, #241c14, ${TEMA.sfondo} 75%)`, transform: `scale(${camera})` }}>
      {titolo && (
        <div style={{ position: "absolute", top: 210, width: "100%", textAlign: "center", fontFamily: TEMA.fontTitolo, fontWeight: 900, fontSize: 70, color: TEMA.testo, opacity: tit, transform: `translateY(${(1 - tit) * 16}px)` }}>
          {titolo}
        </div>
      )}
      <div style={{ position: "absolute", left: sx, top: y, width: dx - sx, height: 2, background: "rgba(244,239,230,0.15)" }} />
      <div style={{ position: "absolute", left: sx, top: y, width: (dx - sx) * avanz, height: 2, background: TEMA.accento, boxShadow: `0 0 18px ${TEMA.accento}` }} />
      {eventi.map((e, i) => {
        const a = interpolate(f, [t0 + passo * i, t0 + passo * i + 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
        const ultimo = i === n - 1;
        return (
          <div key={i} style={{ position: "absolute", left: pos(i), top: y, opacity: a }}>
            <div style={{ position: "absolute", left: -11, top: -11, width: 22, height: 22, borderRadius: 11, background: ultimo ? TEMA.accento : TEMA.sfondo, border: `3px solid ${TEMA.accento}`, transform: `scale(${a})` }} />
            <div style={{ position: "absolute", width: 360, left: -180, top: i % 2 === 0 ? -150 : 40, textAlign: "center", transform: `translateY(${(1 - a) * (i % 2 === 0 ? 14 : -14)}px)` }}>
              <div style={{ fontFamily: TEMA.fontTitolo, fontWeight: 900, fontSize: ultimo ? 76 : 62, color: TEMA.accento }}>{e.anno}</div>
              <div style={{ fontFamily: TEMA.fontTesto, fontWeight: 600, fontSize: 28, color: TEMA.testo, marginTop: 4 }}>{e.testo}</div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
