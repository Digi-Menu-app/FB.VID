import React from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { TEMA } from "../tema";
import { ease, useEntrata } from "./comuni";
import { Fondo, decimaliDi, numeroIt, oro } from "./look";

// Ritaglio di giornale d'epoca: arriva ruotato, la camera si avvicina al titolo
export const Giornale: React.FC<{ testata: string; data: string; titolo: string; sottotitolo?: string; ricostruzione?: boolean; corpo?: string }> = ({ testata, data, titolo, sottotitolo, ricostruzione, corpo }) => {
  const f = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const verticale = height > width;
  const a = useEntrata(0, 24);
  const z = interpolate(f, [0, durationInFrames], verticale ? [0.94, 1.08] : [0.92, 1.12], { easing: ease });
  const evid = interpolate(f, [26, 46], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const W = verticale ? 920 : 1180;
  const testoColonne = (corpo || sottotitolo || titolo).replace(/\s+/g, " ");

  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
      <Fondo intensita={0.8} />
      <div
        style={{
          width: W,
          padding: "50px 60px 60px",
          background: TEMA.carta,
          backgroundImage: `url(${staticFile("fx/carta.png")})`,
          backgroundSize: "cover",
          color: TEMA.inchiostro,
          boxShadow: "0 50px 110px rgba(0,0,0,0.75), 0 0 0 1px rgba(0,0,0,0.2)",
          transformOrigin: "50% 30%",
          transform: `perspective(1800px) rotateX(${interpolate(a, [0, 1], [14, 4])}deg) scale(${z}) rotate(${interpolate(a, [0, 1], [-6, -1.2])}deg) translateY(${(1 - a) * 160 + (verticale ? -80 : -30)}px)`,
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
          <div style={{ position: "absolute", left: -14, right: -14, bottom: "2%", height: "34%", background: "linear-gradient(180deg, rgba(232,190,90,0.0), rgba(232,190,90,0.75) 20%, rgba(220,170,70,0.7) 85%, rgba(220,170,70,0))", transformOrigin: "left", transform: `scaleX(${evid}) skewX(-8deg)`, mixBlendMode: "multiply", borderRadius: 6 }} />
          <div style={{ position: "relative", fontFamily: "'Playfair Display', serif", fontWeight: 900, fontSize: verticale ? 92 : 100, lineHeight: 1.02, textAlign: "center" }}>
            {titolo}
          </div>
        </div>
        {sottotitolo && (
          <div style={{ marginTop: 22, fontFamily: "Georgia, serif", fontStyle: "italic", fontSize: verticale ? 36 : 34, textAlign: "center", opacity: 0.85 }}>
            {sottotitolo}
          </div>
        )}
        <div style={{ columnCount: 3, columnGap: 34, marginTop: 30, fontFamily: "Georgia, serif", fontSize: 17, lineHeight: 1.45, textAlign: "justify", opacity: 0.72, height: verticale ? 260 : 210, overflow: "hidden", filter: "blur(0.4px)" }}>
          {Array.from({ length: 4 }).map(() => testoColonne).join(" ")}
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

// Numero grande in oro metallico che conta fino al valore (con i decimali giusti, formato italiano)
// "dal": frame in cui il narratore pronuncia il numero. Prima si vede il contesto (la frase), poi il numero arriva insieme alla voce.
export const Numero: React.FC<{ valore: number; prefisso?: string; suffisso?: string; etichetta: string; separatore?: boolean; dal?: number }> = ({ valore, prefisso = "", suffisso = "", etichetta: et, separatore = true, dal = 0 }) => {
  const fv = useCurrentFrame();
  const { width, height, durationInFrames: dTot } = useVideoConfig();
  const verticale = height > width;
  const etichetta = String(et || "").replace(/\s*\([^)]*\)/g, "").trim();
  const ritardo = Math.max(0, Math.min(dal - 8, dTot - 60));
  const f = fv - ritardo;
  const durationInFrames = dTot - ritardo;
  // se il numero arriva subito (meno di 26 frame) non c'è tempo per mostrare prima l'etichetta da sola
  const attesa = ritardo >= 26 ? interpolate(fv, [6, 20, ritardo - 4, ritardo + 8], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  const fine = Math.max(9, Math.min(64, durationInFrames - 24));
  const p = interpolate(f, [8, fine], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const dec = decimaliDi(valore);
  const anno = !separatore || (Number.isInteger(valore) && valore >= 1000 && valore <= 2100 && !suffisso && !prefisso);
  const testo = anno ? String(Math.round(valore * p)) : numeroIt(valore * p, dec, separatore);
  const arrivo = interpolate(f, [fine, fine + 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const e = useEntrata(fine - 6, 22);
  const z = interpolate(f, [0, durationInFrames], [1, 1.05]);
  // un suffisso fatto di parole ("paia al giorno") va su una riga sua, più piccola: il numero grande non esce mai dallo schermo
  const sfxParole = (suffisso || '').trim().length > 3;
  const grande = `${prefisso}${testo}${sfxParole ? '' : suffisso}`;
  const base = verticale ? 210 : grande.length > 9 ? 220 : 280;
  const dimensione = Math.min(base, ((verticale ? 940 : 1720) / Math.max(1, grande.length)) / 0.62);
  return (
    <AbsoluteFill>
      <Fondo />
      {attesa > 0 && (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: attesa, padding: "0 160px" }}>
          <div style={{ fontFamily: TEMA.fontTitolo, fontWeight: 900, fontSize: verticale ? 74 : 72, lineHeight: 1.12, color: TEMA.testo, textAlign: "center", maxWidth: 1400, textShadow: "0 6px 30px rgba(0,0,0,0.7)", transform: `translateY(${(1 - attesa) * 14}px)` }}>{etichetta.charAt(0).toUpperCase() + etichetta.slice(1)}</div>
        </AbsoluteFill>
      )}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", transform: `scale(${z})`, opacity: ritardo > 0 ? interpolate(fv, [ritardo - 2, ritardo + 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1 }}>
        {/* anello di luce che si chiude all'arrivo */}
        <div style={{ position: "absolute", width: 760, height: 760, borderRadius: "50%", border: "1px solid rgba(212,162,76,0.25)", transform: `scale(${0.8 + 0.2 * p})`, opacity: 0.6 * (1 - arrivo * 0.5) }} />
        <div style={{ position: "absolute", width: 760, height: 760, borderRadius: "50%", background: `conic-gradient(rgba(247,220,151,0.55) ${p * 360}deg, transparent 0deg)`, WebkitMask: "radial-gradient(circle, transparent 378px, #000 379px, #000 381px, transparent 382px)", mask: "radial-gradient(circle, transparent 378px, #000 379px, #000 381px, transparent 382px)" }} />
        <div style={{ fontFamily: TEMA.fontTitolo, fontWeight: 900, fontSize: dimensione, letterSpacing: -4, fontVariantNumeric: "tabular-nums", lineHeight: 1, whiteSpace: "nowrap", transform: `scale(${1 + 0.04 * Math.sin(arrivo * Math.PI)})`, ...oro(f) }}>
          {grande}
        </div>
        {sfxParole && <div style={{ fontFamily: TEMA.fontTitolo, fontWeight: 700, fontSize: Math.round(dimensione * 0.34), lineHeight: 1.1, marginTop: 6, textAlign: "center", maxWidth: verticale ? 900 : 1500, opacity: arrivo, ...oro(f) }}>{suffisso.trim()}</div>}
        <div style={{ display: "flex", alignItems: "center", gap: 18, margin: "34px 0 26px" }}>
          <div style={{ width: 130 * e, height: 1, background: TEMA.accento }} />
          <div style={{ width: 7, height: 7, background: TEMA.accento, transform: `rotate(45deg) scale(${e})` }} />
          <div style={{ width: 130 * e, height: 1, background: TEMA.accento }} />
        </div>
        <div style={{ fontFamily: TEMA.fontTesto, fontWeight: 600, fontSize: verticale ? 42 : 32, letterSpacing: interpolate(e, [0, 1], [14, 7]), textTransform: "uppercase", color: TEMA.testo, opacity: e, textAlign: "center", padding: "0 80px", maxWidth: 1300 }}>
          {etichetta}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
