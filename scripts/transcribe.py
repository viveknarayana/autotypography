"""Turn a 16 kHz mono WAV into word timings. Prints a JSON array of {text, start, end}."""

import json
import re
import sys
import wave

import numpy as np
from faster_whisper import WhisperModel


def load_wav(path: str) -> np.ndarray:
    with wave.open(path, "rb") as handle:
        if handle.getsampwidth() != 2:
            raise SystemExit("expected 16-bit wav")
        channels = handle.getnchannels()
        rate = handle.getframerate()
        frames = handle.readframes(handle.getnframes())
    audio = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
    if channels > 1:
        audio = audio.reshape(-1, channels).mean(axis=1)
    if rate != 16000:
        raise SystemExit(f"expected 16000 Hz wav, got {rate}")
    return np.ascontiguousarray(audio)


def main() -> None:
    if len(sys.argv) < 2:
        print("usage: transcribe.py <audio.wav> [model]", file=sys.stderr)
        sys.exit(2)
    audio = load_wav(sys.argv[1])
    name = sys.argv[2] if len(sys.argv) > 2 else "base"
    model = WhisperModel(name, device="cpu", compute_type="int8")
    segments, _info = model.transcribe(audio, word_timestamps=True, vad_filter=True)
    words = []
    for segment in segments:
        for word in segment.words or []:
            text = re.sub(r"^[^\w']+|[^\w']+$", "", word.word.strip())
            if not text:
                continue
            words.append(
                {
                    "text": text,
                    "start": round(float(word.start), 3),
                    "end": round(float(word.end), 3),
                }
            )
    json.dump(words, sys.stdout)


if __name__ == "__main__":
    main()
