import type { MediaClip, Word } from "@/lib/types";

// Word timings from public/spoken.mp4: faster-whisper small.en, then snapped
// to the audio by scripts/transcribe.py. Regenerate with npm run words.
export const SPOKEN_WORDS: Word[] = [
  { text: "but", start: 0, end: 0.12 },
  { text: "you", start: 0.12, end: 0.28 },
  { text: "never", start: 0.28, end: 0.62 },
  { text: "come", start: 0.62, end: 0.85 },
  { text: "back", start: 0.85, end: 1.06 },
  { text: "to", start: 1.08, end: 1.21 },
  { text: "them", start: 1.21, end: 1.43 },
  { text: "you", start: 1.44, end: 1.5 },
  { text: "can", start: 1.5, end: 1.78 },
  { text: "say", start: 1.78, end: 1.97 },
  { text: "three", start: 1.97, end: 2.14 },
  { text: "words", start: 2.14, end: 2.64 },
  { text: "then", start: 2.86, end: 3.02 },
  { text: "stop", start: 3.02, end: 3.48 },
  { text: "and", start: 3.72, end: 3.84 },
  { text: "the", start: 3.84, end: 3.96 },
  { text: "line", start: 3.96, end: 4.24 },
  { text: "keeps", start: 4.24, end: 4.44 },
  { text: "moving", start: 4.44, end: 5 },
];

export const SPOKEN_MEDIA: MediaClip = {
  src: "/spoken.mp4",
  kind: "video",
  duration: 5.031,
};
