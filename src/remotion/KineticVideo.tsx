import React from "react";
import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { StyleId, Word } from "@/lib/types";

export type KineticVideoProps = {
  words: Word[];
  styleId?: StyleId;
};

const LINE = 168;
const FONT = '"Arial Black", Arial, Helvetica, sans-serif';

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

type Phrase = {
  words: Word[];
  start: number;
  end: number;
};

function phrasesOf(words: Word[]): Phrase[] {
  const phrases: Phrase[] = [];
  let current: Word[] = [];

  const flush = () => {
    if (current.length === 0) return;
    phrases.push({
      words: current,
      start: current[0].start,
      end: current[current.length - 1].end,
    });
    current = [];
  };

  for (const word of words) {
    if (current.length === 0) {
      current = [word];
      continue;
    }
    const previous = current[current.length - 1];
    const gap = word.start - previous.end;
    const line = [...current, word].map((item) => item.text).join(" ");
    if (current.length >= 3 || gap > 0.4 || line.length > 22) {
      flush();
      current = [word];
      continue;
    }
    current.push(word);
  }
  flush();
  return phrases;
}

function phraseAt(phrases: Phrase[], time: number): Phrase | null {
  if (phrases.length === 0 || time < phrases[0].start) return null;
  for (let i = phrases.length - 1; i >= 0; i--) {
    if (phrases[i].start <= time) return phrases[i];
  }
  return null;
}

const FILLER = new Set([
  "a",
  "an",
  "and",
  "as",
  "at",
  "in",
  "into",
  "of",
  "on",
  "the",
  "then",
  "to",
]);

function emphasisOf(text: string): number {
  const word = text.toLowerCase().replace(/[^a-z]/g, "");
  if (FILLER.has(word)) return 0.68;
  if (word.length <= 4) return 1.34;
  return 1.05;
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
  const { fps } = useVideoConfig();
  const index = activeIndex(words, frame / fps);
  const safeIndex = index < 0 ? 0 : index;
  const startFrame =
    words.length > 0 ? Math.floor(words[safeIndex].start * fps) : 0;
  const localFrame = index < 0 ? Math.round(fps * 1.4) : frame - startFrame;
  const motion = beatProgress(localFrame, fps);
  const position = interpolate(
    motion,
    [0, 1],
    [Math.max(0, safeIndex - 1), safeIndex],
    { extrapolateRight: "clamp" },
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#f7f7f8",
        fontFamily: FONT,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          WebkitMaskImage:
            "linear-gradient(to bottom, transparent 0%, #000 16%, #000 84%, transparent 100%)",
          maskImage:
            "linear-gradient(to bottom, transparent 0%, #000 16%, #000 84%, transparent 100%)",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: "50%",
            transform: `translateY(${-(position * LINE + LINE / 2)}px)`,
          }}
        >
          {words.map((word, i) => {
            const distance = Math.abs(i - position);
            const opacity = interpolate(
              distance,
              [0, 0.65, 1.6, 2.6],
              [1, 0.55, 0.22, 0],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
            );
            const scale = interpolate(distance, [0, 1, 2.4], [1, 0.62, 0.5], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            const weight = emphasisOf(word.text);
            const entrance = i === safeIndex ? beatScale(localFrame, fps) : 1;
            const lift =
              i === safeIndex
                ? interpolate(Math.min(motion, 1), [0, 1], [36, 0])
                : 0;
            return (
              <div
                key={`${word.text}-${i}`}
                style={{
                  height: LINE,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "0 72px",
                }}
              >
                <div
                  style={{
                    transform: `translateY(${lift}px) scale(${scale * entrance})`,
                    opacity,
                    fontSize: 92 * weight,
                    lineHeight: 0.95,
                    letterSpacing: "-0.04em",
                    color: distance < 0.45 ? "#3c35e0" : "#1c1c22",
                    whiteSpace: "nowrap",
                  }}
                >
                  {word.text}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Hormozi: React.FC<{ words: Word[] }> = ({ words }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const time = frame / fps;
  const phrase = phraseAt(phrasesOf(words), time);
  const visible = phrase?.words.filter((word) => time >= word.start) ?? [];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0e0e10",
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
          gap: "8px 22px",
          textAlign: "center",
        }}
      >
        {visible.map((word, i) => {
          const spoken =
            phrase?.words.find((item) => time >= item.start && time < item.end) ??
            visible[visible.length - 1];
          const accent = word === spoken;
          const local = frame - Math.floor(word.start * fps);
          const weight = emphasisOf(word.text);
          return (
            <div
              key={`${word.text}-${i}`}
              style={{
                transform: `scale(${beatScale(local, fps)})`,
                fontSize: 78 * weight,
                lineHeight: 0.95,
                letterSpacing: "-0.03em",
                textTransform: "uppercase",
                color: accent ? "#f5d90a" : "#ffffff",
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
  const { fps } = useVideoConfig();
  const time = frame / fps;
  const phrase = phraseAt(phrasesOf(words), time);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0e0e10",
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
          gap: "10px 18px",
          textAlign: "center",
        }}
      >
        {phrase?.words.map((word, i) => {
          const local = frame - Math.floor(word.start * fps);
          const spoken = time >= word.start && time < word.end;
          const past = time >= word.end;
          const wipe = Math.min(1, Math.max(0.08, beatProgress(local, fps)));
          const color = spoken || past ? "#ffffff" : "rgba(255,255,255,0.35)";
          const weight = emphasisOf(word.text);
          return (
            <span
              key={`${word.text}-${i}`}
              style={{
                position: "relative",
                display: "inline-block",
                fontSize: 68 * weight,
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
  const { fps } = useVideoConfig();
  const index = activeIndex(words, frame / fps);
  const word = index >= 0 ? words[index] : words[0];
  if (!word) return <AbsoluteFill style={{ backgroundColor: "#0e0e10" }} />;
  const local = frame - Math.floor(word.start * fps);
  const motion = beatProgress(local, fps);
  const weight = emphasisOf(word.text);
  const scale = beatScale(local, fps) * (weight > 1 ? 1.08 : 0.94);
  const rise = interpolate(Math.min(motion, 1), [0, 1], [64, 0]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0e0e10",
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
          color: "#ffffff",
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
  const { fps } = useVideoConfig();
  const index = activeIndex(words, frame / fps);
  const safeIndex = index < 0 ? 0 : index;
  const word = words[safeIndex];
  if (!word) return <AbsoluteFill style={{ backgroundColor: "#0e0e10" }} />;
  const local = index < 0 ? Math.round(fps) : frame - Math.floor(word.start * fps);
  const move = moveFor(word.text);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0e0e10",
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

export const KineticVideo: React.FC<KineticVideoProps> = ({
  words,
  styleId = "stack",
}) => {
  if (styleId === "demo") return <Demo words={words} />;
  if (styleId === "hormozi") return <Hormozi words={words} />;
  if (styleId === "karaoke") return <Karaoke words={words} />;
  if (styleId === "slam") return <Slam words={words} />;
  return <Stack words={words} />;
};
