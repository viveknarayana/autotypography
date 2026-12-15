"use client";

import { Player, type PlayerRef } from "@remotion/player";
import { KineticVideo, type KineticVideoProps } from "@/remotion/KineticVideo";
import { DEMO_WORDS, FPS, HEIGHT, WIDTH, durationFromWords, toFrames } from "@/lib/types";

export default function Preview({
  props,
  mediaDuration,
  playerRef,
}: {
  props: KineticVideoProps;
  mediaDuration: number;
  playerRef?: React.Ref<PlayerRef>;
}) {
  const words = props.styleId === "demo" ? DEMO_WORDS : props.words;
  const media = props.styleId === "demo" ? {} : { mediaSrc: props.mediaSrc, mediaKind: props.mediaKind };
  const seconds = Math.max(durationFromWords(words), props.styleId === "demo" ? 0 : mediaDuration);
  return (
    <Player
      ref={playerRef}
      key={`${props.mediaSrc ?? "plain"}-${props.styleId === "demo"}`}
      component={KineticVideo}
      inputProps={{ ...props, ...media, words }}
      durationInFrames={toFrames(seconds)}
      fps={FPS}
      compositionWidth={WIDTH}
      compositionHeight={HEIGHT}
      style={{ width: "100%", height: "100%" }}
      controls
      loop
      clickToPlay
      spaceKeyToPlayOrPause
      acknowledgeRemotionLicense
    />
  );
}
