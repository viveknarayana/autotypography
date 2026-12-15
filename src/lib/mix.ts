import { isFiller } from "@/lib/captions";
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
type Span = { words: Word[]; start: number; end: number };

function span(words: Word[]): Span {
  return { words, start: words[0].start, end: words[words.length - 1].end };
}

const MAX_WORDS = 6;
const MAX_SECONDS = 2.4;

// A phrase that runs long is cut where the speaker leans on a comma: the
// widest gap inside it, favoring cuts near the middle so neither half is a
// lone word.
function splitLong(words: Word[]): Span[] {
  const length = words[words.length - 1].end - words[0].start;
  if (words.length <= MAX_WORDS && length <= MAX_SECONDS) return [span(words)];
  let best = -1;
  let bestScore = -Infinity;
  for (let i = 1; i < words.length; i++) {
    const gap = words[i].start - words[i - 1].end;
    const balance = Math.min(i, words.length - i) / words.length; // 0..0.5
    // Cutting just before a small word ("…the beat | in your voice") reads
    // like natural phrasing; cutting after one ("…for the | beat") doesn't.
    const grammar = (isFiller(words[i].text) ? 0.6 : 0) - (isFiller(words[i - 1].text) ? 0.6 : 0);
    const score = gap * 10 + balance * 2 + grammar - (Math.min(i, words.length - i) < 2 ? 3 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return [...splitLong(words.slice(0, best)), ...splitLong(words.slice(best))];
}

// Phrases for the mix: a breath ends one, and a phrase that runs long is
// split at its most natural pause, so fast talkers with no real pauses still
// get a change of look every few words.
export function mixSpans(words: Word[]): Span[] {
  const breaths: Word[][] = [];
  let current: Word[] = [];
  for (const word of words) {
    const last = current[current.length - 1];
    if (last && (word.start - last.end >= 0.45 || (word.start - last.end >= 0.18 && current.length >= 2))) {
      breaths.push(current);
      current = [];
    }
    current.push(word);
  }
  if (current.length) breaths.push(current);
  return breaths.flatMap(splitLong);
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
