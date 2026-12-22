import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, interpolate, useVideoConfig } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { FPS, TEMA } from "./tema";
import type { Scena, Video } from "./tipi";
import { Pellicola, Sottotitoli } from "./scene/comuni";
import { SfondoCtx } from "./scene/look";
import { Foto } from "./scene/Foto";
import { Capitolo, Citazione, Intro } from "./scene/Titoli";
import { Timeline } from "./scene/Timeline";
import { Mappa } from "./scene/Mappa";
import { Giornale, Numero } from "./scene/Giornale";
import { CHIUSURA, Chiusura, SIGLA, Sigla } from "./scene/Sigla";

export const DISSOLVENZA = 12; // frame di dissolvenza tra le scene

// frame in cui il narratore pronuncia il numero: la grafica non deve anticipare la voce
const momentoNumero = (s: Scena): number => {
  if (s.tipo !== "numero" || !s.parole?.length) return 0;
  const cifre = String(s.valore).replace(/\D/g, "");
  const p = s.parole.find((x) => { const d = x.w.replace(/\D/g, ""); return d.length > 0 && (d === cifre || d.startsWith(cifre) || cifre.startsWith(d)); });
  return p ? Math.round(p.t * FPS) : 0;
};

const Contenuto: React.FC<{ s: Scena }> = ({ s }) => {
  switch (s.tipo) {
    case "intro": return <Intro titolo={s.titolo} sottotitolo={s.sottotitolo} />;
    case "capitolo": return <Capitolo numero={s.numero} titolo={s.titolo} />;
    case "foto": return <Foto src={s.src} movimento={s.movimento} didascalia={s.didascalia} nome={s.nome} ruolo={s.ruolo} fuoco={s.fuoco} layout={s.layout} video={s.video} dettaglio={s.dettaglio} primoPiano={s.primoPiano} piano={s.piano} titolo={s.titolo_schermo} />;
    case "timeline": return <Timeline titolo={s.titolo} eventi={s.eventi} />;
    case "mappa": return <Mappa zona={s.zona} punti={s.punti} percorso={s.percorso} />;
    case "giornale": return <Giornale testata={s.testata} data={s.data} titolo={s.titolo} sottotitolo={s.sottotitolo} ricostruzione={s.ricostruzione} corpo={s.voce} />;
    case "numero": return <Numero valore={s.valore} prefisso={s.prefisso} suffisso={s.suffisso} etichetta={s.etichetta} separatore={s.separatore} dal={momentoNumero(s)} />;
    case "citazione": return <Citazione testo={s.testo} autore={s.autore} virgolette={s.virgolette} />;
  }
};

// Durata totale in frame (tiene conto delle dissolvenze che sovrappongono le scene)
// (con la sigla del canale all'inizio e la chiusura alla fine, solo nei video lunghi)
const conMarchio = (v: Video) => !!v.sigla && v.formato !== "verticale";
export const durataTotale = (v: Video, fps: number) =>
  v.scene.reduce((a, s) => a + Math.round(s.durata * fps), 0) - DISSOLVENZA * (v.scene.length - 1) + (conMarchio(v) ? SIGLA + CHIUSURA - 2 * DISSOLVENZA : 0);
// di quanto la storia parte dopo l'inizio del video (la sigla viene prima)
const anticipo = (v: Video) => (conMarchio(v) ? SIGLA - DISSOLVENZA : 0);

// Intervalli (in frame) in cui il narratore parla: lì la musica si abbassa
const parlato = (v: Video, fps: number) => {
  const r: [number, number][] = [];
  let t = anticipo(v);
  v.scene.forEach((s) => {
    if (s.audio) r.push([t, t + Math.round((s.durataAudio ?? s.durata - 0.8) * fps)]);
    t += Math.round(s.durata * fps) - DISSOLVENZA;
  });
  return r;
};
const RAMPA = 12, VOL_VOCE = 0.16, VOL_LIBERA = 0.42;
const volumeMusica = (g: number, intervalli: [number, number][]) => {
  let abbassa = 0;
  for (const [a, b] of intervalli) {
    if (g < a - RAMPA) break;
    abbassa = Math.max(abbassa, Math.min(1, Math.max(0, Math.min(g - (a - RAMPA), b + RAMPA - g) / RAMPA)));
    if (abbassa === 1) break;
  }
  return VOL_LIBERA + (VOL_VOCE - VOL_LIBERA) * abbassa;
};

