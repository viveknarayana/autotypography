export type Word = {
  text: string;
  start: number;
  end: number;
};

export type StyleId = "demo" | "stack" | "hormozi" | "karaoke" | "slam";

export const STYLES: { id: StyleId; label: string }[] = [
  { id: "demo", label: "Demo" },
  { id: "stack", label: "Stack" },
  { id: "hormozi", label: "Hormozi" },
  { id: "karaoke", label: "Karaoke" },
  { id: "slam", label: "Slam" },
];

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

export const SAMPLE_WORDS: Word[] = [
  { text: "words", start: 0, end: 0.55 },
  { text: "rise", start: 0.55, end: 1.05 },
  { text: "into", start: 1.05, end: 1.5 },
  { text: "place", start: 1.5, end: 2.1 },
  { text: "then", start: 2.1, end: 2.5 },
  { text: "slide", start: 2.5, end: 3.05 },
  { text: "up", start: 3.05, end: 3.45 },
  { text: "as", start: 3.45, end: 3.8 },
  { text: "the", start: 3.8, end: 4.15 },
  { text: "next", start: 4.15, end: 4.65 },
  { text: "line", start: 4.65, end: 5.15 },
  { text: "lands", start: 5.15, end: 5.9 },
];

export function durationFromWords(words: Word[]): number {
  if (words.length === 0) return 1;
  return words[words.length - 1].end + 0.5;
}

export function toFrames(seconds: number): number {
  return Math.max(1, Math.ceil(seconds * FPS));
}
