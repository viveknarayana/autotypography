import React from "react";
import type { Word } from "@/lib/types";
import { WipeReveal } from "@/remotion/effects";
import { FONT, fitSize } from "@/remotion/fonts";
import { readable, Stage, useClock, useIsPower, useTheme } from "@/remotion/theme";
import { captionAt, useCaptions, wordKey } from "./shared";

// Each word is wiped on by a bar of color: the bar sweeps across, then pulls
// away to the right and leaves the word behind.
export const Reveal: React.FC<{ words: Word[] }> = ({ words }) => {
  const { time } = useClock();
  const { accent, overMedia } = useTheme();
  const isPower = useIsPower();
  const caption = captionAt(useCaptions(words), time);
  if (!caption) return null;

  return (
    <Stage>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
        {caption.words.map((word) => {
          const local = time - word.start;
          if (local < 0) return null;
          const power = isPower(word);
          return (
            <div
              key={wordKey(word)}
              style={{
                fontFamily: FONT.display,
                fontSize: fitSize(word.text, "display", 900, caption.solo ? 330 : 230),
                lineHeight: 0.98,
                textTransform: "uppercase",
                letterSpacing: "0.01em",
                whiteSpace: "nowrap",
                color: power ? accent : "#ffffff",
                textShadow: readable(overMedia),
              }}
            >
              <WipeReveal local={local} color={power ? "#ffffff" : accent}>
                {word.text}
              </WipeReveal>
            </div>
          );
        })}
      </div>
    </Stage>
  );
};
