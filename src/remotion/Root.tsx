import React from "react";
import { Composition } from "remotion";
import { KineticVideo } from "./KineticVideo";
import {
  FPS,
  HEIGHT,
  DEMO_WORDS,
  WIDTH,
  durationFromWords,
  toFrames,
} from "@/lib/types";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="KineticVideo"
      component={KineticVideo}
      durationInFrames={toFrames(durationFromWords(DEMO_WORDS))}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      defaultProps={{ words: DEMO_WORDS, styleId: "demo" }}
    />
  );
};
