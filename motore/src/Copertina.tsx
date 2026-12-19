import React, { useEffect, useState } from "react";
import { AbsoluteFill, Img, continueRender, delayRender, staticFile } from "remotion";

// COPERTINE: miniature YouTube (1280x720) e post Instagram (1080x1350, anche caroselli).
// Regole da professionisti: 3-5 parole enormi e leggibili anche a 168 px, una parola-chiave evidenziata,
// persone vere scontornate grandi con contorno e luce, sfondo d'atmosfera scurito, angolo basso a destra libero (durata YouTube).

export type Soggetto = { src: string; lato: "sx" | "dx" | "centro"; scala?: number; bn?: boolean; specchia?: boolean };
export type Riga = { t: string; evidenzia?: boolean };
export type PropsCopertina = {
  formato: "yt" | "ig";
  sfondo?: string;
  soggetti: Soggetto[];
  righe: Riga[];
  sopra?: string;          // riga piccola sopra il titolo (es. "1963 · MARANELLO")
  sotto?: string;          // riga piccola sotto (solo Instagram, es. dato o invito)
  accento?: "oro" | "rosso" | "blu";
  vs?: boolean;            // due rivali: badge VS al centro
  testoLato?: "sx" | "dx" | "alto";
  numero?: string;         // slide carosello: "2/5"
  marchio?: boolean;       // firma del canale
};

const COLORI = { oro: "#FFC928", rosso: "#FF3B30", blu: "#2EA8FF" };

// carica i caratteri prima di scattare la foto (senza, la miniatura uscirebbe col carattere di riserva)
const FONT: [string, string][] = [["Anton", "fonts/anton.woff2"], ["Archivo Black", "fonts/archivo-black.woff2"], ["Inter", "fonts/inter-800.woff2"]];
const useCaratteri = () => {
  const [h] = useState(() => delayRender("caratteri"));
  useEffect(() => {
    Promise.all(FONT.map(async ([n, f]) => { const ff = new FontFace(n, `url(${staticFile(f)})`, { weight: n === "Inter" ? "800" : "400" }); await ff.load(); document.fonts.add(ff); }))
      .then(() => continueRender(h)).catch(() => continueRender(h));
  }, [h]);
};

// contorno pulito attorno al soggetto: 8 ombre nette + luce colorata + ombra portata
const contorno = (col: string, px: number) => [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]
  .map(([x, y]) => `drop-shadow(${(x * px).toFixed(1)}px ${(y * px).toFixed(1)}px 0 ${col})`).join(" ");

// dimensione del testo: ogni riga occupa la larghezza disponibile senza mai uscire (Anton ≈ 0,46 em per carattere)
const misura = (t: string, larghezza: number, max: number) => Math.min(max, larghezza / Math.max(4, t.length * 0.47));

