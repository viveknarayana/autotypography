"""Measure word-timing accuracy against ground truth.

    python scripts/bench_timing.py [--voice Samantha] [--rate 190]

Synthesizes each word separately with macOS `say`, trims it, and joins the
words with known gaps (none, short, and real pauses), so every boundary is
known exactly. Then runs scripts/transcribe.py with and without refinement
and prints the mean and 90th-percentile error for starts and ends.
"""

from __future__ import annotations

import argparse
import json
import random
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

RATE = 16000
SCRIPT = Path(__file__).with_name("transcribe.py")
TEXT = (
    "the fastest way to learn anything is to teach it to someone else tomorrow "
    "because explaining forces you to find every gap in what you actually understand"
)


def synthesize(out: Path, voice: str | None, rate: int, seed: int) -> list[dict]:
    random.seed(seed)
    pieces = [np.zeros(int(0.3 * RATE), np.float32)]
    truth = []
    t = 0.3
    for i, word in enumerate(TEXT.split()):
        aiff = out / f"w{i}.aiff"
        cmd = ["say", "-r", str(rate), "-o", str(aiff), word]
        if voice:
            cmd[1:1] = ["-v", voice]
        subprocess.run(cmd, check=True)
        raw = subprocess.run(
            ["ffmpeg", "-v", "error", "-i", str(aiff), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"],
            capture_output=True,
            check=True,
        ).stdout
        audio = np.frombuffer(raw, np.float32)
        loud = np.where(np.abs(audio) > 0.01)[0]
        audio = audio[loud[0] : loud[-1] + 1]
        truth.append({"text": word, "start": t, "end": t + len(audio) / RATE})
        pieces.append(audio)
        t += len(audio) / RATE
        gap = random.choice([0, 0, 0.02, 0.05, 0.12, 0.25])
        pieces.append(np.zeros(int(gap * RATE), np.float32))
        t += gap
    pieces.append(np.zeros(int(0.4 * RATE), np.float32))
    pcm = out / "speech.f32"
    np.concatenate(pieces).tofile(pcm)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", str(pcm), str(out / "speech.wav")],
        check=True,
    )
    return truth


def score(truth: list[dict], got: list[dict]) -> str:
    norm = lambda s: s.lower().strip(".,'")  # noqa: E731
    starts, ends, j = [], [], 0
    for word in got:
        while j < len(truth) and norm(truth[j]["text"]) != norm(word["text"]):
            j += 1
        if j >= len(truth):
            break
        starts.append(abs(word["start"] - truth[j]["start"]))
        ends.append(abs(word["end"] - truth[j]["end"]))
        j += 1
    if not starts:
        return "no words matched"
    p90 = lambda xs: sorted(xs)[int(0.9 * len(xs))]  # noqa: E731
    return (
        f"matched {len(starts)}/{len(truth)}  "
        f"start {1000 * np.mean(starts):.0f}ms (p90 {1000 * p90(starts):.0f})  "
        f"end {1000 * np.mean(ends):.0f}ms (p90 {1000 * p90(ends):.0f})"
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--voice", default=None)
    parser.add_argument("--rate", type=int, default=200)
    parser.add_argument("--seed", type=int, default=7)
    parser.add_argument("--model", default="small.en")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp)
        truth = synthesize(out, args.voice, args.rate, args.seed)
        for label, extra in (("whisper", ["--raw"]), ("refined", [])):
            result = subprocess.run(
                [sys.executable, str(SCRIPT), str(out / "speech.wav"), "--model", args.model, *extra],
                capture_output=True,
                text=True,
                check=True,
            )
            print(f"{label:8} {score(truth, json.loads(result.stdout))}")


if __name__ == "__main__":
    main()
