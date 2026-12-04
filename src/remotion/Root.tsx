import React from "react";
import { Composition } from "remotion";
import { KineticVideo } from "./KineticVideo";
import {
  FPS,
  HEIGHT,
  SAMPLE_WORDS,
  WIDTH,
  durationFromWords,
  toFrames,
} from "@/lib/types";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="KineticVideo"
      component={KineticVideo}
      durationInFrames={toFrames(durationFromWords(SAMPLE_WORDS))}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      defaultProps={{ words: SAMPLE_WORDS, styleId: "stack" }}
    />
  );
};
