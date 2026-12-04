"use client";

import { Player } from "@remotion/player";
import { KineticVideo } from "@/remotion/KineticVideo";
import {
  DEMO_WORDS,
  FPS,
  HEIGHT,
  SAMPLE_WORDS,
  WIDTH,
  durationFromWords,
  toFrames,
  type StyleId,
} from "@/lib/types";

export default function Preview({ styleId }: { styleId: StyleId }) {
  const words = styleId === "demo" ? DEMO_WORDS : SAMPLE_WORDS;
  return (
    <Player
      key={styleId}
      component={KineticVideo}
      inputProps={{ words, styleId }}
      durationInFrames={toFrames(durationFromWords(words))}
      fps={FPS}
      compositionWidth={WIDTH}
      compositionHeight={HEIGHT}
      style={{ width: "100%", height: "100%" }}
      controls
      loop
      acknowledgeRemotionLicense
    />
  );
}
