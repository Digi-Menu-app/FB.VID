import React from "react";
import { Composition, Still, staticFile } from "remotion";
import { Copertina, type PropsCopertina } from "./Copertina";
import { Documentario, durataTotale } from "./Documentario";
import { FPS } from "./tema";
import type { Video } from "./tipi";

// Il video da montare arriva da public/video.json (scritto dall'agente Regista)
// oppure da --props in fase di render.
const carica = async (props: { video?: Video }, file: string) => {
  const video: Video = props.video ?? (await (await fetch(staticFile(file))).json());
  return { video };
};

export const Root: React.FC = () => (
  <>
    <Composition
      id="Documentario"
      component={Documentario}
      fps={FPS}
      width={1920}
      height={1080}
      durationInFrames={300}
      defaultProps={{} as { video: Video }}
      calculateMetadata={async ({ props }) => {
        const { video } = await carica(props, "video.json");
        return { props: { video }, durationInFrames: durataTotale(video, FPS) };
      }}
    />
    <Composition
      id="Short"
      component={Documentario}
      fps={FPS}
      width={1080}
      height={1920}
      durationInFrames={300}
      defaultProps={{} as { video: Video }}
      calculateMetadata={async ({ props }) => {
        const { video } = await carica(props, "short.json");
        return { props: { video }, durationInFrames: durataTotale(video, FPS) };
      }}
    />
    <Still id="CopertinaYT" component={Copertina} width={1280} height={720} defaultProps={{ formato: "yt", soggetti: [], righe: [{ t: "Titolo" }] } as PropsCopertina} />
    <Still id="CopertinaIG" component={Copertina} width={1080} height={1350} defaultProps={{ formato: "ig", soggetti: [], righe: [{ t: "Titolo" }] } as PropsCopertina} />
  </>
);
