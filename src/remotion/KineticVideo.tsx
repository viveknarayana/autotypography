import React from "react";
import {
  AbsoluteFill,
  Audio,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
  Video,
} from "remotion";
import {
  emphasisOf,
  groupCaptions,
  isPowerWord,
  phraseSpans,
  powerWordKeys,
  spokenText,
  type Caption,
} from "@/lib/captions";
import { MIX_STYLES, type StyleId, type Word } from "@/lib/types";

export type KineticVideoProps = {
  words: Word[];
  styleId?: StyleId;
  mediaSrc?: string;
  mediaKind?: "video" | "audio";
};

const OverMedia = React.createContext(false);

function usePlate(color: string): string {
  return React.useContext(OverMedia) ? "transparent" : color;
}

const FONT = '"Arial Black", Arial, Helvetica, sans-serif';
const POWER = "#f5d90a";

function activeIndex(words: Word[], time: number): number {
  for (let i = 0; i < words.length; i++) {
    if (time >= words[i].start && time < words[i].end) return i;
  }
  if (words.length === 0 || time < words[0].start) return -1;
  let last = 0;
  for (let i = 0; i < words.length; i++) {
    if (words[i].start <= time) last = i;
  }
  return last;
}

function captionAt(captions: Caption[], time: number): Caption | null {
  if (captions.length === 0 || time < captions[0].start) return null;
  for (let i = captions.length - 1; i >= 0; i--) {
    if (captions[i].start <= time) return captions[i];
  }
  return null;
}

