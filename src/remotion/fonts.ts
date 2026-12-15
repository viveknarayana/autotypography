import { loadFont as loadAnton } from "@remotion/google-fonts/Anton";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadSerif } from "@remotion/google-fonts/InstrumentSerif";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";

const anton = loadAnton("normal", { weights: ["400"], subsets: ["latin"] });
const inter = loadInter("normal", { weights: ["500", "700", "800", "900"], subsets: ["latin"] });
const serif = loadSerif("italic", { weights: ["400"], subsets: ["latin"] });
loadSerif("normal", { weights: ["400"], subsets: ["latin"] });
const mono = loadMono("normal", { weights: ["700", "800"], subsets: ["latin"] });

export const FONT = {
  /** Condensed poster type for single big words. */
  display: `${anton.fontFamily}, Impact, "Arial Narrow", sans-serif`,
  /** Workhorse grotesk. */
  sans: `${inter.fontFamily}, "Helvetica Neue", Arial, sans-serif`,
  /** Italic serif accent for the word that matters. */
  serif: `${serif.fontFamily}, Georgia, serif`,
  mono: `${mono.fontFamily}, Menlo, monospace`,
};

// Rough advance width per character, in em, for fitting a word to the frame
// without measuring the DOM (measuring would differ between Player and render).
const WIDTH_EM = {
  display: 0.5,
  sansUpper: 0.76,
  sans: 0.6,
  serif: 0.44,
  mono: 0.62,
} as const;

export type FontKind = keyof typeof WIDTH_EM;

export function fitSize(text: string, kind: FontKind, maxWidth: number, maxSize: number, minSize = 40): number {
  const chars = Math.max(1, text.length);
  return Math.max(minSize, Math.min(maxSize, maxWidth / (chars * WIDTH_EM[kind])));
}
