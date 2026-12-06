"use client";

import { Player } from "@remotion/player";
import { KineticVideo } from "@/remotion/KineticVideo";
import {
  DEMO_WORDS,
  FPS,
  HEIGHT,
  PILE_WORDS,
  SAMPLE_WORDS,
  WIDTH,
  durationFromWords,
  toFrames,
  type MediaClip,
  type StyleId,
  type Word,
} from "@/lib/types";

export default function Preview({
  styleId,
  words,
  media,
}: {
  styleId: StyleId;
  words: Word[] | null;
  media: MediaClip | null;
}) {
  const spoken =
    words ??
    (styleId === "demo" ? DEMO_WORDS : styleId === "pile" ? PILE_WORDS : SAMPLE_WORDS);
  const seconds = Math.max(durationFromWords(spoken), media?.duration ?? 0);
  return (
    <Player
      key={`${styleId}-${media?.src ?? "plain"}-${spoken.length}-${spoken[0]?.start ?? 0}`}
      component={KineticVideo}
      inputProps={{
        words: spoken,
        styleId,
        mediaSrc: media?.src,
        mediaKind: media?.kind,
      }}
      durationInFrames={toFrames(seconds)}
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
