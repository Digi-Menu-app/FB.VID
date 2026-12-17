import React from "react";
import { Composition, staticFile } from "remotion";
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
  </>
);
