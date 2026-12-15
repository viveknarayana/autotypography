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

export type StyleId =
  | "mix"
  | "pile"
  | "hormozi"
  | "karaoke"
  | "stack"
  | "slam"
  | "reveal"
  | "cinematic"
  | "glitch"
  | "bounce"
  | "demo";

export const STYLES: { id: StyleId; label: string; hint: string }[] = [
  { id: "mix", label: "Mix", hint: "Picks a look for every phrase" },
  { id: "pile", label: "Pile", hint: "Lines stack up as they're said" },
  { id: "hormozi", label: "Punch", hint: "Bold outlined pop-on captions" },
  { id: "karaoke", label: "Highlight", hint: "A box glides from word to word" },
  { id: "stack", label: "Editorial", hint: "Masked reveals, serif accent" },
  { id: "slam", label: "Slam", hint: "One word at a time, with impact" },
  { id: "reveal", label: "Reveal", hint: "Color bar wipes each word on" },
  { id: "cinematic", label: "Cinematic", hint: "Tracked type that breathes in" },
  { id: "glitch", label: "Glitch", hint: "Decoding letters, RGB split" },
  { id: "bounce", label: "Bounce", hint: "Letters drop in on springs" },
  { id: "demo", label: "Demo", hint: "Reel of every named move" },
];

export type Placement = "center" | "lower";

export const ACCENTS: { name: string; value: string }[] = [
  { name: "Yellow", value: "#FFD60A" },
  { name: "Lime", value: "#C6FF3D" },
  { name: "Coral", value: "#FF5A36" },
  { name: "Cyan", value: "#4DE1FF" },
  { name: "Violet", value: "#B49CFF" },
];

export const FPS = 60;
export const WIDTH = 1080;
export const HEIGHT = 1920;

export const DEMO_WORDS: Word[] = [
  { text: "pop", start: 0, end: 0.8 },
  { text: "rise", start: 0.8, end: 1.75 },
  { text: "slide", start: 1.75, end: 2.55 },
  { text: "drop", start: 2.55, end: 3.35 },
  { text: "spin", start: 3.35, end: 4.15 },
  { text: "blur", start: 4.15, end: 4.95 },
  { text: "wipe", start: 4.95, end: 5.75 },
  { text: "stretch", start: 5.75, end: 6.55 },
  { text: "wave", start: 6.55, end: 7.35 },
  { text: "slam", start: 7.35, end: 8.3 },
  { text: "decode", start: 8.3, end: 9.25 },
  { text: "split", start: 9.25, end: 10.05 },
  { text: "bounce", start: 10.05, end: 11.0 },
  { text: "mask", start: 11.0, end: 11.8 },
  { text: "track", start: 11.8, end: 12.6 },
  { text: "flip", start: 12.6, end: 13.4 },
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
