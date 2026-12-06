import type { MediaClip, Word } from "@/lib/types";

// Word timings from public/spoken.mp4, read by faster-whisper.
export const SPOKEN_WORDS: Word[] = [
  { text: "but", start: 0, end: 0.1 },
  { text: "you", start: 0.1, end: 0.24 },
  { text: "never", start: 0.24, end: 0.42 },
  { text: "come", start: 0.42, end: 0.76 },
  { text: "back", start: 0.76, end: 0.96 },
  { text: "to", start: 0.96, end: 1.14 },
  { text: "them", start: 1.14, end: 1.3 },
  { text: "you", start: 1.3, end: 1.42 },
  { text: "can", start: 1.42, end: 1.6 },
  { text: "say", start: 1.6, end: 1.84 },
  { text: "3", start: 1.84, end: 2.08 },
  { text: "words", start: 2.08, end: 2.42 },
  { text: "then", start: 2.76, end: 2.96 },
  { text: "stop", start: 2.96, end: 3.34 },
  { text: "and", start: 3.66, end: 3.8 },
  { text: "the", start: 3.8, end: 3.9 },
  { text: "line", start: 3.9, end: 4.08 },
  { text: "keeps", start: 4.08, end: 4.34 },
  { text: "moving", start: 4.34, end: 4.76 },
];

export const SPOKEN_MEDIA: MediaClip = {
  src: "/spoken.mp4",
  kind: "video",
  duration: 5.031,
};
