import React from "react";
import { AbsoluteFill } from "remotion";
import type { Word } from "@/lib/types";
import { FONT, fitSize } from "@/remotion/fonts";
import { clamp, hash, mix, progress, shake, SPRING, springAt } from "@/remotion/motion";
import { readable, Stage, useClock, useIsPower, useTheme } from "@/remotion/theme";
import { currentIndex } from "./shared";

// One word at a time. It lands from above the lens with a hard spring and
// motion blur; the word that matters shakes the frame and flashes the accent.
export const Slam: React.FC<{ words: Word[] }> = ({ words }) => {
  const { time, fps } = useClock();
  const { accent, overMedia } = useTheme();
  const isPower = useIsPower();
  const index = currentIndex(words, time);
  if (index < 0) return null;
  const word = words[index];
  const previous = index > 0 ? words[index - 1] : null;
  const local = time - word.start;
  const power = isPower(word);
  const s = springAt(local, fps, SPRING.hard);
  const scale = mix(power ? 1.8 : 1.5, 1, s);
  const blur = mix(16, 0, progress(local, 0.09));
  const jolt = power ? shake(local, 26, hash(word.text)) : { x: 0, y: 0, r: 0 };
  const size = fitSize(word.text, "display", 920, power ? 380 : 320);
  const flash = power ? 0.32 * Math.exp(-local * 9) * clamp(local * 40) : 0;
  const ghostOut = previous ? progress(local, 0.16) : 1;

  return (
    <>
      {flash > 0.01 ? (
        <AbsoluteFill style={{ background: accent, opacity: flash, mixBlendMode: "screen" }} />
      ) : null}
      <Stage>
        <div style={{ position: "relative", display: "grid", placeItems: "center" }}>
          {previous && ghostOut < 1 ? (
            <div
              style={{
                position: "absolute",
                fontFamily: FONT.display,
                fontSize: fitSize(previous.text, "display", 920, 320),
                lineHeight: 0.92,
                textTransform: "uppercase",
                color: "#ffffff",
                whiteSpace: "nowrap",
                opacity: (1 - ghostOut) * 0.35,
                transform: `scale(${mix(1, 0.8, ghostOut)})`,
                filter: `blur(${ghostOut * 10}px)`,
              }}
            >
              {previous.text}
            </div>
          ) : null}
          <div
            style={{
              fontFamily: FONT.display,
              fontSize: size,
              lineHeight: 0.92,
              textTransform: "uppercase",
              letterSpacing: "0.005em",
              whiteSpace: "nowrap",
              color: power ? accent : "#ffffff",
              transform: `translate(${jolt.x}px, ${jolt.y}px) rotate(${jolt.r}deg) scale(${scale})`,
              filter: blur > 0.3 ? `blur(${blur}px)` : undefined,
              opacity: clamp(local * 30),
              textShadow: readable(overMedia, 1.3),
            }}
          >
            {word.text}
          </div>
        </div>
      </Stage>
    </>
  );
};