export const Documentario: React.FC<{ video: Video }> = ({ video }) => {
  const { fps, durationInFrames } = useVideoConfig();
  const intervalli = React.useMemo(() => parlato(video, fps), [video, fps]);
  return (
    <AbsoluteFill style={{ backgroundColor: TEMA.sfondo }}>
      <TransitionSeries>
        {conMarchio(video) && (
          <>
            <TransitionSeries.Sequence durationInFrames={SIGLA}><Sigla /></TransitionSeries.Sequence>
            <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: DISSOLVENZA })} />
          </>
        )}
        {video.scene.map((s, i) => (
          <React.Fragment key={i}>
            <TransitionSeries.Sequence durationInFrames={Math.round(s.durata * fps)}>
              <SfondoCtx.Provider value={s.sfondo}><Contenuto s={s} /></SfondoCtx.Provider>
              <Sottotitoli voce={s.voce} parole={s.parole} durata={s.durata} />
              {s.audio && <Audio src={staticFile(s.audio)} />}
            </TransitionSeries.Sequence>
            {i < video.scene.length - 1 && (
              <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: DISSOLVENZA })} />
            )}
          </React.Fragment>
        ))}
        {conMarchio(video) && (
          <>
            <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: DISSOLVENZA })} />
            <TransitionSeries.Sequence durationInFrames={CHIUSURA}><Chiusura /></TransitionSeries.Sequence>
          </>
        )}
      </TransitionSeries>
      {video.musica && (
        <Audio
          src={staticFile(video.musica)}
          // musica bassa sotto la voce, sfuma in entrata e in uscita
          volume={(f) => interpolate(f, [0, 30, durationInFrames - 60, durationInFrames], [0, 0.14, 0.14, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
        />
      )}
      {(video.musiche || []).map((m, i, tutte) => {
        // la musica parte dopo la sigla; l'ultima traccia accompagna anche la chiusura
        const da = Math.round(m.da * fps) + anticipo(video);
        const lung = Math.max(1, Math.round((m.a - m.da) * fps) + (conMarchio(video) && i === tutte.length - 1 ? CHIUSURA - DISSOLVENZA : 0));
        return (
          <Sequence key={i} from={da} durationInFrames={lung}>
            <Audio src={staticFile(m.src)} loop
              volume={(f) => volumeMusica(da + f, intervalli) * interpolate(f, [0, 45, lung - 60, lung], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
          </Sequence>
        );
      })}
      {video.gancio && <Gancio testo={video.gancio} />}
      <Pellicola />
    </AbsoluteFill>
  );
};

// Short/Reel: il gancio resta fisso in alto (come nei reel), così chi scorre capisce subito di cosa si parla
const Gancio: React.FC<{ testo: string }> = ({ testo }) => {
  const lungo = testo.length > 70;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 720, background: "linear-gradient(180deg, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.55) 55%, rgba(0,0,0,0) 100%)" }} />
      <div style={{ position: "absolute", top: 190, left: 70, right: 70, textAlign: "center" }}>
          <div style={{ display: "inline-block", width: 90, height: 4, background: TEMA.accento, marginBottom: 26, boxShadow: `0 0 14px ${TEMA.accento}` }} />
          <div style={{ fontFamily: TEMA.fontTitolo, fontWeight: 900, fontSize: lungo ? 66 : 78, lineHeight: 1.12, color: TEMA.testo, textShadow: "0 6px 28px rgba(0,0,0,0.85)" }}>{testo}</div>
      </div>
    </AbsoluteFill>
  );
};
