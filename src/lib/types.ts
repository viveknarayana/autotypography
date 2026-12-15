export type Word = {
  text: string;
  start: number;
  end: number;
  /** Recognizer confidence, 0-1. Missing for hand-made timings. */
  conf?: number;
};

export type MediaClip = {
  src: string;
  kind: "video" | "audio";
  duration: number;
};

export type StyleId = "mix" | "demo" | "stack" | "pile" | "hormozi" | "karaoke" | "slam";

export const STYLES: { id: StyleId; label: string }[] = [
  { id: "mix", label: "Mix" },
  { id: "demo", label: "Demo" },
  { id: "stack", label: "Stack" },
  { id: "pile", label: "Pile" },
  { id: "hormozi", label: "Hormozi" },
  { id: "karaoke", label: "Karaoke" },
  { id: "slam", label: "Slam" },
];

export const MIX_STYLES: StyleId[] = ["pile", "slam", "hormozi", "karaoke", "stack"];

export const FPS = 60;
export const WIDTH = 1080;
export const HEIGHT = 1920;

export const DEMO_WORDS: Word[] = [
  { text: "pop", start: 0, end: 0.75 },
  { text: "rise", start: 0.75, end: 1.5 },
  { text: "slide", start: 1.5, end: 2.25 },
  { text: "drop", start: 2.25, end: 3 },
  { text: "spin", start: 3, end: 3.75 },
  { text: "blur", start: 3.75, end: 4.5 },
  { text: "wipe", start: 4.5, end: 5.25 },
  { text: "stretch", start: 5.25, end: 6 },
  { text: "wave", start: 6, end: 6.85 },
  { text: "slam", start: 6.85, end: 7.8 },
];

// Timed like speech. "stop" is held longer than the words around it, so it
// lands alone. Everything else stays in groups of at most three.
export const PILE_WORDS: Word[] = [
  { text: "but", start: 0.1, end: 0.42 },
  { text: "you", start: 0.42, end: 0.78 },
  { text: "never", start: 0.78, end: 1.22 },
  { text: "come", start: 1.22, end: 1.58 },
  { text: "back", start: 1.58, end: 1.96 },
  { text: "to", start: 1.96, end: 2.16 },
  { text: "them", start: 2.16, end: 2.75 },
];

export const SAMPLE_WORDS: Word[] = [
  { text: "you", start: 0, end: 0.22 },
  { text: "can", start: 0.22, end: 0.4 },
  { text: "say", start: 0.4, end: 0.62 },
  { text: "three", start: 0.7, end: 0.98 },
  { text: "words", start: 0.98, end: 1.28 },
  { text: "then", start: 1.28, end: 1.48 },
  { text: "stop", start: 1.62, end: 2.45 },
  { text: "and", start: 2.6, end: 2.78 },
  { text: "the", start: 2.78, end: 2.92 },
  { text: "line", start: 2.92, end: 3.2 },
  { text: "keeps", start: 3.2, end: 3.5 },
  { text: "moving", start: 3.5, end: 3.9 },
];

export function durationFromWords(words: Word[]): number {
  if (words.length === 0) return 1;
  return words[words.length - 1].end + 0.5;
}

export function toFrames(seconds: number): number {
  return Math.max(1, Math.ceil(seconds * FPS));
}
