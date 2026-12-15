"""Time every spoken word in a video or audio file.

    python scripts/transcribe.py <media> [--model small.en] [--language en] [--hints "Name, Jargon"] [--raw]

Prints a JSON array of {text, start, end, conf}. Any format ffmpeg/PyAV can
read works (mp4, mov, webm, mp3, wav...).

Whisper's word timestamps come from cross-attention and drift by 50-150ms,
which is enough to make kinetic type feel late or early. After transcribing,
each boundary is snapped to what the audio actually does: silences split
words cleanly, energy dips mark boundaries inside fast speech, and starts or
ends that fall in silence are trimmed back to the voice. Pass --raw to skip
that pass.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys

import numpy as np
from faster_whisper import WhisperModel
from faster_whisper.audio import decode_audio

RATE = 16000
HOP = 0.01  # envelope resolution, seconds
MIN_WORD = 0.06


def load_audio(path: str) -> np.ndarray:
    if path.lower().endswith(".wav"):
        import wave

        with wave.open(path, "rb") as handle:
            if handle.getsampwidth() == 2 and handle.getframerate() == RATE:
                channels = handle.getnchannels()
                audio = np.frombuffer(handle.readframes(handle.getnframes()), dtype=np.int16)
                audio = audio.astype(np.float32) / 32768.0
                if channels > 1:
                    audio = audio.reshape(-1, channels).mean(axis=1)
                return np.ascontiguousarray(audio)
    ffmpeg = shutil.which("ffmpeg") or ("/opt/homebrew/bin/ffmpeg" if os.path.exists("/opt/homebrew/bin/ffmpeg") else None)
    if ffmpeg:
        result = subprocess.run(
            [ffmpeg, "-nostdin", "-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"],
            capture_output=True,
        )
        if result.returncode != 0:
            raise SystemExit(result.stderr.decode(errors="ignore").strip() or "ffmpeg could not read the file")
        return np.frombuffer(result.stdout, dtype=np.float32).copy()
    return decode_audio(path, sampling_rate=RATE)


def envelope(audio: np.ndarray) -> np.ndarray:
    """Loudness in dB every 10ms over a 30ms window."""
    hop = int(RATE * HOP)
    win = hop * 3
    if len(audio) < win:
        return np.full(1, -100.0)
    padded = np.pad(audio, (win // 2, win // 2))
    count = len(audio) // hop
    power = np.empty(count, dtype=np.float32)
    squared = padded.astype(np.float64) ** 2
    cumulative = np.concatenate([[0.0], np.cumsum(squared)])
    for i in range(count):
        a = i * hop
        power[i] = (cumulative[a + win] - cumulative[a]) / win
    return 10 * np.log10(power + 1e-10)


class Voice:
    """Answers 'is someone talking at t' from the loudness envelope."""

    def __init__(self, audio: np.ndarray):
        self.db = envelope(audio)
        floor = float(np.percentile(self.db, 8))
        peak = float(np.percentile(self.db, 97))
        self.peak = peak
        # Speech sits well above the noise floor; music beds raise the floor,
        # so the threshold is relative rather than absolute.
        self.threshold = floor + max(12.0, 0.32 * (peak - floor))
        self.duration = len(audio) / RATE

    def index(self, t: float) -> int:
        return int(min(len(self.db) - 1, max(0, round(t / HOP))))

    def at(self, t: float) -> float:
        return float(self.db[self.index(t)])

    def voiced(self, t: float) -> bool:
        return self.at(t) >= self.threshold

    def silences(self, start: float, end: float, min_len: float = 0.07) -> list[tuple[float, float]]:
        a, b = self.index(start), self.index(end)
        runs: list[tuple[float, float]] = []
        run_start = None
        for i in range(a, b + 1):
            quiet = self.db[i] < self.threshold
            if quiet and run_start is None:
                run_start = i
            if (not quiet or i == b) and run_start is not None:
                stop = i if not quiet else i + 1
                if (stop - run_start) * HOP >= min_len:
                    runs.append((run_start * HOP, stop * HOP))
                run_start = None
        return runs

    def dip(self, lo: float, hi: float, near: float) -> tuple[float, float] | None:
        """Best energy valley in [lo, hi]: deep, and close to `near`.

        Multi-syllable words have valleys of their own (be|cause), so the
        deepest point is not always the word boundary. Each local minimum is
        scored by how far it falls below its shoulders, minus a penalty for
        straying from where the recognizer put the boundary.
        """
        a, b = self.index(lo), self.index(hi)
        if b - a < 2:
            return None
        best: tuple[float, float] | None = None
        best_score = -1e9
        for i in range(a, b + 1):
            here = self.db[i]
            if i > 0 and self.db[i - 1] < here:
                continue
            if i + 1 < len(self.db) and self.db[i + 1] < here:
                continue
            left = float(np.max(self.db[max(0, i - 8) : i + 1]))
            right = float(np.max(self.db[i : min(len(self.db), i + 9)]))
            depth = min(left, right) - float(here)
            score = depth - 80.0 * abs(i * HOP - near)
            if score > best_score:
                best_score = score
                best = (i * HOP, depth)
        return best


def calibrate(words: list[dict], voice: Voice) -> float:
    """Whisper's timing bias for this clip, in seconds.

    After a real pause the true start of the next word is unambiguous: it is
    where the silence ends. Comparing those starts with whisper's tells how
    early or late it runs on this recording (it varies with the voice, the
    mix, and the model), and the median shift applies to every word.
    """
    offsets = []
    for i, word in enumerate(words):
        prev_end = words[i - 1]["end"] if i > 0 else 0.0
        gaps = [
            g
            for g in voice.silences(max(0.0, word["start"] - 0.35), word["start"] + 0.35, min_len=0.09)
            if g[0] >= prev_end - 0.3 and g[1] < word["end"] + 0.25
        ]
        if not gaps:
            continue
        gap = min(gaps, key=lambda g: abs(g[1] - word["start"]))
        if voice.voiced(gap[1] + 0.03):
            offsets.append(gap[1] - word["start"])
    if len(offsets) < 3:
        return 0.0
    return float(np.clip(np.median(offsets), -0.1, 0.3))


def refine(words: list[dict], voice: Voice) -> list[dict]:
    if not words:
        return words
    bias = calibrate(words, voice)
    out = [dict(w) for w in words]
    for word in out:
        word["start"] = max(0.0, word["start"] + bias)
        word["end"] = min(voice.duration, max(word["start"] + MIN_WORD, word["end"] + bias))

    # 1. Boundaries between neighbours.
    for i in range(len(out) - 1):
        cur, nxt = out[i], out[i + 1]
        lo = max(cur["start"] + MIN_WORD, min(cur["end"], nxt["start"]) - 0.12)
        hi = min(nxt["end"] - MIN_WORD, max(cur["end"], nxt["start"]) + 0.12)
        if hi <= lo:
            continue
        gaps = voice.silences(lo, hi)
        middle = (cur["end"] + nxt["start"]) / 2
        # A silence can also be a stop consonant inside a word (fas-t-est);
        # only accept one that leaves both words at least half their length.
        gaps = [
            g
            for g in gaps
            if g[0] - cur["start"] >= 0.5 * (cur["end"] - cur["start"])
            and nxt["end"] - g[1] >= 0.5 * (nxt["end"] - nxt["start"])
        ]
        if gaps:
            # The silence closest to whisper's boundary is the real pause.
            gap = min(gaps, key=lambda g: abs((g[0] + g[1]) / 2 - middle))
            cur["end"] = max(cur["start"] + MIN_WORD, gap[0])
            nxt["start"] = min(nxt["end"] - MIN_WORD, gap[1])
            continue
        if nxt["start"] - cur["end"] > 0.15:
            continue  # whisper saw a pause the envelope can't confirm; leave it
        boundary = (cur["end"] + nxt["start"]) / 2
        found = voice.dip(max(lo, boundary - 0.09), min(hi, boundary + 0.09), boundary)
        if found and found[1] >= 6.0:
            t = found[0]
            # Never let a snap eat more than half of either word.
            if t - cur["start"] >= 0.5 * (cur["end"] - cur["start"]) and nxt["end"] - t >= 0.5 * (nxt["end"] - nxt["start"]):
                cur["end"] = t
                nxt["start"] = t

    # 2. Starts and ends that sit in silence move to the voice.
    for i, word in enumerate(out):
        prev_end = out[i - 1]["end"] if i > 0 else 0.0
        next_start = out[i + 1]["start"] if i + 1 < len(out) else voice.duration
        if not voice.voiced(word["start"]):
            t = word["start"]
            while t < word["end"] - MIN_WORD and not voice.voiced(t):
                t += HOP
            word["start"] = t
        else:
            # Whisper often starts a word a little late after a pause.
            t = word["start"]
            while t - HOP > max(prev_end, word["start"] - 0.12) and voice.voiced(t - HOP):
                t -= HOP
            word["start"] = t
        if not voice.voiced(word["end"] - HOP):
            t = word["end"]
            while t > word["start"] + MIN_WORD and not voice.voiced(t - HOP):
                t -= HOP
            word["end"] = t
        else:
            # Still talking when whisper ended the word: hold it until the voice stops.
            t = word["end"]
            limit = min(next_start, word["end"] + 0.3)
            while t + HOP <= limit and voice.voiced(t):
                t += HOP
            word["end"] = t

    # 3. Keep everything ordered and non-empty.
    for i, word in enumerate(out):
        if i > 0 and word["start"] < out[i - 1]["end"]:
            word["start"] = out[i - 1]["end"]
        word["end"] = max(word["end"], word["start"] + MIN_WORD)
        word["start"] = round(word["start"], 3)
        word["end"] = round(word["end"], 3)
    return out


def clean(text: str) -> str:
    return re.sub(r"^[^\w'$%&]+|[^\w'%]+$", "", text.strip())


def transcribe(path: str, model_name: str, language: str | None, raw: bool, hints: str | None = None) -> list[dict]:
    audio = load_audio(path)
    model = WhisperModel(model_name, device="cpu", compute_type="int8")
    segments, _info = model.transcribe(
        audio,
        language=language,
        word_timestamps=True,
        vad_filter=True,
        vad_parameters={"min_silence_duration_ms": 300, "speech_pad_ms": 200},
        condition_on_previous_text=False,
        beam_size=5,
        # Names and jargon the model has never seen ("autotypography") come
        # out mangled; hints bias decoding toward the right spelling.
        hotwords=hints or None,
    )
    words: list[dict] = []
    for segment in segments:
        for word in segment.words or []:
            text = clean(word.word)
            if not text:
                continue
            start, end = float(word.start), float(word.end)
            if end <= start:
                end = start + MIN_WORD
            words.append(
                {
                    "text": text,
                    "start": round(start, 3),
                    "end": round(end, 3),
                    "conf": round(float(word.probability), 3),
                }
            )
    if raw:
        return words
    return refine(words, Voice(audio))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("media")
    parser.add_argument("legacy_model", nargs="?", help=argparse.SUPPRESS)
    parser.add_argument("--model", default=None, help="whisper model (default small.en)")
    parser.add_argument("--language", default=None, help="force a language code, e.g. en")
    parser.add_argument("--hints", default=None, help="names or jargon in the clip, comma separated")
    parser.add_argument("--raw", action="store_true", help="skip acoustic refinement")
    args = parser.parse_args()
    model = args.model or args.legacy_model or "small.en"
    language = args.language or ("en" if model.endswith(".en") else None)
    json.dump(transcribe(args.media, model, language, args.raw, args.hints), sys.stdout)


if __name__ == "__main__":
    main()
