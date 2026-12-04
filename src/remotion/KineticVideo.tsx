import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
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

function popScale(frame: number, start: number, fps: number): number {
  const local = frame - Math.floor(start * fps);
  const pop = spring({
    frame: Math.max(0, local),
    fps,
    config: { damping: 11, stiffness: 220, mass: 0.4 },
  });
  return interpolate(pop, [0, 1], [0.8, 1]);
}

const Stack: React.FC<{ words: Word[] }> = ({ words }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const index = activeIndex(words, frame / fps);
  const safeIndex = index < 0 ? 0 : index;
  const startFrame =
    words.length > 0 ? Math.floor(words[safeIndex].start * fps) : 0;
  const localFrame = index < 0 ? 40 : frame - startFrame;
  const shift = spring({
    frame: Math.max(0, localFrame),
    fps,
    config: { damping: 16, stiffness: 170, mass: 0.45 },
  });
  const position = interpolate(
    shift,
    [0, 1],
    [Math.max(0, safeIndex - 1), safeIndex],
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
                    transform: `scale(${scale})`,
                    opacity,
                    fontSize: 104,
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
          return (
            <div
              key={`${word.text}-${i}`}
              style={{
                transform: `scale(${popScale(frame, word.start, fps)})`,
                fontSize: 92,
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
          const duration = Math.max(
            1,
            Math.round((word.end - word.start) * fps),
          );
          const spoken = time >= word.start && time < word.end;
          const past = time >= word.end;
          const wipe = interpolate(local, [0, duration], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const color = spoken || past ? "#ffffff" : "rgba(255,255,255,0.35)";
          return (
            <span
              key={`${word.text}-${i}`}
              style={{
                position: "relative",
                display: "inline-block",
                fontSize: 78,
                lineHeight: 1.15,
                letterSpacing: "-0.03em",
                color,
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
  const scale = popScale(frame, word.start, fps);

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
          transform: `scale(${scale})`,
          fontSize: 168,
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

export const KineticVideo: React.FC<KineticVideoProps> = ({
  words,
  styleId = "stack",
}) => {
  if (styleId === "hormozi") return <Hormozi words={words} />;
  if (styleId === "karaoke") return <Karaoke words={words} />;
  if (styleId === "slam") return <Slam words={words} />;
  return <Stack words={words} />;
};
