import React from "react";
import { interpolate } from "remotion";
import type { Word } from "@/lib/types";
import { BounceLetters, DecodeText, flipStyle, MaskUp, RGBSplit, trackStyle, WipeReveal } from "@/remotion/effects";
import { FONT, fitSize } from "@/remotion/fonts";
import { clamp, ease, mix, progress, shake, SPRING, springAt } from "@/remotion/motion";
import { Stage, useClock, useTheme } from "@/remotion/theme";
import { currentIndex } from "./shared";

// Slow wind-up, fast hit, smooth settle: keyframes at 0.17s, 0.3s and 0.6s.
function beat(seconds: number): number {
  const t = Math.max(0, seconds);
  return interpolate(t, [0, 1 / 6, 0.3, 0.6], [0, 0.16, 1.16, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

const RISE_KEYS = [0, 0.2, 0.34, 0.48, 0.64];
const RISE_Y = [1280, -180, 84, -28, 0];

function riseY(seconds: number): number {
  return interpolate(seconds, RISE_KEYS, RISE_Y, { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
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

const MOVES = [
  "pop", "rise", "slide", "drop", "spin", "blur", "wipe", "stretch", "wave", "slam",
  "decode", "split", "bounce", "mask", "track", "flip",
] as const;
type Move = (typeof MOVES)[number];

function moveFor(text: string): Move {
  const name = text.toLowerCase() as Move;
  return MOVES.includes(name) ? name : "pop";
}

function moveStyle(move: Move, t: number, fps: number): React.CSSProperties {
  const motion = beat(t);
  const settled = clamp(motion);
  switch (move) {
    case "pop": {
      const s = springAt(t, fps, SPRING.bouncy);
      return { transform: `scale(${mix(0.3, 1, s)})`, opacity: clamp(t * 12) };
    }
    case "rise": {
      const y = riseY(t);
      const speed = Math.abs(riseY(t + 1 / fps) - y) * fps;
      const blur = t >= 0.64 ? 0 : Math.min(72, speed / 55);
      return {
        transform: `translateY(${y}px) scaleY(${1 + blur / 70})`,
        textShadow: verticalSmear(blur),
        filter: blur > 1 ? `blur(${Math.min(10, blur * 0.16)}px)` : undefined,
      };
    }
    case "slide": {
      const p = progress(t, 0.5, ease.outExpo);
      return { transform: `translateX(${mix(-420, 0, p)}px) skewX(${mix(-18, 0, p)}deg)`, opacity: clamp(t * 8) };
    }
    case "drop": {
      const s = springAt(t, fps, SPRING.bouncy);
      return { transform: `translateY(${mix(-700, 0, s)}px)` };
    }
    case "spin": {
      const s = springAt(t, fps, SPRING.snappy);
      return { transform: `rotate(${mix(-200, 0, s)}deg) scale(${mix(0.2, 1, s)})`, opacity: clamp(t * 10) };
    }
    case "blur": {
      const p = progress(t, 0.6, ease.outCubic);
      return { filter: `blur(${mix(28, 0, p)}px)`, opacity: p, transform: `scale(${mix(1.25, 1, p)})` };
    }
    case "wipe": {
      const p = progress(t, 0.45, ease.inOutCubic);
      return { clipPath: `inset(0 ${mix(100, 0, p)}% 0 0)` };
    }
    case "stretch": {
      const x = interpolate(motion, [0, 0.7, 1, 1.16], [1.7, 1.15, 1, 1.08], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      const y = interpolate(motion, [0, 0.7, 1], [0.65, 0.9, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      return { transform: `scale(${x}, ${y})`, opacity: clamp(t * 10) };
    }
    case "slam": {
      const s = springAt(t, fps, SPRING.hard);
      const jolt = shake(t, 30, 0.4);
      return {
        transform: `translate(${jolt.x}px, ${jolt.y}px) scale(${mix(2.4, 1, s)})`,
        filter: `blur(${mix(14, 0, progress(t, 0.08))}px)`,
        opacity: clamp(t * 30),
      };
    }
    case "flip":
      return flipStyle(t, fps);
    case "track":
      return trackStyle(t, 0.8, 0, 0.8);
    default:
      return { opacity: settled };
  }
}

const WaveWord: React.FC<{ text: string; t: number }> = ({ text, t }) => (
  <span>
    {text.split("").map((letter, i) => {
      const local = t - i * 0.07;
      const p = progress(local, 0.45, ease.outBack);
      const loop = Math.sin((t - i * 0.12) * 7) * 14 * clamp(t - 0.4);
      return (
        <span
          key={i}
          style={{
            display: "inline-block",
            transform: `translateY(${mix(80, 0, p) + loop}px)`,
            opacity: clamp(local * 8),
          }}
        >
          {letter}
        </span>
      );
    })}
  </span>
);

export const Demo: React.FC<{ words: Word[] }> = ({ words }) => {
  const { time, fps } = useClock();
  const { accent } = useTheme();
  const index = Math.max(0, currentIndex(words, time));
  const word = words[index];
  if (!word) return null;
  const t = Math.max(0, time - word.start);
  const move = moveFor(word.text);
  const text = word.text.toUpperCase();

  let body: React.ReactNode = text;
  if (move === "wave") body = <WaveWord text={text} t={t} />;
  if (move === "decode") body = <DecodeText text={text} local={t} fps={fps} speed={0.7} />;
  if (move === "split") body = <RGBSplit amount={30 * Math.exp(-t * 5) + 2}>{text}</RGBSplit>;
  if (move === "bounce") body = <BounceLetters text={text} local={t} fps={fps} stagger={0.05} height={420} />;
  if (move === "mask") body = <MaskUp local={t} duration={0.7}>{text}</MaskUp>;
  if (move === "wipe" && t > 0) body = <WipeReveal local={t} color={accent} cover={0.18} uncover={0.24}>{text}</WipeReveal>;

  const hero = move === "slam" || move === "pop" || move === "bounce";
  return (
    <>
      <div
        style={{
          position: "absolute",
          top: 150,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          gap: 18,
          fontFamily: FONT.mono,
          fontWeight: 700,
          fontSize: 26,
          letterSpacing: "0.3em",
          color: "rgba(255,255,255,0.45)",
        }}
      >
        <span style={{ color: accent }}>{String(index + 1).padStart(2, "0")}</span>
        <span>/ {String(words.length).padStart(2, "0")}</span>
      </div>
      <div
        style={{
          position: "absolute",
          bottom: 190,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          gap: 10,
        }}
      >
        {words.map((w, i) => (
          <div
            key={i}
            style={{
              width: i === index ? 46 : 10,
              height: 10,
              borderRadius: 5,
              background: i === index ? accent : "rgba(255,255,255,0.25)",
            }}
          />
        ))}
      </div>
      <Stage style={{ overflow: "hidden" }}>
        <div
          style={{
            fontFamily: move === "decode" || move === "split" ? FONT.mono : FONT.display,
            fontWeight: move === "decode" || move === "split" ? 800 : 400,
            fontSize: fitSize(text, move === "decode" || move === "split" ? "mono" : "display", 900, hero ? 300 : 250),
            lineHeight: 0.95,
            whiteSpace: "nowrap",
            color: hero ? accent : "#ffffff",
            ...(move === "wipe" || move === "wave" || move === "decode" || move === "split" || move === "bounce" || move === "mask"
              ? {}
              : moveStyle(move, t, fps)),
          }}
        >
          {body}
        </div>
      </Stage>
    </>
  );
};