// Slow wind-up, fast hit, smooth settle. Keyframes stay at 0.17s, 0.3s, and 0.6s
// so 60fps is smoother without making the move last longer.
function beatProgress(localFrame: number, fps: number): number {
  const t = Math.max(0, localFrame);
  const slowEnd = fps * (5 / 30);
  const fastEnd = fps * (9 / 30);
  const settleEnd = fps * (18 / 30);
  if (t < slowEnd) {
    return interpolate(t, [0, slowEnd], [0, 0.16], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }
  if (t < fastEnd) {
    return interpolate(t, [slowEnd, fastEnd], [0.16, 1.16], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }
  return interpolate(t, [fastEnd, settleEnd], [1.16, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

function beatScale(localFrame: number, fps: number): number {
  const motion = beatProgress(localFrame, fps);
  if (motion <= 1) return 0.62 + 0.38 * motion;
  return 1 + (motion - 1) * 1.35;
}

const RISE_KEYS = [0, 0.2, 0.34, 0.48, 0.64];
const RISE_Y = [1280, -180, 84, -28, 0];

function riseY(seconds: number): number {
  return interpolate(seconds, RISE_KEYS, RISE_Y, {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

function verticalSmear(blur: number): string {
  if (blur < 1) return "none";
  const steps = 12;
  const parts: string[] = [];
  for (let i = 1; i <= steps; i++) {
    const dist = (blur * 2.2 * i) / steps;
    const alpha = (0.62 * (steps - i + 1)) / (steps + 2);
    parts.push(`0 ${dist.toFixed(1)}px 0 rgba(255,255,255,${alpha.toFixed(3)})`);
  }
  return parts.join(", ");
}

const Stack: React.FC<{ words: Word[] }> = ({ words }) => {
  const frame = useCurrentFrame();
  const plate = usePlate("#f7f7f8");
  const overStack = React.useContext(OverMedia);
  const { fps } = useVideoConfig();
  const time = frame / fps;
  const caption = captionAt(groupCaptions(words), time);
  const shown = caption?.words ?? [];
  const power = powerWordKeys(words);
  const spoken =
    shown.find((word) => time >= word.start && time < word.end) ??
    shown[shown.length - 1];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: plate,
        fontFamily: FONT,
        justifyContent: "center",
        alignItems: "center",
        overflow: "hidden",
        padding: "0 72px",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: caption?.solo ? 0 : 22,
        }}
      >
        {shown.map((word, i) => {
          const active = word === spoken;
          const local = frame - Math.floor(word.start * fps);
          const motion = beatProgress(Math.max(0, local), fps);
          const weight = emphasisOf(word.text);
          const scale = active ? beatScale(Math.max(0, local), fps) : 0.86;
          const lift = active
            ? interpolate(Math.min(motion, 1), [0, 1], [28, 0])
            : 0;
          return (
            <div
              key={`${word.text}-${i}`}
              style={{
                transform: `translateY(${lift}px) scale(${scale})`,
                fontSize: (caption?.solo ? 168 : 92) * weight,
                lineHeight: 0.95,
                letterSpacing: "-0.04em",
                color: isPowerWord(power, word)
                  ? overStack
                    ? POWER
                    : "#3c35e0"
                  : overStack
                    ? "#ffffff"
                    : active
                      ? "#3c35e0"
                      : "#1c1c22",
                opacity: active ? 1 : 0.45,
                whiteSpace: "nowrap",
              }}
            >
              {word.text}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

function popIn(localFrame: number, fps: number): number {
  const t = Math.max(0, localFrame) / fps;
  if (t >= 0.12) return 1;
  return interpolate(t, [0, 0.045, 0.12], [1, 1.04, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

const Hormozi: React.FC<{ words: Word[] }> = ({ words }) => {
  const frame = useCurrentFrame();
  const plate = usePlate("#0e0e10");
  const { fps } = useVideoConfig();
  const time = frame / fps;
  const phrase = captionAt(groupCaptions(words), time);
  const line = phrase?.words ?? [];
  const power = powerWordKeys(words);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: plate,
        fontFamily: FONT,
        justifyContent: "center",
        alignItems: "center",
        padding: "0 80px",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignItems: "center",
          gap: "22px 28px",
          textAlign: "center",
        }}
      >
        {line.map((word) => {
          const shown = time >= word.start;
          const local = frame - Math.floor(word.start * fps);
          return (
            <div
              key={`${word.text}-${word.start}`}
              style={{
                transform: `scale(${shown ? popIn(local, fps) : 1})`,
                fontSize: phrase?.solo ? 168 : 104,
                lineHeight: 1,
                letterSpacing: "-0.03em",
                textTransform: "uppercase",
                color: isPowerWord(power, word) ? POWER : "#ffffff",
                opacity: shown ? 1 : 0,
                WebkitTextStroke: "8px #0a0a0a",
                paintOrder: "stroke fill",
              }}
            >
              {word.text}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Karaoke: React.FC<{ words: Word[] }> = ({ words }) => {
  const frame = useCurrentFrame();
  const plate = usePlate("#0e0e10");
  const { fps } = useVideoConfig();
  const time = frame / fps;
  const phrase = captionAt(groupCaptions(words), time);
  const power = powerWordKeys(words);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: plate,
        fontFamily: FONT,
        justifyContent: "center",
        alignItems: "center",
        padding: "0 90px",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "18px 28px",
          textAlign: "center",
        }}
      >
        {phrase?.words.map((word, i) => {
          const local = frame - Math.floor(word.start * fps);
          const spoken = time >= word.start && time < word.end;
          const past = time >= word.end;
          const wipe = Math.min(1, Math.max(0.08, beatProgress(local, fps)));
          const color =
            spoken || past
              ? isPowerWord(power, word)
                ? POWER
                : "#ffffff"
              : "rgba(255,255,255,0.35)";
          const weight = emphasisOf(word.text);
          return (
            <span
              key={`${word.text}-${i}`}
              style={{
                position: "relative",
                display: "inline-block",
                fontSize: (phrase?.solo ? 140 : 68) * weight,
                lineHeight: 1.15,
                letterSpacing: "-0.03em",
                color,
                transform: spoken ? `scale(${beatScale(local, fps)})` : undefined,
              }}
            >
              {spoken ? (
                <span
                  style={{
                    position: "absolute",
                    left: -6,
                    right: -6,
                    bottom: "6%",
                    height: "18%",
                    background: "#f5d90a",
                    borderRadius: 4,
                    transform: `scaleX(${Math.max(wipe, 0.08)})`,
                    transformOrigin: "left center",
                  }}
                />
              ) : null}
              <span style={{ position: "relative" }}>{word.text}</span>
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Slam: React.FC<{ words: Word[] }> = ({ words }) => {
  const frame = useCurrentFrame();
  const plate = usePlate("#0e0e10");
  const { fps } = useVideoConfig();
  const index = activeIndex(words, frame / fps);
  const word = index >= 0 ? words[index] : words[0];
  const power = powerWordKeys(words);
  if (!word) return <AbsoluteFill style={{ backgroundColor: plate }} />;
  const local = frame - Math.floor(word.start * fps);
  const motion = beatProgress(local, fps);
  const weight = emphasisOf(word.text);
  const scale = beatScale(local, fps) * (weight > 1 ? 1.08 : 0.94);
  const rise = interpolate(Math.min(motion, 1), [0, 1], [64, 0]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: plate,
        fontFamily: FONT,
        justifyContent: "center",
        alignItems: "center",
        padding: "0 70px",
      }}
    >
      <div
        style={{
          transform: `translateY(${rise}px) scale(${scale})`,
          fontSize: 132 * weight,
          lineHeight: 0.9,
          letterSpacing: "-0.05em",
          color: isPowerWord(power, word) ? POWER : "#ffffff",
          textAlign: "center",
        }}
      >
        {word.text}
      </div>
    </AbsoluteFill>
  );
};

type Move =
  | "pop"
  | "rise"
  | "slide"
  | "drop"
  | "spin"
  | "blur"
  | "wipe"
  | "stretch"
  | "wave"
  | "slam";

function moveFor(text: string): Move {
  const name = text.toLowerCase();
  if (
    name === "pop" ||
    name === "rise" ||
    name === "slide" ||
    name === "drop" ||
    name === "spin" ||
    name === "blur" ||
    name === "wipe" ||
    name === "stretch" ||
    name === "wave" ||
    name === "slam"
  ) {
    return name;
  }
  return "pop";
}

function moveStyle(move: Move, local: number, fps: number): React.CSSProperties {
  const motion = beatProgress(local, fps);
  const settled = Math.min(Math.max(motion, 0), 1);
  const scale = beatScale(local, fps);

  if (move === "pop") {
    return { transform: `scale(${scale})`, opacity: settled };
  }
  if (move === "rise") {
    const seconds = Math.max(0, local) / fps;
    const y = riseY(seconds);
    const ahead = riseY(seconds + 1 / fps);
    const pxPerSecond = Math.abs(ahead - y) * fps;
    const blur = seconds >= 0.64 ? 0 : Math.min(72, pxPerSecond / 55);
    const stretch = 1 + blur / 70;
    return {
      transform: `translateY(${y}px) scaleY(${stretch})`,
      textShadow: verticalSmear(blur),
      filter: blur > 1 ? `blur(${Math.min(10, blur * 0.16)}px)` : "none",
      opacity: 1,
    };
  }
  if (move === "slide") {
    const x = interpolate(settled, [0, 1], [-160, 0]);
    return { transform: `translateX(${x}px)`, opacity: settled };
  }
  if (move === "drop") {
    const y = interpolate(motion, [0, 1, 1.16], [-120, 0, -10], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    return { transform: `translateY(${y}px)`, opacity: settled };
  }
  if (move === "spin") {
    const turn = interpolate(settled, [0, 1], [-16, 0]);
    return { transform: `rotate(${turn}deg) scale(${0.8 + 0.2 * settled})` };
  }
  if (move === "blur") {
    const blur = interpolate(settled, [0, 1], [18, 0]);
    return { filter: `blur(${blur}px)`, opacity: 0.35 + 0.65 * settled };
  }
  if (move === "wipe") {
    const reveal = interpolate(settled, [0, 1], [100, 0]);
    return { clipPath: `inset(0 ${reveal}% 0 0)` };
  }
  if (move === "stretch") {
    const x = interpolate(motion, [0, 0.7, 1, 1.16], [1.7, 1.15, 1, 1.08], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    const y = interpolate(motion, [0, 0.7, 1], [0.65, 0.9, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    return { transform: `scale(${x}, ${y})` };
  }
  if (move === "slam") {
    const slam = interpolate(motion, [0, 0.35, 1, 1.16], [1.7, 1.05, 1, 1.06], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    return { transform: `scale(${slam})`, opacity: Math.min(1, settled * 2) };
  }
  return { opacity: settled };
}

const WaveWord: React.FC<{ text: string; local: number; fps: number }> = ({
  text,
  local,
  fps,
}) => {
  const stagger = (fps / 30) * 2;
  return (
    <span>
      {text.split("").map((letter, i) => {
        const motion = beatProgress(local - i * stagger, fps);
        const settled = Math.min(Math.max(motion, 0), 1);
        const y = interpolate(settled, [0, 1], [36, 0]);
        return (
          <span
            key={`${letter}-${i}`}
            style={{
              display: "inline-block",
              transform: `translateY(${y}px)`,
              opacity: settled,
            }}
          >
            {letter}
          </span>
        );
      })}
    </span>
  );
};

const Demo: React.FC<{ words: Word[] }> = ({ words }) => {
  const frame = useCurrentFrame();
  const plate = usePlate("#0e0e10");
  const { fps } = useVideoConfig();
  const index = activeIndex(words, frame / fps);
  const safeIndex = index < 0 ? 0 : index;
  const word = words[safeIndex];
  if (!word) return <AbsoluteFill style={{ backgroundColor: plate }} />;
  const local = index < 0 ? Math.round(fps) : frame - Math.floor(word.start * fps);
  const move = moveFor(word.text);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: plate,
        color: "#ffffff",
        fontFamily: FONT,
        justifyContent: "center",
        alignItems: "center",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 120,
          left: 0,
          right: 0,
          textAlign: "center",
          fontSize: 28,
          letterSpacing: "0.28em",
          textTransform: "uppercase",
          color: "rgba(255,255,255,0.4)",
          fontFamily: "Arial, Helvetica, sans-serif",
          fontWeight: 700,
        }}
      >
        {String(safeIndex + 1).padStart(2, "0")} / {String(words.length).padStart(2, "0")}
      </div>
      <div
        style={{
          fontSize: move === "slam" ? 210 : 168,
          lineHeight: 0.9,
          letterSpacing: "-0.05em",
          textTransform: "uppercase",
          color: move === "slam" || move === "pop" ? "#f5d90a" : "#ffffff",
          ...(move === "wave" ? {} : moveStyle(move, local, fps)),
        }}
      >
        {move === "wave" ? (
          <WaveWord text={word.text} local={local} fps={fps} />
        ) : (
          word.text
        )}
      </div>
    </AbsoluteFill>
  );
};

const GLUE = new Set(["a", "an", "and", "as", "at", "but", "for", "in", "of", "on", "or", "the", "to"]);
const PILE_NUDGE = [0, 16, -14, 18, -12, 8];

function pileLines(words: Word[]): Word[][] {
  const lines: Word[][] = [];
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const next = words[i + 1];
    const token = spokenText(word.text);
    if (next && token.length <= 2 && GLUE.has(token)) {
      lines.push([word, next]);
      i += 1;
      continue;
    }
    lines.push([word]);
  }
  return lines;
}

function pileWindow(words: Word[], time: number): Word[] {
  const visible = words.filter((word) => word.start <= time + 0.04);
  const kept: Word[] = [];
  for (let i = visible.length - 1; i >= 0; i--) {
    const newer = visible[i + 1];
    if (newer && newer.start - visible[i].end > 0.55) break;
    kept.unshift(visible[i]);
    if (kept.length >= 7) break;
  }
  return kept;
}

const Pile: React.FC<{ words: Word[] }> = ({ words }) => {
  const frame = useCurrentFrame();
  const plate = usePlate("#000000");
  const overMedia = React.useContext(OverMedia);
  const { fps } = useVideoConfig();
  const time = frame / fps;
  const shown = pileWindow(words, time);
  const lines = pileLines(shown);
  const power = powerWordKeys(words);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: plate,
        fontFamily: FONT,
        justifyContent: "center",
        alignItems: "center",
        overflow: "hidden",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        {lines.map((line, index) => {
          const lead = line[line.length - 1];
          const local = frame - Math.floor(lead.start * fps);
          const arrive = interpolate(Math.max(0, local), [0, fps * 0.16], [36, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const nudge = PILE_NUDGE[index % PILE_NUDGE.length];
          return (
            <div
              key={`${lead.text}-${lead.start}`}
              style={{
                display: "flex",
                alignItems: "baseline",
                justifyContent: "center",
                gap: 22,
                marginTop: index === 0 ? 0 : 18,
                transform: `translate(${nudge}px, ${arrive}px)`,
              }}
            >
              {line.map((word) => {
                const glue = GLUE.has(spokenText(word.text));
                const active = time >= word.start && time < word.end;
                const size = glue ? 68 : spokenText(word.text).length <= 4 ? 108 : 96;
                return (
                  <span
                    key={`${word.text}-${word.start}`}
                    style={{
                      fontSize: size * (active ? 1.05 : 1),
                      lineHeight: 1,
                      letterSpacing: "-0.03em",
                      color: isPowerWord(power, word) ? POWER : "#ffffff",
                      opacity: active ? 1 : glue ? 0.55 : 0.9,
                      textShadow: overMedia ? "0 2px 0 #000, 0 8px 24px rgba(0,0,0,0.8)" : undefined,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {word.text}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

function styledWords(styleId: StyleId, words: Word[], time: number): { styleId: StyleId; words: Word[] } {
  if (styleId !== "mix") return { styleId, words };
  const spans = phraseSpans(words);
  if (spans.length === 0) return { styleId: "pile", words };
  let index = 0;
  for (let i = 0; i < spans.length; i++) {
    if (time >= spans[i].start) index = i;
  }
  return {
    styleId: MIX_STYLES[index % MIX_STYLES.length],
    words: spans[index].words,
  };
}

function StyleFrame({ styleId, words }: { styleId: StyleId; words: Word[] }) {
  if (styleId === "demo") return <Demo words={words} />;
  if (styleId === "pile") return <Pile words={words} />;
  if (styleId === "hormozi") return <Hormozi words={words} />;
  if (styleId === "karaoke") return <Karaoke words={words} />;
  if (styleId === "slam") return <Slam words={words} />;
  return <Stack words={words} />;
}

export const KineticVideo: React.FC<KineticVideoProps> = ({
  words,
  styleId = "stack",
  mediaSrc,
  mediaKind,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const overMedia = Boolean(mediaSrc && mediaKind === "video");
  const shown = styledWords(styleId, words, frame / fps);

  return (
    <OverMedia.Provider value={overMedia}>
      <AbsoluteFill style={{ backgroundColor: "#000" }}>
        {mediaSrc && mediaKind === "video" ? (
          <AbsoluteFill>
            <Video src={mediaSrc} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            <AbsoluteFill style={{ backgroundColor: "rgba(0,0,0,0.4)" }} />
          </AbsoluteFill>
        ) : null}
        {mediaSrc && mediaKind === "audio" ? <Audio src={mediaSrc} /> : null}
        <StyleFrame styleId={shown.styleId} words={shown.words} />
      </AbsoluteFill>
    </OverMedia.Provider>
  );
};
