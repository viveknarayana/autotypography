import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { spokenText } from "@/lib/captions";
import type { Placement, Word } from "@/lib/types";

export type Theme = {
  accent: string;
  overMedia: boolean;
  placement: Placement;
  /** Seconds the type runs ahead of the audio. A frame or two early reads as in sync. */
  lead: number;
};

export const ThemeContext = React.createContext<Theme>({
  accent: "#FFD60A",
  overMedia: false,
  placement: "center",
  lead: 0.03,
});

export const PowerContext = React.createContext<Set<string>>(new Set());

export function useTheme(): Theme {
  return React.useContext(ThemeContext);
}

export function useIsPower(): (word: Word) => boolean {
  const keys = React.useContext(PowerContext);
  return React.useCallback((word: Word) => keys.has(`${word.start}:${spokenText(word.text)}`), [keys]);
}

/** Current time in seconds, including the theme's lead. */
export function useClock(): { frame: number; fps: number; time: number } {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { lead } = useTheme();
  return { frame, fps, time: frame / fps + lead };
}

export const INK = "#0b0b0d";

/** Soft shadow that keeps white type legible over any footage. */
export function readable(overMedia: boolean, strength = 1): string | undefined {
  if (!overMedia) return undefined;
  return `0 ${4 * strength}px ${28 * strength}px rgba(0,0,0,${0.5 * strength}), 0 2px 4px rgba(0,0,0,${0.35 * strength})`;
}

/** Positions a style's type block: centered, or low enough to keep a face clear. */
export const Stage: React.FC<{ children: React.ReactNode; padding?: number; style?: React.CSSProperties }> = ({
  children,
  padding = 80,
  style,
}) => {
  const { placement } = useTheme();
  return (
    <AbsoluteFill
      style={{
        justifyContent: placement === "lower" ? "flex-end" : "center",
        alignItems: "center",
        paddingLeft: padding,
        paddingRight: padding,
        paddingBottom: placement === "lower" ? 420 : 0,
        ...style,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};
