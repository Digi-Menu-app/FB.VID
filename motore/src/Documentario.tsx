import React from "react";
import { AbsoluteFill, Audio, staticFile, interpolate, useVideoConfig } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { TEMA } from "./tema";
import type { Scena, Video } from "./tipi";
import { Pellicola, Sottotitoli } from "./scene/comuni";
import { Foto } from "./scene/Foto";
import { Capitolo, Citazione, Intro } from "./scene/Titoli";
import { Timeline } from "./scene/Timeline";
import { Mappa } from "./scene/Mappa";
import { Giornale, Numero } from "./scene/Giornale";

export const DISSOLVENZA = 12; // frame di dissolvenza tra le scene

const Contenuto: React.FC<{ s: Scena }> = ({ s }) => {
  switch (s.tipo) {
    case "intro": return <Intro titolo={s.titolo} sottotitolo={s.sottotitolo} />;
    case "capitolo": return <Capitolo numero={s.numero} titolo={s.titolo} />;
    case "foto": return <Foto src={s.src} movimento={s.movimento} didascalia={s.didascalia} nome={s.nome} ruolo={s.ruolo} fuoco={s.fuoco} layout={s.layout} />;
    case "timeline": return <Timeline titolo={s.titolo} eventi={s.eventi} />;
    case "mappa": return <Mappa zona={s.zona} punti={s.punti} percorso={s.percorso} />;
    case "giornale": return <Giornale testata={s.testata} data={s.data} titolo={s.titolo} sottotitolo={s.sottotitolo} ricostruzione={s.ricostruzione} />;
    case "numero": return <Numero valore={s.valore} prefisso={s.prefisso} suffisso={s.suffisso} etichetta={s.etichetta} separatore={s.separatore} />;
    case "citazione": return <Citazione testo={s.testo} autore={s.autore} />;
  }
};

// Durata totale in frame (tiene conto delle dissolvenze che sovrappongono le scene)
export const durataTotale = (v: Video, fps: number) =>
  v.scene.reduce((a, s) => a + Math.round(s.durata * fps), 0) - DISSOLVENZA * (v.scene.length - 1);

export const Documentario: React.FC<{ video: Video }> = ({ video }) => {
  const { fps, durationInFrames } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: TEMA.sfondo }}>
      <TransitionSeries>
        {video.scene.map((s, i) => (
          <React.Fragment key={i}>
            <TransitionSeries.Sequence durationInFrames={Math.round(s.durata * fps)}>
              <Contenuto s={s} />
              <Sottotitoli voce={s.voce} parole={s.parole} durata={s.durata} />
              {s.audio && <Audio src={staticFile(s.audio)} />}
            </TransitionSeries.Sequence>
            {i < video.scene.length - 1 && (
              <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: DISSOLVENZA })} />
            )}
          </React.Fragment>
        ))}
      </TransitionSeries>
      {video.musica && (
        <Audio
          src={staticFile(video.musica)}
          // musica bassa sotto la voce, sfuma in entrata e in uscita
          volume={(f) => interpolate(f, [0, 30, durationInFrames - 60, durationInFrames], [0, 0.14, 0.14, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
        />
      )}
      <Pellicola />
    </AbsoluteFill>
  );
};
