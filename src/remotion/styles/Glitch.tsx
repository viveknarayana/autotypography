import React from "react";
import type { Word } from "@/lib/types";
import { DecodeText, RGBSplit } from "@/remotion/effects";
import { FONT } from "@/remotion/fonts";
import { clamp, hash, wobble } from "@/remotion/motion";
import { readable, Stage, useClock, useIsPower, useTheme } from "@/remotion/theme";
import { captionAt, currentIndex, useCaptions, wordKey } from "./shared";

// Terminal type: words decode out of noise with a chromatic split that snaps
// shut. The active word keeps a faint flicker.
export const Glitch: React.FC<{ words: Word[] }> = ({ words }) => {
  const { time, fps } = useClock();
  const { accent, overMedia } = useTheme();
  const isPower = useIsPower();
  const caption = captionAt(useCaptions(words), time);
  if (!caption) return null;
  const current = currentIndex(caption.words, time);
  const size = caption.solo ? 176 : 128;

  return (
    <Stage>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "8px 36px",
          maxWidth: 960,
          fontFamily: FONT.mono,
          fontWeight: 800,
          fontSize: size,
          lineHeight: 1.08,
          letterSpacing: "-0.04em",
          textTransform: "uppercase",
        }}
      >
        {caption.words.map((word, i) => {
          const local = time - word.start;
          const power = isPower(word);
          const shown = local >= 0;
          const seed = hash(wordKey(word));
          const burst = shown ? 22 * Math.exp(-local * 14) : 0;
          const flicker = i === current ? 3 + 2 * Math.abs(wobble(time, seed, 6)) : 0;
          const skew = shown && local < 0.12 ? (seed - 0.5) * 30 * (1 - local / 0.12) : 0;
          const jump = shown && local < 0.1 ? (hash(`${seed}${Math.floor(local * fps)}`) - 0.5) * 40 : 0;
          return (
            <span
              key={wordKey(word)}
              style={{
                display: "inline-block",
                color: power ? accent : "#ffffff",
                opacity: shown ? clamp(0.4 + local * 12) : 0,
                transform: `translateX(${jump}px) skewX(${skew}deg)`,
                textShadow: readable(overMedia),
              }}
            >
              <RGBSplit amount={burst + flicker} angle={seed * 0.6}>
                {shown ? <DecodeText text={word.text} local={local} fps={fps} /> : word.text}
              </RGBSplit>
            </span>
          );
        })}
      </div>
    </Stage>
  );
};
