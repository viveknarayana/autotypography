import { spring } from "remotion";

export const clamp = (value: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, value));

export type Ease = (t: number) => number;

export const ease = {
  linear: ((t) => t) as Ease,
  outCubic: ((t) => 1 - (1 - t) ** 3) as Ease,
  outQuart: ((t) => 1 - (1 - t) ** 4) as Ease,
  outExpo: ((t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t))) as Ease,
  inCubic: ((t) => t ** 3) as Ease,
  inOutCubic: ((t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)) as Ease,
  outBack: ((t) => {
    const s = 1.70158;
    return 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2;
  }) as Ease,
};

/** 0 → 1 over `duration` seconds after `delay`, shaped by `easing`. */
export function progress(seconds: number, duration: number, easing: Ease = ease.outCubic, delay = 0): number {
  return easing(clamp((seconds - delay) / Math.max(1e-4, duration)));
}

export function mix(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

export const SPRING = {
  /** Lands fast with a hint of overshoot. Default for words. */
  snappy: { damping: 14, stiffness: 240, mass: 0.6 },
  /** Visible bounce, for playful letters. */
  bouncy: { damping: 7, stiffness: 160, mass: 0.6 },
  /** No overshoot, for elegant moves. */
  soft: { damping: 26, stiffness: 110, mass: 1 },
  /** Heavy impact: very fast, tiny overshoot. */
  hard: { damping: 18, stiffness: 520, mass: 0.55 },
};

export type SpringConfig = (typeof SPRING)[keyof typeof SPRING];

/** Spring value `seconds` after a word starts. 0 before it, ~1 at rest. */
export function springAt(seconds: number, fps: number, config: SpringConfig = SPRING.snappy): number {
  if (seconds <= 0) return 0;
  return spring({ frame: seconds * fps, fps, config });
}

/** Stable 0-1 value for a string, so per-word variation never flickers. */
export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

/** Smooth pseudo-noise in about -1..1. */
export function wobble(t: number, seed: number, hz = 1): number {
  const a = Math.sin(t * hz * 6.2832 + seed * 41.3);
  const b = Math.sin(t * hz * 2.31 * 6.2832 + seed * 17.9);
  const c = Math.sin(t * hz * 4.07 * 6.2832 + seed * 7.1);
  return a * 0.55 + b * 0.3 + c * 0.15;
}

/** Decaying camera shake in px for an impact `seconds` ago. */
export function shake(seconds: number, amount: number, seed = 0.5): { x: number; y: number; r: number } {
  if (seconds < 0 || seconds > 0.6) return { x: 0, y: 0, r: 0 };
  const decay = amount * Math.exp(-seconds * 9);
  return {
    x: decay * wobble(seconds, seed, 13),
    y: decay * wobble(seconds, seed + 0.37, 11),
    r: decay * 0.06 * wobble(seconds, seed + 0.71, 9),
  };
}
