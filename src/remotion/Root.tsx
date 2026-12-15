import React from "react";
import { Composition, type CalculateMetadataFunction } from "remotion";
import { KineticVideo, type KineticVideoProps } from "./KineticVideo";
import { DEMO_WORDS, FPS, HEIGHT, WIDTH, durationFromWords, toFrames } from "@/lib/types";
import { SPOKEN_MEDIA, SPOKEN_WORDS } from "@/lib/spoken";

// Length follows the props, so `remotion render --props=clip.json` fits any clip.
const fitToProps: CalculateMetadataFunction<KineticVideoProps> = ({ props }) => ({
  durationInFrames: toFrames(Math.max(durationFromWords(props.words), props.mediaDuration ?? 0)),
});

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="KineticVideo"
        component={KineticVideo}
        durationInFrames={toFrames(SPOKEN_MEDIA.duration)}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        calculateMetadata={fitToProps}
        defaultProps={{
          words: SPOKEN_WORDS,
          styleId: "mix",
          mediaSrc: SPOKEN_MEDIA.src,
          mediaKind: SPOKEN_MEDIA.kind,
          mediaDuration: SPOKEN_MEDIA.duration,
        }}
      />
      <Composition
        id="Demo"
        component={KineticVideo}
        durationInFrames={toFrames(durationFromWords(DEMO_WORDS))}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        calculateMetadata={fitToProps}
        defaultProps={{ words: DEMO_WORDS, styleId: "demo" }}
      />
    </>
  );
};
