import React from "react";
import {
  AbsoluteFill,
  Audio,
  getRemotionEnvironment,
  OffthreadVideo,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { powerWordKeys, spokenText } from "@/lib/captions";
import { mixAt, mixPlan } from "@/lib/mix";
import type { Placement, StyleId, Word } from "@/lib/types";
import "@/remotion/fonts";
import { clamp, ease, mix, progress } from "@/remotion/motion";
import { PowerContext, ThemeContext, type Theme } from "@/remotion/theme";
import { Bounce } from "@/remotion/styles/Bounce";
import { Cinematic } from "@/remotion/styles/Cinematic";
import { Demo } from "@/remotion/styles/Demo";
import { Editorial } from "@/remotion/styles/Editorial";
import { Glitch } from "@/remotion/styles/Glitch";
import { Highlight } from "@/remotion/styles/Highlight";
import { Pile } from "@/remotion/styles/Pile";
import { Punch } from "@/remotion/styles/Punch";
import { Reveal } from "@/remotion/styles/Reveal";
import { Slam } from "@/remotion/styles/Slam";

export type KineticVideoProps = {
  words: Word[];
  styleId?: StyleId;
  mediaSrc?: string;
  mediaKind?: "video" | "audio";
  /** Length of the media in seconds, used by calculateMetadata for renders. */
  mediaDuration?: number;
  accent?: string;
  placement?: Placement;
  /** Seconds the type runs ahead of the audio. */
  lead?: number;
  /** Push in on the footage when a power word lands. */
  camera?: boolean;
};

const STYLE_COMPONENTS: Record<Exclude<StyleId, "mix">, React.FC<{ words: Word[] }>> = {
  pile: Pile,
  hormozi: Punch,
  karaoke: Highlight,
  stack: Editorial,
  slam: Slam,
  reveal: Reveal,
  cinematic: Cinematic,
  glitch: Glitch,
  bounce: Bounce,
  demo: Demo,
};

// In Studio and CLI renders, "/clip.mp4" lives in public/ and needs staticFile.
function resolveSrc(src: string): string {
  if (/^(https?:|blob:|data:)/.test(src)) return src;
  const env = getRemotionEnvironment();
  if ((env.isRendering || env.isStudio) && !env.isPlayer) return staticFile(src.replace(/^\//, ""));
  return src;
}

const GRAIN = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>",
)}")`;

/** How hard the camera is pushing in at `time`, from the latest power word. */
function punchAt(starts: number[], time: number): number {
  let latest = -1;
  for (const start of starts) {
    if (start <= time) latest = start;
    else break;
  }
  if (latest < 0) return 0;
  const t = time - latest;
  return progress(t, 0.07, ease.outCubic) * Math.exp(-Math.max(0, t - 0.07) * 2.6);
}

const Backdrop: React.FC<{
  mediaSrc?: string;
  mediaKind?: "video" | "audio";
  accent: string;
  punch: number;
  placement: Placement;
}> = ({ mediaSrc, mediaKind, accent, punch, placement }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const push = mix(1.0, 1.045, frame / Math.max(1, durationInFrames));
  if (mediaSrc && mediaKind === "video") {
    return (
      <AbsoluteFill>
        <AbsoluteFill style={{ transform: `scale(${push + punch * 0.06})` }}>
          <OffthreadVideo
            src={resolveSrc(mediaSrc)}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </AbsoluteFill>
        <AbsoluteFill
          style={{
            background:
              placement === "lower"
                ? "linear-gradient(180deg, rgba(0,0,0,0.05) 0%, rgba(0,0,0,0.1) 45%, rgba(0,0,0,0.62) 100%)"
                : "radial-gradient(120% 70% at 50% 50%, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.28) 60%, rgba(0,0,0,0.55) 100%)",
          }}
        />
      </AbsoluteFill>
    );
  }
  const breathe = 0.08 + punch * 0.16;
  const alpha = Math.round(clamp(breathe) * 255)
    .toString(16)
    .padStart(2, "0");
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(70% 45% at 50% 48%, ${accent}${alpha} 0%, transparent 70%), radial-gradient(140% 90% at 50% 30%, #17171c 0%, #0a0a0c 55%, #050506 100%)`,
      }}
    />
  );
};

export const KineticVideo: React.FC<KineticVideoProps> = ({
  words,
  styleId = "mix",
  mediaSrc,
  mediaKind,
  accent = "#FFD60A",
  placement = "center",
  lead = 0.03,
  camera = true,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const time = frame / fps + lead;
  const overMedia = Boolean(mediaSrc && mediaKind === "video");

  const power = React.useMemo(() => powerWordKeys(words), [words]);
  const powerStarts = React.useMemo(
    () =>
      words
        .filter((word) => power.has(`${word.start}:${spokenText(word.text)}`))
        .map((word) => word.start),
    [words, power],
  );
  const plan = React.useMemo(() => (styleId === "mix" ? mixPlan(words) : []), [styleId, words]);
  const theme = React.useMemo<Theme>(
    () => ({ accent, overMedia, placement, lead }),
    [accent, overMedia, placement, lead],
  );

  let active: { styleId: Exclude<StyleId, "mix">; words: Word[] } = {
    styleId: styleId === "mix" ? "pile" : styleId,
    words,
  };
  if (styleId === "mix") {
    const phrase = mixAt(plan, time);
    if (phrase) active = { styleId: phrase.styleId as Exclude<StyleId, "mix">, words: phrase.words };
  }
  const Style = STYLE_COMPONENTS[active.styleId];
  const punch = camera && styleId !== "demo" ? punchAt(powerStarts, time) : 0;

  return (
    <ThemeContext.Provider value={theme}>
      <PowerContext.Provider value={power}>
        <AbsoluteFill style={{ backgroundColor: "#050506", overflow: "hidden" }}>
          <Backdrop mediaSrc={mediaSrc} mediaKind={mediaKind} accent={accent} punch={punch} placement={placement} />
          {mediaSrc && mediaKind === "audio" ? <Audio src={resolveSrc(mediaSrc)} /> : null}
          <AbsoluteFill style={{ transform: `scale(${1 + punch * 0.025})` }}>
            <Style words={active.words} />
          </AbsoluteFill>
          <AbsoluteFill
            style={{
              backgroundImage: GRAIN,
              backgroundPosition: `${(frame * 53) % 240}px ${(frame * 97) % 240}px`,
              opacity: overMedia ? 0.05 : 0.08,
              mixBlendMode: "overlay",
              pointerEvents: "none",
            }}
          />
        </AbsoluteFill>
      </PowerContext.Provider>
    </ThemeContext.Provider>
  );
};
