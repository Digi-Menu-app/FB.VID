import React from "react";
import { AbsoluteFill, Img, OffthreadVideo, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { TEMA } from "../tema";
import { ImgRiempi, ease, useEntrata } from "./comuni";

type Props = {
  src: string;
  movimento?: "zoom-in" | "zoom-out" | "pan-sx" | "pan-dx";
  didascalia?: string; // es. "Alba, anni '40"
  nome?: string; // scheda nome
  ruolo?: string;
  fuoco?: { x: number; y: number };
  layout?: "pieno" | "ritratto";
  video?: string;
  dettaglio?: boolean; // particolare ingrandito di una foto già usata
};

const Didascalia: React.FC<{ testo: string; verticale: boolean }> = ({ testo, verticale }) => {
  const inD = useEntrata(8, 22);
  return (
    <div style={{ position: "absolute", top: verticale ? 220 : 70, left: verticale ? 60 : 90, fontFamily: TEMA.fontTesto, fontWeight: 600, fontSize: verticale ? 40 : 26, letterSpacing: 4, textTransform: "uppercase", color: TEMA.testo, opacity: inD, transform: `translateX(${(1 - inD) * -20}px)`, display: "flex", alignItems: "center", gap: 18, textShadow: "0 2px 10px rgba(0,0,0,0.8)" }}>
      <div style={{ width: 46 * inD, height: 3, background: TEMA.accento }} />
      {testo}
    </div>
  );
};

const Scheda: React.FC<{ nome: string; ruolo?: string; verticale: boolean; sx?: number; basso?: number }> = ({ nome, ruolo, verticale, sx, basso }) => {
  const inN = useEntrata(14, 20);
  return (
    <div style={{ position: "absolute", left: sx ?? (verticale ? 60 : 90), bottom: basso ?? (verticale ? 820 : 210), opacity: inN }}>
      <div style={{ background: TEMA.accento, height: 4, width: 380 * inN, marginBottom: 14 }} />
      <div style={{ fontFamily: TEMA.fontTitolo, fontWeight: 900, fontSize: verticale ? 76 : 64, color: TEMA.testo, textShadow: "0 3px 16px rgba(0,0,0,0.8)", transform: `translateY(${(1 - inN) * 14}px)`, maxWidth: 820, lineHeight: 1.05 }}>{nome}</div>
      {ruolo && <div style={{ fontFamily: TEMA.fontTesto, fontSize: verticale ? 36 : 26, letterSpacing: 3, textTransform: "uppercase", color: TEMA.accento, marginTop: 10 }}>{ruolo}</div>}
    </div>
  );
};

// Foto d'archivio con movimento lento di camera + leggera prospettiva (effetto 2.5D)
export const Foto: React.FC<Props> = ({ src, movimento = "zoom-in", didascalia, nome, ruolo, fuoco, layout = "pieno", video, dettaglio }) => {
  const f = useCurrentFrame();
  const { durationInFrames, height, width } = useVideoConfig();
  const p = interpolate(f, [0, durationInFrames], [0, 1], { easing: ease });
  const verticale = height > width;
  const pos = fuoco ? `${Math.round(fuoco.x * 100)}% ${Math.round(fuoco.y * 100)}%` : "50% 40%";

  // Ritratto: foto verticale incorniciata a destra, sfondo sfocato, scheda nome a sinistra
  // Filmato vero: si muove da solo, la camera aggiunge solo una spinta lentissima
  if (video) {
    return (
      <AbsoluteFill style={{ backgroundColor: TEMA.sfondo }}>
        <AbsoluteFill style={{ transform: `scale(${1.03 + 0.04 * p})`, transformOrigin: pos }}>
          <OffthreadVideo src={staticFile(video)} muted style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: pos }} />
        </AbsoluteFill>
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(20,14,6,0.12), rgba(10,8,5,0.5))", mixBlendMode: "multiply" }} />
        {nome && <AbsoluteFill style={{ background: "linear-gradient(0deg, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0) 45%)" }} />}
        {didascalia && <Didascalia testo={didascalia} verticale={verticale} />}
        {nome && <Scheda nome={nome} ruolo={ruolo} verticale={verticale} />}
      </AbsoluteFill>
    );
  }

  if (layout === "ritratto" && !verticale) {
    const z = 1.02 + 0.06 * p;
    const entra = useEntrata(0, 26);
    return (
      <AbsoluteFill style={{ backgroundColor: TEMA.sfondo }}>
        <AbsoluteFill style={{ transform: `scale(${1.25 + 0.05 * p})` }}>
          <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: pos, filter: "blur(34px) brightness(0.32) saturate(0.8)" }} />
        </AbsoluteFill>
        <AbsoluteFill style={{ background: "linear-gradient(90deg, rgba(10,9,8,0.92) 0%, rgba(10,9,8,0.55) 45%, rgba(10,9,8,0.1) 100%)" }} />
        <div style={{ position: "absolute", right: 150, top: 110, bottom: 110, aspectRatio: "3 / 4", borderRadius: 10, overflow: "hidden", boxShadow: "0 40px 90px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.08)", opacity: entra, transform: `translateX(${(1 - entra) * 60}px)` }}>
          <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: pos, transform: `scale(${z})`, transformOrigin: pos }} />
          <div style={{ position: "absolute", inset: 0, boxShadow: "inset 0 0 120px rgba(0,0,0,0.45)" }} />
        </div>
        {didascalia && <Didascalia testo={didascalia} verticale={false} />}
        {nome && <Scheda nome={nome} ruolo={ruolo} verticale={false} sx={110} basso={420} />}
      </AbsoluteFill>
    );
  }

  let scala = 1.08, tx = 0, rotY = 0;
  if (movimento === "zoom-in") { scala = 1.04 + 0.12 * p; rotY = -1.5 + 3 * p; }
  if (movimento === "zoom-out") { scala = 1.18 - 0.12 * p; rotY = 1.5 - 3 * p; }
  if (movimento === "pan-dx") { scala = 1.16; tx = -45 + 90 * p; rotY = 2 - 4 * p; }
  if (movimento === "pan-sx") { scala = 1.16; tx = 45 - 90 * p; rotY = -2 + 4 * p; }
  if (dettaglio) { scala = 1.55 + 0.14 * p; tx = (movimento === "pan-dx" ? -30 + 60 * p : 0); rotY = 0; }

  return (
    <AbsoluteFill style={{ backgroundColor: TEMA.sfondo, perspective: 1600 }}>
      <AbsoluteFill style={{ transform: `scale(${scala}) translateX(${tx}px) rotateY(${rotY}deg)`, transformOrigin: pos }}>
        <ImgRiempi src={src} copri pos={pos} />
      </AbsoluteFill>
      {/* velatura calda per uniformare foto diverse */}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(20,14,6,0.12), rgba(10,8,5,0.5))", mixBlendMode: "multiply" }} />
      {nome && <AbsoluteFill style={{ background: "linear-gradient(0deg, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0) 45%)" }} />}
      {didascalia && <Didascalia testo={didascalia} verticale={verticale} />}
      {nome && <Scheda nome={nome} ruolo={ruolo} verticale={verticale} />}
    </AbsoluteFill>
  );
};
