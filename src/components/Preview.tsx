"use client";

import { Player } from "@remotion/player";
import { KineticVideo } from "@/remotion/KineticVideo";
import {
  FPS,
  HEIGHT,
  SAMPLE_WORDS,
  WIDTH,
  durationFromWords,
  toFrames,
  type StyleId,
} from "@/lib/types";

export default function Preview({ styleId }: { styleId: StyleId }) {
  return (
    <Player
      component={KineticVideo}
      inputProps={{ words: SAMPLE_WORDS, styleId }}
      durationInFrames={toFrames(durationFromWords(SAMPLE_WORDS))}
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