export const Copertina: React.FC<PropsCopertina> = (p) => {
  useCaratteri();
  const yt = p.formato === "yt";
  const W = yt ? 1280 : 1080, H = yt ? 720 : 1350;
  const acc = COLORI[p.accento || "oro"];
  const soloTesto = !yt && p.soggetti.length === 0;
  // il testo non copre mai i soggetti: YouTube = colonna opposta alla persona (o in alto con due rivali); Instagram = sempre in alto
  const lato = p.testoLato || (p.vs || !yt ? "alto" : p.soggetti[0]?.lato === "sx" ? "dx" : "sx");
  // con due rivali ai lati il titolo sta al centro, stretto, per non coprire le facce
  const larghezzaTesto = lato === "alto" ? W * 0.9 : W * 0.5;
  const maxFont = yt ? (lato === "alto" ? 130 : 160) : 150;
  const righe = p.righe.slice(0, 3);
  // misure: prima ogni riga riempie la larghezza, poi tutto il blocco si riduce se è troppo alto per il suo spazio
  const grezze = righe.map((r) => misura(r.t, larghezzaTesto - (r.evidenzia ? 40 : 0), maxFont));
  const altezzaMax = soloTesto ? H * 0.5 : lato === "alto" ? H * (yt ? 0.42 : 0.4) : H * 0.8;
  const altezza = grezze.reduce((a, f) => a + f * 1.08, 0) + (p.sopra ? (yt ? 40 : 50) : 0) + (p.sotto && !soloTesto ? (yt ? 60 : 110) : 0);
  const riduci = Math.min(1, altezzaMax / altezza);
  const dimensioni = grezze.map((f) => f * riduci);

  const posSoggetto = (s: Soggetto, i: number): React.CSSProperties => {
    // i soggetti stanno nella loro metà (o terzo, con due rivali) e sotto la fascia del titolo
    const alt = H * (s.scala ?? (yt ? (p.vs ? 0.62 : 0.95) : p.sotto ? 0.52 : 0.6));
    const base: React.CSSProperties = { position: "absolute", bottom: yt ? -H * 0.01 : 0, height: alt, width: "auto", maxWidth: yt ? W * (p.vs ? 0.36 : 0.46) : W * (p.vs ? 0.5 : 0.92), objectFit: "contain", objectPosition: "bottom" };
    if (s.lato === "centro") return { ...base, left: "50%", transform: `translateX(-50%)${s.specchia ? " scaleX(-1)" : ""}` };
    const margine = yt ? (p.vs ? -W * 0.01 : W * 0.0) : -W * 0.03;
    return { ...base, [s.lato === "sx" ? "left" : "right"]: margine, transform: s.specchia ? "scaleX(-1)" : undefined };
  };

  return (
    <AbsoluteFill style={{ background: "#07080b", overflow: "hidden" }}>
      {/* sfondo: atmosfera, mai protagonista */}
      {p.sfondo && <Img src={staticFile(p.sfondo)} style={{ position: "absolute", inset: -40, width: W + 80, height: H + 80, objectFit: "cover", filter: soloTesto ? "brightness(0.8) saturate(1.2) contrast(1.1)" : "blur(3px) brightness(0.5) saturate(1.25) contrast(1.15)" }} />}
      {/* luce colorata dietro i soggetti e lato testo scuro per la leggibilità */}
      {p.soggetti.map((s, i) => (
        <AbsoluteFill key={"l" + i} style={{ background: `radial-gradient(circle at ${s.lato === "sx" ? "22%" : s.lato === "dx" ? "78%" : "50%"} ${yt ? "60%" : "72%"}, ${acc}55 0%, ${acc}18 28%, transparent 55%)` }} />
      ))}
      {soloTesto && <AbsoluteFill style={{ background: "linear-gradient(0deg, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.8) 38%, rgba(0,0,0,0.1) 70%, rgba(0,0,0,0.35) 100%)" }} />}
      <AbsoluteFill style={{ display: soloTesto ? "none" : undefined, background: lato === "alto"
        ? "linear-gradient(180deg, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.55) 32%, rgba(0,0,0,0) 58%)"
        : `linear-gradient(${lato === "sx" ? 90 : 270}deg, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.7) 34%, rgba(0,0,0,0) 62%)` }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.65) 100%)" }} />

      {/* soggetti scontornati */}
      {p.soggetti.map((s, i) => (
        <Img key={i} src={staticFile(s.src)} style={{ ...posSoggetto(s, i),
          filter: `${s.bn ? "grayscale(1) " : ""}contrast(1.12) saturate(1.15) brightness(1.06) ${contorno("#fff", yt ? 5 : 6)} drop-shadow(0 0 ${yt ? 26 : 32}px ${acc}aa) drop-shadow(${s.lato === "sx" ? 18 : -18}px 14px 34px rgba(0,0,0,0.85))` }} />
      ))}

      {p.vs && (
        <div style={{ position: "absolute", left: "50%", top: yt ? "84%" : "88%", transform: "translate(-50%,-50%) rotate(-6deg)", fontFamily: "Anton", fontSize: yt ? 118 : 150, color: acc, WebkitTextStroke: "8px #000", paintOrder: "stroke fill", textShadow: "0 10px 30px rgba(0,0,0,0.8)", letterSpacing: 2 }}>VS</div>
      )}

      {/* titolo */}
      <div style={{ position: "absolute", display: "flex", flexDirection: "column", gap: yt ? 6 : 10,
        alignItems: lato === "alto" ? "center" : "flex-start", textAlign: lato === "alto" ? "center" : "left",
        ...(soloTesto ? { left: 64, right: 64, bottom: 150, alignItems: "flex-start", textAlign: "left" } : lato === "alto" ? { left: (W - larghezzaTesto) / 2, width: larghezzaTesto, top: yt ? 26 : 70 } : { [lato === "sx" ? "left" : "right"]: yt ? 48 : 54, top: yt ? 0 : 70, bottom: yt ? 0 : undefined, justifyContent: "center", width: larghezzaTesto, alignItems: lato === "dx" ? "flex-end" : "flex-start", textAlign: lato === "dx" ? "right" : "left" }) }}>
        {p.sopra && <div style={{ fontFamily: "Inter", fontWeight: 800, fontSize: Math.min(yt ? 26 : 34, larghezzaTesto / (p.sopra.length * 0.95)), letterSpacing: 6, whiteSpace: "nowrap", color: acc, textTransform: "uppercase", textShadow: "0 2px 10px rgba(0,0,0,0.9)", marginBottom: 4 }}>{p.sopra}</div>}
        {righe.map((r, i) => {
          const fs = dimensioni[i];
          return r.evidenzia ? (
            <div key={i} style={{ fontFamily: "Anton", fontSize: fs, lineHeight: 1.02, color: "#0b0b0b", background: acc, padding: `${fs * 0.04}px ${fs * 0.14}px ${fs * 0.02}px`, transform: "rotate(-2deg)", textTransform: "uppercase", boxShadow: "0 12px 30px rgba(0,0,0,0.6)", whiteSpace: "nowrap" }}>{r.t}</div>
          ) : (
            <div key={i} style={{ fontFamily: "Anton", fontSize: fs, lineHeight: 1.0, color: "#fff", textTransform: "uppercase", WebkitTextStroke: `${Math.max(4, fs * 0.05)}px #000`, paintOrder: "stroke fill", textShadow: "0 8px 26px rgba(0,0,0,0.85)", whiteSpace: "nowrap" }}>{r.t}</div>
          );
        })}
        {p.sotto && <div style={{ fontFamily: "Inter", fontWeight: 800, fontSize: yt ? 26 : soloTesto ? 46 : 38, color: "#fff", textShadow: "0 2px 12px rgba(0,0,0,0.95)", marginTop: 10, maxWidth: larghezzaTesto, lineHeight: 1.25 }}>{p.sotto}</div>}
      </div>

      {p.numero && <div style={{ position: "absolute", right: 40, top: 40, fontFamily: "Inter", fontWeight: 800, fontSize: 30, color: "#fff", background: "rgba(0,0,0,0.55)", border: `2px solid ${acc}`, borderRadius: 40, padding: "8px 20px" }}>{p.numero}</div>}
      {p.marchio && soloTesto && <div style={{ position: "absolute", left: yt ? 34 : 54, bottom: yt ? 24 : 46, fontFamily: "Anton", fontSize: yt ? 26 : 34, letterSpacing: 2, color: "#fff", opacity: 0.92, textShadow: "0 2px 10px rgba(0,0,0,0.9)" }}>BOOM! <span style={{ color: acc }}>IL SUCCESSO</span></div>}
    </AbsoluteFill>
  );
};
