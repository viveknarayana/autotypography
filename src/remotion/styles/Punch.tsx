import React from "react";
import type { Word } from "@/lib/types";
import { FONT } from "@/remotion/fonts";
import { clamp, hash, mix, SPRING, springAt } from "@/remotion/motion";
import { Stage, useClock, useIsPower, useTheme } from "@/remotion/theme";
import { captionAt, currentIndex, useCaptions, wordKey } from "./shared";

// Bold creator captions: heavy outlined caps that pop on as they're said.
export const Punch: React.FC<{ words: Word[] }> = ({ words }) => {
  const { time, fps } = useClock();
  const { accent } = useTheme();
  const isPower = useIsPower();
  const caption = captionAt(useCaptions(words), time);
  const line = caption?.words ?? [];
  const current = currentIndex(line, time);

  return (
    <Stage>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignItems: "center",
          gap: "10px 46px",
          maxWidth: 940,
        }}
      >
        {line.map((word, i) => {
          const local = time - word.start;
          const s = springAt(local, fps, SPRING.bouncy);
          const power = isPower(word);
          const active = i === current;
          const tilt = power ? (hash(wordKey(word)) > 0.5 ? -4 : 4) : 0;
          const size = caption?.solo ? 200 : power ? 164 : 140;
          return (
            <div
              key={wordKey(word)}
              style={{
                fontFamily: FONT.sans,
                fontWeight: 900,
                fontSize: size,
                lineHeight: 1.04,
                letterSpacing: "-0.035em",
                textTransform: "uppercase",
                color: active || power ? accent : "#ffffff",
                WebkitTextStroke: `${Math.round(size * 0.1)}px #000`,
                paintOrder: "stroke fill",
                textShadow: "0 12px 0 rgba(0,0,0,0.35), 0 18px 40px rgba(0,0,0,0.45)",
                opacity: local >= 0 ? clamp(local * 20) : 0,
                transform: `scale(${local >= 0 ? mix(0.45, 1, s) * (active ? 1.06 : 1) : 0.45}) rotate(${tilt * clamp(s)}deg)`,
              }}
            >
              {word.text}
            </div>
          );
        })}
      </div>
    </Stage>
  );
};
