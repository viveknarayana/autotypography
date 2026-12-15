// Word-level effects. Each takes `local`: seconds since the word was spoken.
// Styles compose these; the demo reel shows them one by one.
import React from "react";
import { clamp, ease, hash, mix, progress, SPRING, springAt, wobble } from "@/remotion/motion";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=/<>?";

/** Letters scramble, then lock in left to right. */
export const DecodeText: React.FC<{ text: string; local: number; fps: number; speed?: number }> = ({
  text,
  local,
  fps,
  speed = 1,
}) => {
  const tick = Math.floor((local * fps) / 2);
  const seed = hash(text);
  return (
    <>
      {text.split("").map((letter, i) => {
        const settle = (0.06 + i * 0.035) / speed;
        const locked = local >= settle || /\s/.test(letter);
        const pick = Math.floor(hash(`${seed}:${i}:${tick}`) * GLYPHS.length);
        return (
          <span key={i} style={{ opacity: locked ? 1 : 0.75 }}>
            {locked ? letter : GLYPHS[pick]}
          </span>
        );
      })}
    </>
  );
};

/** Chromatic aberration: red and cyan ghosts that snap back into the white. */
export const RGBSplit: React.FC<{ children: React.ReactNode; amount: number; angle?: number }> = ({
  children,
  amount,
  angle = 0,
}) => {
  if (amount < 0.3) return <>{children}</>;
  const dx = Math.cos(angle) * amount;
  const dy = Math.sin(angle) * amount;
  const ghost: React.CSSProperties = {
    position: "absolute",
    inset: 0,
    mixBlendMode: "screen",
    pointerEvents: "none",
  };
  return (
    <span style={{ position: "relative", display: "inline-block" }}>
      <span style={{ ...ghost, color: "#ff2d55", transform: `translate(${-dx}px, ${-dy}px)` }}>
        {children}
      </span>
      <span style={{ ...ghost, color: "#21e6ff", transform: `translate(${dx}px, ${dy}px)` }}>
        {children}
      </span>
      <span style={{ position: "relative", mixBlendMode: "normal" }}>{children}</span>
    </span>
  );
};

/** Each letter drops in on its own spring with a little spin. */
export const BounceLetters: React.FC<{
  text: string;
  local: number;
  fps: number;
  stagger?: number;
  height?: number;
}> = ({ text, local, fps, stagger = 0.032, height = 160 }) => (
  <>
    {text.split("").map((letter, i) => {
      const t = local - i * stagger;
      const s = springAt(t, fps, SPRING.bouncy);
      const spin = (hash(`${text}${i}`) - 0.5) * 50;
      return (
        <span
          key={i}
          style={{
            display: "inline-block",
            whiteSpace: "pre",
            transform: `translateY(${(1 - s) * -height}px) rotate(${(1 - s) * spin}deg) scale(${mix(0.6, 1, clamp(s))})`,
            opacity: clamp(t * 14),
          }}
        >
          {letter}
        </span>
      );
    })}
  </>
);

/** A bar sweeps across, and the word is there when it leaves. */
export const WipeReveal: React.FC<{
  children: React.ReactNode;
  local: number;
  color: string;
  cover?: number;
  uncover?: number;
}> = ({ children, local, color, cover = 0.13, uncover = 0.16 }) => {
  const inP = progress(local, cover, ease.inOutCubic);
  const outP = progress(local, uncover, ease.outExpo, cover);
  const covering = local < cover;
  const shown = local >= cover * 0.9;
  const slide = mix(-0.08, 0, progress(local, 0.35, ease.outExpo, cover * 0.9));
  return (
    <span style={{ position: "relative", display: "inline-block" }}>
      <span
        style={{
          display: "inline-block",
          opacity: shown ? 1 : 0,
          transform: `translateX(${slide}em)`,
        }}
      >
        {children}
      </span>
      {outP < 1 ? (
        <span
          style={{
            position: "absolute",
            left: "-0.06em",
            right: "-0.06em",
            top: "4%",
            bottom: "2%",
            background: color,
            transformOrigin: covering ? "left center" : "right center",
            transform: `scaleX(${covering ? inP : 1 - outP})`,
          }}
        />
      ) : null}
    </span>
  );
};

/** Rises from behind an invisible line. */
export const MaskUp: React.FC<{
  children: React.ReactNode;
  local: number;
  duration?: number;
  from?: number;
}> = ({ children, local, duration = 0.5, from = 140 }) => {
  const p = progress(local, duration, ease.outExpo);
  return (
    <span
      style={{
        display: "inline-block",
        overflow: "hidden",
        verticalAlign: "bottom",
        // Room for ascenders, descenders and italic overhang, so the mask
        // only hides the word while it rises, never a settled glyph.
        padding: "0.16em 0.18em 0.3em",
        margin: "-0.16em -0.18em -0.3em",
      }}
    >
      <span
        style={{
          display: "inline-block",
          transform: `translateY(${mix(from, 0, p)}%) rotate(${mix(4, 0, p)}deg)`,
          transformOrigin: "left bottom",
        }}
      >
        {children}
      </span>
    </span>
  );
};

/** Wide tracking closes in while the word comes into focus. */
export function trackStyle(local: number, from = 0.6, to = 0.02, duration = 0.9): React.CSSProperties {
  const p = progress(local, duration, ease.outExpo);
  return {
    letterSpacing: `${mix(from, to, p)}em`,
    opacity: progress(local, 0.35, ease.outCubic),
    filter: `blur(${mix(12, 0, progress(local, 0.45, ease.outCubic))}px)`,
  };
}

/** Flips up around the x axis like a split-flap card. */
export function flipStyle(local: number, fps: number): React.CSSProperties {
  const s = springAt(local, fps, SPRING.snappy);
  return {
    transform: `perspective(900px) rotateX(${mix(-95, 0, s)}deg)`,
    transformOrigin: "50% 100%",
    opacity: clamp(local * 12),
  };
}

/** Tiny constant handheld drift, so held type never looks frozen. */
export function drift(time: number, seed: number, amount = 4): string {
  return `translate(${wobble(time, seed, 0.35) * amount}px, ${wobble(time, seed + 0.5, 0.3) * amount}px)`;
}
