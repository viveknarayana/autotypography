import React from "react";
import type { Word } from "@/lib/types";
import { drift, trackStyle } from "@/remotion/effects";
import { FONT, fitSize } from "@/remotion/fonts";
import { ease, mix, progress } from "@/remotion/motion";
import { readable, Stage, useClock, useIsPower, useTheme } from "@/remotion/theme";
import { captionAt, useCaptions, wordKey } from "./shared";

// Film-title type. Small tracked capitals breathe in out of a blur, and the
// word that matters arrives as a large italic serif on its own line.
export const Cinematic: React.FC<{ words: Word[] }> = ({ words }) => {
  const { time } = useClock();
  const { accent, overMedia } = useTheme();
  const isPower = useIsPower();
  const caption = captionAt(useCaptions(words), time);
  if (!caption) return null;
  const age = time - caption.start;
  const push = mix(1, 1.04, progress(age, 3, ease.outCubic));

  return (
    <Stage>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignItems: "baseline",
          columnGap: 30,
          rowGap: 8,
          maxWidth: 920,
          transform: `scale(${push}) ${drift(time, 0.3, 3)}`,
        }}
      >
        {caption.words.map((word) => {
          const local = time - word.start;
          const power = isPower(word);
          const shown = local >= 0;
          if (power) {
            return (
              <div
                key={wordKey(word)}
                style={{
                  flexBasis: "100%",
                  textAlign: "center",
                  fontFamily: FONT.serif,
                  fontStyle: "italic",
                  fontSize: fitSize(word.text, "serif", 900, 230),
                  lineHeight: 1,
                  color: accent,
                  textShadow: readable(overMedia),
                  ...(shown ? trackStyle(local, 0.35, -0.01, 1.1) : { opacity: 0 }),
                }}
              >
                {word.text}
              </div>
            );
          }
          return (
            <span
              key={wordKey(word)}
              style={{
                fontFamily: FONT.sans,
                fontWeight: 600,
                fontSize: 74,
                lineHeight: 1.4,
                textTransform: "uppercase",
                color: "#ffffff",
                textShadow: readable(overMedia, 1.5),
                ...(shown ? trackStyle(local, 0.7, 0.24, 0.9) : { opacity: 0, letterSpacing: "0.24em" }),
              }}
            >
              {word.text}
            </span>
          );
        })}
      </div>
    </Stage>
  );
};
