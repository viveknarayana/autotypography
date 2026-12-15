import React from "react";
import { isFiller } from "@/lib/captions";
import type { Word } from "@/lib/types";
import { MaskUp } from "@/remotion/effects";
import { FONT, fitSize } from "@/remotion/fonts";
import { readable, Stage, useClock, useIsPower, useTheme } from "@/remotion/theme";
import { captionAt, useCaptions, wordKey } from "./shared";

// Magazine type: each word rises out of a mask onto its own line. Small words
// stay small, and the word that matters switches to an italic serif.
export const Editorial: React.FC<{ words: Word[] }> = ({ words }) => {
  const { time } = useClock();
  const { accent, overMedia } = useTheme();
  const isPower = useIsPower();
  const caption = captionAt(useCaptions(words), time);
  if (!caption) return null;

  return (
    <Stage>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        {caption.words.map((word) => {
          const local = time - word.start;
          if (local < 0) return null;
          const power = isPower(word);
          const filler = isFiller(word.text) && !power;
          const style: React.CSSProperties = power
            ? {
                fontFamily: FONT.serif,
                fontStyle: "italic",
                fontSize: fitSize(word.text, "serif", 900, caption.solo ? 320 : 250),
                lineHeight: 0.9,
                letterSpacing: "-0.02em",
                color: accent,
              }
            : filler
              ? {
                  fontFamily: FONT.sans,
                  fontWeight: 700,
                  fontSize: 88,
                  lineHeight: 1.15,
                  letterSpacing: "-0.01em",
                  color: "rgba(255,255,255,0.82)",
                }
              : {
                  fontFamily: FONT.sans,
                  fontWeight: 900,
                  fontSize: fitSize(word.text, "sans", 900, caption.solo ? 300 : 190),
                  lineHeight: 0.98,
                  letterSpacing: "-0.055em",
                  color: "#ffffff",
                };
          return (
            <div key={wordKey(word)} style={{ ...style, textShadow: readable(overMedia), whiteSpace: "nowrap" }}>
              <MaskUp local={local} duration={power ? 0.7 : 0.5}>
                {word.text}
              </MaskUp>
            </div>
          );
        })}
      </div>
    </Stage>
  );
};
