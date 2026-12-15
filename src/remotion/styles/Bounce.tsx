import React from "react";
import type { Word } from "@/lib/types";
import { BounceLetters } from "@/remotion/effects";
import { FONT } from "@/remotion/fonts";
import { readable, Stage, useClock, useIsPower, useTheme } from "@/remotion/theme";
import { captionAt, useCaptions, wordKey } from "./shared";

// Playful: every letter drops in on its own spring, the word that matters in color.
export const Bounce: React.FC<{ words: Word[] }> = ({ words }) => {
  const { time, fps } = useClock();
  const { accent, overMedia } = useTheme();
  const isPower = useIsPower();
  const caption = captionAt(useCaptions(words), time);
  if (!caption) return null;
  const size = caption.solo ? 210 : caption.words.length <= 2 ? 176 : 144;

  return (
    <Stage>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "0 34px",
          maxWidth: 960,
          fontFamily: FONT.sans,
          fontWeight: 900,
          fontSize: size,
          lineHeight: 1.08,
          letterSpacing: "-0.05em",
        }}
      >
        {caption.words.map((word) => {
          const local = time - word.start;
          const power = isPower(word);
          return (
            <span
              key={wordKey(word)}
              style={{
                display: "inline-block",
                whiteSpace: "nowrap",
                color: power ? accent : "#ffffff",
                visibility: local >= 0 ? "visible" : "hidden",
                textShadow: readable(overMedia),
              }}
            >
              <BounceLetters text={word.text} local={Math.max(0, local)} fps={fps} />
            </span>
          );
        })}
      </div>
    </Stage>
  );
};
