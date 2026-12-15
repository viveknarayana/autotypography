import React from "react";
import { groupCaptions, type Caption } from "@/lib/captions";
import type { Word } from "@/lib/types";

export function useCaptions(words: Word[]): Caption[] {
  return React.useMemo(() => groupCaptions(words), [words]);
}

/** The caption on screen at `time`; it holds until the next one starts. */
export function captionAt(captions: Caption[], time: number): Caption | null {
  if (captions.length === 0 || time < captions[0].start) return null;
  for (let i = captions.length - 1; i >= 0; i--) {
    if (captions[i].start <= time) return captions[i];
  }
  return null;
}

/** Index of the word being said, or the last one said. -1 before the first. */
export function currentIndex(words: Word[], time: number): number {
  let last = -1;
  for (let i = 0; i < words.length; i++) {
    if (words[i].start <= time) last = i;
    else break;
  }
  return last;
}

export function wordKey(word: Word): string {
  return `${word.start}:${word.text}`;
}
