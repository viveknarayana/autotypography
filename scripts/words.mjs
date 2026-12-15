#!/usr/bin/env node
// Timestamp every word in any clip:  npm run words -- clip.mp4 [--model medium.en] [--raw]
// Writes clip.words.json next to the clip and prints a summary.
import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const [media, ...rest] = process.argv.slice(2);
if (!media) {
  console.error("usage: npm run words -- <video-or-audio> [--model small.en] [--language en] [--raw]");
  process.exit(2);
}
const python =
  [
    process.env.KINETIC_PYTHON,
    path.join(root, ".venv", "bin", "python"),
    path.join(os.homedir(), "Projects", "kinetic-venv", "bin", "python"),
  ].find((candidate) => candidate && existsSync(candidate)) ?? "python3";

const started = Date.now();
const result = spawnSync(python, [path.join(root, "scripts", "transcribe.py"), path.resolve(media), ...rest], {
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
  env: { ...process.env, PATH: `/opt/homebrew/bin:${process.env.PATH ?? ""}` },
});
if (result.status !== 0) {
  console.error(result.stderr.split("\n").filter((line) => !line.includes("[ctranslate2]")).join("\n"));
  process.exit(result.status ?? 1);
}
const words = JSON.parse(result.stdout);
const out = media.replace(/\.[^./]+$/, "") + ".words.json";
writeFileSync(out, JSON.stringify(words, null, 2) + "\n");
const unsure = words.filter((word) => word.conf !== undefined && word.conf < 0.5);
console.log(`${words.length} words in ${((Date.now() - started) / 1000).toFixed(1)}s → ${out}`);
if (unsure.length) console.log(`low confidence: ${unsure.map((w) => `${w.text}@${w.start}s`).join(", ")}`);
