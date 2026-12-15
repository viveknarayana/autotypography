import type { StyleId, Word } from "@/lib/types";

export type MixPhrase = { words: Word[]; start: number; end: number; styleId: StyleId };

// Each bucket rotates through looks that suit that kind of phrase.
const PUNCHY: StyleId[] = ["slam", "reveal"];
const SLOW: StyleId[] = ["cinematic", "stack"];
const FLOWING: StyleId[] = ["pile", "karaoke", "hormozi", "bounce", "stack", "glitch"];

/**
 * Splits a transcript at breaths and gives each phrase a style that fits its
 * shape: one or two words get an impact move, slow deliberate phrases get the
 * calm looks, and everything else rotates through the caption looks. The same
 * look never runs twice in a row.
 */
// Phrases for the mix: a breath ends one, and so does running long, so fast
// talkers with no real pauses still get a change of look every few words.
export function mixSpans(words: Word[]): { words: Word[]; start: number; end: number }[] {
  const spans: { words: Word[]; start: number; end: number }[] = [];
  let current: Word[] = [];
  const flush = () => {
    if (current.length === 0) return;
    spans.push({ words: current, start: current[0].start, end: current[current.length - 1].end });
    current = [];
  };
  for (const word of words) {
    if (current.length > 0) {
      const last = current[current.length - 1];
      const gap = word.start - last.end;
      const length = last.end - current[0].start;
      if (
        (gap >= 0.18 && current.length >= 2) ||
        gap >= 0.45 ||
        current.length >= 7 ||
        (length >= 2.2 && gap >= 0.06)
      ) {
        flush();
      }
    }
    current.push(word);
  }
  flush();
  return spans;
}

export function mixPlan(words: Word[]): MixPhrase[] {
  const counters = new Map<StyleId[], number>();
  const plan: MixPhrase[] = [];
  let previous: StyleId | null = null;
  for (const span of mixSpans(words)) {
    const count = span.words.length;
    const perWord = (span.end - span.start) / Math.max(1, count);
    const bucket = count <= 2 ? PUNCHY : perWord >= 0.36 && count <= 6 ? SLOW : FLOWING;
    let turn = counters.get(bucket) ?? 0;
    let styleId = bucket[turn % bucket.length];
    if (styleId === previous) {
      turn += 1;
      styleId = bucket[turn % bucket.length];
    }
    counters.set(bucket, turn + 1);
    previous = styleId;
    plan.push({ ...span, styleId });
  }
  return plan;
}

export function mixAt(plan: MixPhrase[], time: number): MixPhrase | null {
  let found: MixPhrase | null = null;
  for (const phrase of plan) {
    if (time >= phrase.start) found = phrase;
  }
  return found ?? plan[0] ?? null;
}
