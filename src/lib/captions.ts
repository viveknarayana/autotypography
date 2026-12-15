import type { Word } from "@/lib/types";

export type Caption = {
  words: Word[];
  start: number;
  end: number;
  solo: boolean;
};

const MAX_WORDS = 3;
const MAX_CHARS = 22;
const PAUSE = 0.35;

const FILLER = new Set([
  "a",
  "an",
  "and",
  "as",
  "at",
  "be",
  "but",
  "can",
  "for",
  "from",
  "if",
  "in",
  "into",
  "is",
  "it",
  "just",
  "like",
  "my",
  "of",
  "on",
  "or",
  "our",
  "so",
  "that",
  "the",
  "then",
  "this",
  "to",
  "we",
  "with",
  "you",
  "your",
]);

export function spokenText(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9']/g, "");
}

export function isFiller(text: string): boolean {
  return FILLER.has(spokenText(text));
}

export function emphasisOf(text: string): number {
  const word = spokenText(text);
  if (isFiller(text)) return 0.68;
  if (word.length <= 4) return 1.34;
  return 1.05;
}

function durationOf(word: Word): number {
  return Math.max(0.01, word.end - word.start);
}

// A content word the speaker sits on, long enough to stand apart from its neighbors.
export function isImpactful(words: Word[], index: number): boolean {
  const word = words[index];
  if (!word || isFiller(word.text) || spokenText(word.text).length === 0) {
    return false;
  }
  const duration = durationOf(word);
  const around = [index - 1, index + 1]
    .filter((i) => i >= 0 && i < words.length)
    .map((i) => durationOf(words[i]));
  const nearby =
    around.length > 0
      ? around.reduce((sum, value) => sum + value, 0) / around.length
      : duration;
  return duration >= nearby * 1.45 && duration >= 0.42;
}

// Works for any transcript. A power word has to earn it: the speaker holds it
// longer than their usual pace, lands on it before a pause, or it is a long
// or numeric word. Roughly one in seven words qualifies, never two in the same
// on-screen line, and picks are spaced out so emphasis stays rare.
export function powerWordKeys(words: Word[]): Set<string> {
  const keys = new Set<string>();
  const content = words
    .map((word, index) => ({ word, index }))
    .filter(({ word }) => spokenText(word.text).length > 0 && !isFiller(word.text));
  if (content.length === 0) return keys;
  const sorted = content.map(({ word }) => durationOf(word)).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];

  const scored = content.map(({ word, index }) => {
    const before = index > 0 ? word.start - words[index - 1].end : 1;
    const after = index + 1 < words.length ? words[index + 1].start - word.end : 1;
    const token = spokenText(word.text);
    let score = durationOf(word) / Math.max(0.05, median);
    if (after >= 0.2) score += 0.6;
    if (before >= 0.2) score += 0.15;
    if (token.length >= 6) score += 0.25;
    if (/\d/.test(token)) score += 0.4;
    if (isImpactful(words, index)) score += 0.5;
    return { word, score };
  });

  const lineOf = new Map<Word, number>();
  groupCaptions(words).forEach((caption, line) => caption.words.forEach((word) => lineOf.set(word, line)));

  const target = Math.max(1, Math.round(words.length / 7));
  const picked: Word[] = [];
  for (const { word, score } of [...scored].sort((a, b) => b.score - a.score)) {
    if (picked.length >= target || score < 1.2) break;
    const line = lineOf.get(word);
    if (picked.some((other) => lineOf.get(other) === line || Math.abs(other.start - word.start) < 0.8)) continue;
    picked.push(word);
  }
  for (const word of picked) keys.add(`${word.start}:${spokenText(word.text)}`);
  return keys;
}

export function isPowerWord(keys: Set<string>, word: Word): boolean {
  return keys.has(`${word.start}:${spokenText(word.text)}`);
}

export function groupCaptions(words: Word[]): Caption[] {
  const captions: Caption[] = [];
  let current: Word[] = [];

  const flush = () => {
    if (current.length === 0) return;
    const first = words.indexOf(current[0]);
    captions.push({
      words: current,
      start: current[0].start,
      end: current[current.length - 1].end,
      solo: current.length === 1 && first >= 0 && isImpactful(words, first),
    });
    current = [];
  };

  words.forEach((word, index) => {
    if (isImpactful(words, index)) {
      flush();
      captions.push({
        words: [word],
        start: word.start,
        end: word.end,
        solo: true,
      });
      return;
    }
    if (current.length === 0) {
      current = [word];
      return;
    }
    const previous = current[current.length - 1];
    const line = [...current, word].map((item) => item.text).join(" ");
    if (
      current.length >= MAX_WORDS ||
      word.start - previous.end > PAUSE ||
      line.length > MAX_CHARS
    ) {
      flush();
      current = [word];
      return;
    }
    current.push(word);
  });

  flush();
  return captions;
}

const PHRASE_GAP = 0.28;

// A breath ends a phrase. The next phrase can take a different effect.
export function phraseSpans(words: Word[]): { words: Word[]; start: number; end: number }[] {
  const spans: { words: Word[]; start: number; end: number }[] = [];
  let current: Word[] = [];

  const flush = () => {
    if (current.length === 0) return;
    spans.push({
      words: current,
      start: current[0].start,
      end: current[current.length - 1].end,
    });
    current = [];
  };

  for (const word of words) {
    if (current.length > 0 && word.start - current[current.length - 1].end > PHRASE_GAP) {
      flush();
    }
    current.push(word);
  }
  flush();
  return spans;
}
