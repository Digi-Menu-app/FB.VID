import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { TEMA } from "../tema";
import { ImgRiempi, ease, useEntrata } from "./comuni";

type Props = {
  src: string;
  movimento?: "zoom-in" | "zoom-out" | "pan-sx" | "pan-dx";
  didascalia?: string;
  nome?: string;
  ruolo?: string;
};

// Foto d'archivio con movimento lento di camera + leggera prospettiva (effetto 2.5D)
export const Foto: React.FC<Props> = ({ src, movimento = "zoom-in", didascalia, nome, ruolo }) => {
  const f = useCurrentFrame();
  const { durationInFrames, height, width } = useVideoConfig();
  const p = interpolate(f, [0, durationInFrames], [0, 1], { easing: ease });
  const verticale = height > width;

  let scala = 1.08, tx = 0, rotY = 0;
  if (movimento === "zoom-in") { scala = 1.04 + 0.12 * p; rotY = -1.5 + 3 * p; }
  if (movimento === "zoom-out") { scala = 1.18 - 0.12 * p; rotY = 1.5 - 3 * p; }
  if (movimento === "pan-dx") { scala = 1.16; tx = -45 + 90 * p; rotY = 2 - 4 * p; }
  if (movimento === "pan-sx") { scala = 1.16; tx = 45 - 90 * p; rotY = -2 + 4 * p; }

  const inD = useEntrata(8, 22);
  const inN = useEntrata(14, 20);

  return (
    <AbsoluteFill style={{ backgroundColor: TEMA.sfondo, perspective: 1600 }}>
      <AbsoluteFill style={{ transform: `scale(${scala}) translateX(${tx}px) rotateY(${rotY}deg)` }}>
        <ImgRiempi src={src} copri={verticale} />
      </AbsoluteFill>
      {/* velatura calda per uniformare foto diverse */}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(20,14,6,0.15), rgba(10,8,5,0.45))", mixBlendMode: "multiply" }} />

      {didascalia && (
        <div
          style={{
            position: "absolute",
            top: verticale ? 220 : 70,
            left: verticale ? 60 : 90,
            fontFamily: TEMA.fontTesto,
            fontWeight: 600,
            fontSize: verticale ? 40 : 26,
            letterSpacing: 4,
            textTransform: "uppercase",
            color: TEMA.testo,
            opacity: inD,
            transform: `translateX(${(1 - inD) * -20}px)`,
            display: "flex",
            alignItems: "center",
            gap: 18,
            textShadow: "0 2px 10px rgba(0,0,0,0.8)",
          }}
        >
          <div style={{ width: 46 * inD, height: 3, background: TEMA.accento }} />
          {didascalia}
        </div>
      )}

      {nome && (
        <div style={{ position: "absolute", left: verticale ? 60 : 90, bottom: verticale ? 820 : 210, opacity: inN }}>
          <div style={{ background: TEMA.accento, height: 4, width: 380 * inN, marginBottom: 14 }} />
          <div style={{ fontFamily: TEMA.fontTitolo, fontWeight: 900, fontSize: verticale ? 76 : 58, color: TEMA.testo, textShadow: "0 3px 16px rgba(0,0,0,0.8)", transform: `translateY(${(1 - inN) * 14}px)` }}>
            {nome}
          </div>
          {ruolo && (
            <div style={{ fontFamily: TEMA.fontTesto, fontSize: verticale ? 36 : 26, letterSpacing: 3, textTransform: "uppercase", color: TEMA.accento, marginTop: 6 }}>
              {ruolo}
            </div>
          )}
        </div>
      )}
    </AbsoluteFill>
  );
};
