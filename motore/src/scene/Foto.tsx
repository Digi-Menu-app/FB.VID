import React from "react";
import { AbsoluteFill, Img, OffthreadVideo, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { TEMA } from "../tema";
import { ImgRiempi, ease, useEntrata } from "./comuni";
import { Grado, filtroGrado } from "./look";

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
  primoPiano?: string; // soggetto scontornato (PNG) per la profondità 2.5D
  piano?: string; // sfondo ricostruito dietro al soggetto
  titolo?: string; // frase che si capisce senza audio: riempie la metà libera accanto al ritratto
};

// Pannello a sinistra del ritratto: luogo/epoca in oro, frase grande, nome e ruolo sotto. Mai metà schermo vuota.
const Lato: React.FC<{ titolo?: string; didascalia?: string; nome?: string; ruolo?: string }> = ({ titolo, didascalia, nome, ruolo }) => {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const inK = useEntrata(6, 20);
  const inT = useEntrata(12, 26);
  const inN = useEntrata(24, 22);
  const out = interpolate(f, [durationInFrames - 20, durationInFrames - 6], [1, 0], clamp);
  const grande = titolo || nome || didascalia || "";
  const lungo = grande.length > 46;
  return (
    <div style={{ position: "absolute", left: 130, width: 860, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center", opacity: out }}>
      {didascalia && grande !== didascalia && (
        <div style={{ display: "flex", alignItems: "center", gap: 18, opacity: inK, marginBottom: 30 }}>
          <div style={{ width: 64 * inK, height: 2, background: TEMA.accento, boxShadow: `0 0 12px ${TEMA.accento}` }} />
          <div style={{ fontFamily: TEMA.fontTesto, fontWeight: 600, fontSize: 30, letterSpacing: 6, textTransform: "uppercase", color: TEMA.accento }}>{didascalia}</div>
        </div>
      )}
      <div style={{ overflow: "hidden", paddingBottom: 8 }}>
        <div style={{ fontFamily: TEMA.fontTitolo, fontWeight: 900, fontSize: lungo ? 68 : 84, lineHeight: 1.08, color: TEMA.testo, transform: `translateY(${(1 - inT) * 100}%)`, textShadow: "0 6px 30px rgba(0,0,0,0.7)" }}>{grande}</div>
      </div>
      <div style={{ width: 120 * inT, height: 3, background: TEMA.accento, marginTop: 30, boxShadow: `0 0 14px ${TEMA.accento}` }} />
      {nome && grande !== nome && (
        <div style={{ marginTop: 28, opacity: inN, transform: `translateY(${(1 - inN) * 16}px)` }}>
          <div style={{ fontFamily: TEMA.fontTesto, fontWeight: 700, fontSize: 38, color: TEMA.testo }}>{nome}</div>
          {ruolo && <div style={{ fontFamily: TEMA.fontTesto, fontWeight: 600, fontSize: 24, letterSpacing: 4, textTransform: "uppercase", color: TEMA.accento, marginTop: 8 }}>{ruolo}</div>}
        </div>
      )}
    </div>
  );
};

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// Didascalia: luogo/epoca in alto a sinistra, con linea d'oro che si disegna
const Didascalia: React.FC<{ testo: string; verticale: boolean }> = ({ testo, verticale }) => {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const inD = useEntrata(10, 24);
  const out = interpolate(f, [durationInFrames - 20, durationInFrames - 6], [1, 0], clamp);
  const lettere = Math.floor(testo.length * interpolate(f, [14, 14 + testo.length * 0.9], [0, 1], clamp));
  return (
    <div style={{ position: "absolute", top: verticale ? 220 : 78, left: verticale ? 60 : 96, display: "flex", alignItems: "center", gap: 18, opacity: inD * out }}>
      <div style={{ width: 54 * inD, height: 2, background: TEMA.accento, boxShadow: `0 0 12px ${TEMA.accento}` }} />
      <div style={{ fontFamily: TEMA.fontTesto, fontWeight: 600, fontSize: verticale ? 38 : 24, letterSpacing: 5, textTransform: "uppercase", color: TEMA.testo, textShadow: "0 2px 12px rgba(0,0,0,0.9)" }}>
        {testo.slice(0, lettere)}<span style={{ opacity: 0 }}>{testo.slice(lettere)}</span>
      </div>
    </div>
  );
};

// Scheda nome: pannello di vetro scuro con barra d'oro, nome che sale da una maschera
const Scheda: React.FC<{ nome: string; ruolo?: string; verticale: boolean; sx?: number; basso?: number }> = ({ nome, ruolo, verticale, sx, basso }) => {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const inP = useEntrata(12, 22);
  const inN = useEntrata(18, 22);
  const inR = useEntrata(26, 20);
  const out = interpolate(f, [durationInFrames - 22, durationInFrames - 8], [1, 0], clamp);
  return (
    <div style={{ position: "absolute", left: sx ?? (verticale ? 60 : 96), bottom: basso ?? (verticale ? 820 : 190), opacity: out }}>
      <div style={{ position: "absolute", inset: "-22px -40px -22px -26px", background: "linear-gradient(90deg, rgba(10,9,8,0.78), rgba(10,9,8,0.45) 70%, rgba(10,9,8,0))", backdropFilter: "blur(6px)", transformOrigin: "left", transform: `scaleX(${inP})`, borderLeft: `4px solid ${TEMA.accento}` }} />
      <div style={{ position: "relative", overflow: "hidden", paddingBottom: 4 }}>
        <div style={{ fontFamily: TEMA.fontTitolo, fontWeight: 900, fontSize: verticale ? 76 : 62, color: TEMA.testo, transform: `translateY(${(1 - inN) * 110}%)`, maxWidth: 900, lineHeight: 1.05, textShadow: "0 3px 16px rgba(0,0,0,0.6)" }}>{nome}</div>
      </div>
      {ruolo && <div style={{ position: "relative", fontFamily: TEMA.fontTesto, fontWeight: 600, fontSize: verticale ? 34 : 22, letterSpacing: interpolate(inR, [0, 1], [10, 4]), textTransform: "uppercase", color: TEMA.accento, marginTop: 10, opacity: inR }}>{ruolo}</div>}
    </div>
  );
};

const Testi: React.FC<{ didascalia?: string; nome?: string; ruolo?: string; verticale: boolean }> = ({ didascalia, nome, ruolo, verticale }) => (
  <>
    {nome && <AbsoluteFill style={{ background: "linear-gradient(0deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 42%)" }} />}
    {didascalia && <Didascalia testo={didascalia} verticale={verticale} />}
    {nome && <Scheda nome={nome} ruolo={ruolo} verticale={verticale} />}
  </>
);

// Foto d'archivio con movimento di camera; con soggetto scontornato diventa 2.5D (il soggetto si stacca dallo sfondo)
export const Foto: React.FC<Props> = ({ src, movimento = "zoom-in", didascalia, nome, ruolo, fuoco, layout = "pieno", video, dettaglio, primoPiano, piano, titolo }) => {
  const f = useCurrentFrame();
  const { durationInFrames, height, width } = useVideoConfig();
  const p = interpolate(f, [0, durationInFrames], [0, 1], { easing: ease });
  const verticale = height > width;
  const pos = fuoco ? `${Math.round(fuoco.x * 100)}% ${Math.round(fuoco.y * 100)}%` : "50% 40%";

  // Filmato vero: si muove da solo, la camera aggiunge solo una spinta lentissima
  if (video) {
    return (
      <AbsoluteFill style={{ backgroundColor: TEMA.sfondo }}>
        <AbsoluteFill style={{ transform: `scale(${1.03 + 0.04 * p})`, transformOrigin: pos }}>
          <OffthreadVideo src={staticFile(video)} muted style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: pos, filter: filtroGrado }} />
        </AbsoluteFill>
        <Grado />
        <Testi didascalia={didascalia} nome={nome} ruolo={ruolo} verticale={verticale} />
      </AbsoluteFill>
    );
  }

  // Profondità 2.5D: sfondo ricostruito che si muove piano e leggermente sfocato, soggetto che avanza verso la camera
  if (primoPiano && piano && !dettaglio && layout !== "ritratto") {
    const dir = movimento === "pan-sx" ? -1 : 1;
    return (
      <AbsoluteFill style={{ backgroundColor: TEMA.sfondo, overflow: "hidden" }}>
        <AbsoluteFill style={{ transform: `scale(${1.05 + 0.03 * p}) translateX(${dir * (10 - 20 * p)}px)`, transformOrigin: pos }}>
          <Img src={staticFile(piano)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: pos, filter: `${filtroGrado} blur(${2.5 + 1.5 * p}px) brightness(0.86)` }} />
        </AbsoluteFill>
        <AbsoluteFill style={{ transform: `scale(${1.05 + 0.08 * p}) translateX(${dir * (-24 + 48 * p)}px) translateY(${-6 * p}px)`, transformOrigin: pos }}>
          <Img src={staticFile(primoPiano)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: pos, filter: `${filtroGrado} drop-shadow(0 30px 50px rgba(0,0,0,0.5))` }} />
        </AbsoluteFill>
        <Grado />
        <Testi didascalia={didascalia} nome={nome} ruolo={ruolo} verticale={verticale} />
      </AbsoluteFill>
    );
  }

  // Ritratto: foto verticale incorniciata a destra, sfondo sfocato, scheda nome a sinistra
  if (layout === "ritratto" && !verticale) {
    const z = 1.02 + 0.06 * p;
    const entra = useEntrata(0, 30);
    return (
      <AbsoluteFill style={{ backgroundColor: TEMA.sfondo }}>
        <AbsoluteFill style={{ transform: `scale(${1.25 + 0.05 * p})` }}>
          <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: pos, filter: "blur(34px) brightness(0.32) saturate(0.8)" }} />
        </AbsoluteFill>
        <AbsoluteFill style={{ background: "linear-gradient(90deg, rgba(10,9,8,0.92) 0%, rgba(10,9,8,0.55) 45%, rgba(10,9,8,0.1) 100%)" }} />
        <div style={{ position: "absolute", right: 110, top: 70, bottom: 70, aspectRatio: "3 / 4", borderRadius: 6, overflow: "hidden", boxShadow: "0 50px 100px rgba(0,0,0,0.75), 0 0 0 1px rgba(212,162,76,0.35)", opacity: entra, transform: `perspective(1600px) rotateY(${interpolate(entra, [0, 1], [-14, -4])}deg) translateX(${(1 - entra) * 80}px)` }}>
          <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: pos, transform: `scale(${z})`, transformOrigin: pos, filter: filtroGrado }} />
          <div style={{ position: "absolute", inset: 0, boxShadow: "inset 0 0 120px rgba(0,0,0,0.45)" }} />
          <div style={{ position: "absolute", inset: 0, background: `linear-gradient(${110 + 40 * p}deg, transparent 30%, rgba(255,240,210,0.10) 45%, transparent 60%)` }} />
        </div>
        {titolo || nome || didascalia ? <Lato titolo={titolo} didascalia={didascalia} nome={nome} ruolo={ruolo} /> : null}
      </AbsoluteFill>
    );
  }

  let scala = 1.08, tx = 0, rotY = 0;
  if (movimento === "zoom-in") { scala = 1.04 + 0.12 * p; rotY = -1.5 + 3 * p; }
  if (movimento === "zoom-out") { scala = 1.18 - 0.12 * p; rotY = 1.5 - 3 * p; }
  if (movimento === "pan-dx") { scala = 1.16; tx = -45 + 90 * p; rotY = 2 - 4 * p; }
  if (movimento === "pan-sx") { scala = 1.16; tx = 45 - 90 * p; rotY = -2 + 4 * p; }
  if (dettaglio) { scala = 1.55 + 0.14 * p; tx = movimento === "pan-dx" ? -30 + 60 * p : 0; rotY = 0; }

  return (
    <AbsoluteFill style={{ backgroundColor: TEMA.sfondo, perspective: 1600 }}>
      <AbsoluteFill style={{ transform: `scale(${scala}) translateX(${tx}px) rotateY(${rotY}deg)`, transformOrigin: pos, filter: filtroGrado }}>
        <ImgRiempi src={src} copri pos={pos} />
      </AbsoluteFill>
      <Grado />
      <Testi didascalia={didascalia} nome={nome} ruolo={ruolo} verticale={verticale} />
    </AbsoluteFill>
  );
};
