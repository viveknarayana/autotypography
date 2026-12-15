#!/usr/bin/env node
// One-time setup for transcription: checks ffmpeg, creates .venv with
// faster-whisper, and downloads the default speech model so the first upload
// doesn't stall. Safe to run again.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const venv = path.join(root, ".venv");
const venvPython = path.join(venv, process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
const model = process.env.KINETIC_WHISPER_MODEL ?? "small.en";

const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { stdio: "inherit", ...opts });
const quiet = (cmd, args) => spawnSync(cmd, args, { encoding: "utf8" });
const step = (text) => console.log(`\n▸ ${text}`);
const fail = (text) => {
  console.error(`\n✗ ${text}`);
  process.exit(1);
};

step("Checking ffmpeg");
if (quiet("ffmpeg", ["-version"]).status !== 0 && !existsSync("/opt/homebrew/bin/ffmpeg")) {
  fail(
    "ffmpeg not found. Install it, then run this again:\n" +
      "  macOS:   brew install ffmpeg\n" +
      "  Ubuntu:  sudo apt install ffmpeg\n" +
      "  Windows: winget install ffmpeg",
  );
}
console.log("  ok");

step("Finding Python 3.9+");
const candidates = ["python3.12", "python3.11", "python3.13", "python3.10", "python3", "python"];
const python = candidates.find((candidate) => {
  const out = quiet(candidate, ["-c", "import sys; print(sys.version_info >= (3, 9))"]);
  return out.status === 0 && out.stdout.trim() === "True";
});
if (!python) fail("Python 3.9 or newer not found. Install it from python.org, then run this again.");
console.log(`  using ${python}`);

if (!existsSync(venvPython)) {
  step("Creating .venv");
  if (run(python, ["-m", "venv", venv]).status !== 0) fail("Could not create .venv.");
}

step("Installing faster-whisper (first time takes a minute)");
if (run(venvPython, ["-m", "pip", "install", "--quiet", "--upgrade", "pip"]).status !== 0) fail("pip failed.");
if (run(venvPython, ["-m", "pip", "install", "--quiet", "-r", path.join(root, "requirements.txt")]).status !== 0) {
  fail("Installing requirements failed.");
}

step(`Downloading the ${model} speech model (~500MB, once)`);
const download = run(venvPython, [
  "-c",
  `from faster_whisper import WhisperModel; WhisperModel(${JSON.stringify(model)}, device="cpu", compute_type="int8"); print("  ok")`,
]);
if (download.status !== 0) fail("Model download failed. Check your connection and run npm run setup again.");

console.log("\n✓ Ready. Start the editor with:  npm run dev\n");
