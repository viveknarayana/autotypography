import React from "react";
import { spokenText } from "@/lib/captions";
import type { Word } from "@/lib/types";
import { FONT, fitSize } from "@/remotion/fonts";
import { clamp, hash, mix, progress, SPRING, springAt } from "@/remotion/motion";
import { readable, Stage, useClock, useIsPower, useTheme } from "@/remotion/theme";
import { wordKey } from "./shared";

const GLUE = new Set(["a", "an", "and", "as", "at", "but", "for", "in", "of", "on", "or", "the", "to", "is", "it", "so", "you", "i"]);

function pileLines(words: Word[]): Word[][] {
  const lines: Word[][] = [];
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const next = words[i + 1];
    const token = spokenText(word.text);
    if (next && token.length <= 3 && GLUE.has(token) && !GLUE.has(spokenText(next.text))) {
      lines.push([word, next]);
      i += 1;
      continue;
    }
    lines.push([word]);
  }
  return lines;
}

// Words build up until a real pause, then the pile clears.
function pileWindow(words: Word[], time: number): Word[] {
  const visible = words.filter((word) => word.start <= time);
  const kept: Word[] = [];
  for (let i = visible.length - 1; i >= 0; i--) {
    const newer = visible[i + 1];
    if (newer && newer.start - visible[i].end > 0.45) break;
    kept.unshift(visible[i]);
    if (kept.length >= 6) break;
  }
  return kept;
}

export const Pile: React.FC<{ words: Word[] }> = ({ words }) => {
  const { time, fps } = useClock();
  const { accent, overMedia } = useTheme();
  const isPower = useIsPower();
  const lines = pileLines(pileWindow(words, time));

  return (
    <Stage>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        {lines.map((line, index) => {
          const first = line[0];
          const local = time - first.start;
          const s = springAt(local, fps, SPRING.snappy);
          const age = lines.length - 1 - index;
          const tilt = (hash(wordKey(first)) - 0.5) * 5;
          const nudge = (hash(`${first.text}x`) - 0.5) * 70;
          return (
            <div
              key={wordKey(first)}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 22,
                marginTop: index === 0 ? 0 : -6,
                transform: `translate(${nudge}px, ${(1 - s) * 90}px) rotate(${tilt * clamp(s)}deg) scale(${mix(0.8, 1, s)})`,
                filter: `blur(${mix(10, 0, progress(local, 0.12))}px)`,
                opacity: clamp(local * 16) * (age > 3 ? 0.6 : 1),
              }}
            >
              {line.map((word) => {
                const glue = GLUE.has(spokenText(word.text)) && line.length > 1;
                const power = isPower(word);
                const active = time >= word.start && time < word.end + 0.08;
                const pulse = active ? 1 + 0.05 * Math.exp(-(time - word.start) * 6) : 1;
                return glue ? (
                  <span
                    key={wordKey(word)}
                    style={{
                      fontFamily: FONT.serif,
                      fontSize: 100,
                      lineHeight: 1,
                      color: "#ffffff",
                      opacity: 0.85,
                      textShadow: readable(overMedia),
                      transform: "translateY(-0.12em)",
                    }}
                  >
                    {word.text.toLowerCase()}
                  </span>
                ) : (
                  <span
                    key={wordKey(word)}
                    style={{
                      fontFamily: FONT.display,
                      fontSize: fitSize(word.text, "display", 860, power ? 230 : 190),
                      lineHeight: 0.98,
                      textTransform: "uppercase",
                      letterSpacing: "0.005em",
                      color: power ? accent : "#ffffff",
                      transform: `scale(${pulse})`,
                      textShadow: readable(overMedia),
                      whiteSpace: "nowrap",
                    }}
                  >
                    {word.text}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
    </Stage>
  );
};
