import React from "react";
import type { Word } from "@/lib/types";
import { FONT } from "@/remotion/fonts";
import { ease, hash, mix, progress } from "@/remotion/motion";
import { INK, readable, Stage, useClock, useIsPower, useTheme } from "@/remotion/theme";
import { captionAt, currentIndex, useCaptions, wordKey } from "./shared";

// The whole line is set, and a box glides from word to word as each is said:
// it grows in from the left on a word and collapses to the right as the next
// one starts, which reads as one box traveling.
export const Highlight: React.FC<{ words: Word[] }> = ({ words }) => {
  const { time } = useClock();
  const { accent, overMedia } = useTheme();
  const isPower = useIsPower();
  const caption = captionAt(useCaptions(words), time);
  if (!caption) return null;
  const line = caption.words;
  const current = currentIndex(line, time);
  const enter = progress(time - caption.start, 0.28, ease.outExpo);
  const size = caption.solo ? 176 : line.length <= 2 ? 160 : 136;

  return (
    <Stage>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "10px 34px",
          maxWidth: 980,
          transform: `translateY(${mix(40, 0, enter)}px)`,
          opacity: enter,
        }}
      >
        {line.map((word, i) => {
          const said = i <= current;
          const next = line[i + 1];
          const growIn = progress(time - word.start, 0.16, ease.outExpo);
          const collapse =
            i < current && next ? progress(time - next.start, 0.14, ease.outExpo) : 0;
          const showBox = i === current || (i < current && collapse < 1);
          const scale = i === current ? growIn : 1 - collapse;
          const origin = i === current ? "left center" : "right center";
          const tilt = (hash(wordKey(word)) - 0.5) * 4;
          return (
            <span
              key={wordKey(word)}
              style={{
                position: "relative",
                display: "inline-block",
                fontFamily: FONT.sans,
                fontWeight: 800,
                fontSize: size,
                lineHeight: 1.12,
                letterSpacing: "-0.045em",
                padding: "0 0.06em",
              }}
            >
              {showBox ? (
                <span
                  style={{
                    position: "absolute",
                    left: "-0.12em",
                    right: "-0.12em",
                    top: "0.06em",
                    bottom: "0.02em",
                    background: accent,
                    borderRadius: size * 0.16,
                    transform: `scaleX(${scale}) rotate(${tilt}deg)`,
                    transformOrigin: origin,
                  }}
                />
              ) : null}
              <span
                style={{
                  position: "relative",
                  color:
                    i === current && growIn > 0.5
                      ? INK
                      : said
                        ? isPower(word)
                          ? accent
                          : "#ffffff"
                        : "rgba(255,255,255,0.55)",
                  textShadow: i === current ? undefined : readable(overMedia),
                }}
              >
                {word.text}
              </span>
            </span>
          );
        })}
      </div>
    </Stage>
  );
};
