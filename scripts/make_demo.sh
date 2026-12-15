#!/usr/bin/env bash
# Builds the sample clip (public/demo.mp4) the editor opens with: a synthetic
# voice over a slow-drifting gradient, then times its words into
# public/demo.words.json. macOS only (uses `say`). Needs ffmpeg.
#   scripts/make_demo.sh [voice]
set -euo pipefail
cd "$(dirname "$0")/.."
voice=${1:-Samantha}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# [[slnc ms]] adds a pause, [[rate n]] changes speed, so phrases vary in pace
# and Mix gets punchy, slow and flowing phrases to work with.
say -v "$voice" -r 175 -o "$tmp/voice.aiff" \
  "This is auto-typography. [[slnc 450]]
   Every word you say, [[slnc 120]] timed to the frame. [[slnc 500]]
   [[rate 120]] Some words whisper. [[slnc 450]] [[rate 175]]
   Some words [[slnc 140]] [[emph +]] hit. [[slnc 550]]
   It listens for the beat in your voice, picks the words that matter, and moves on every single one. [[slnc 500]]
   Drop in any clip. [[slnc 300]] 10 looks. [[slnc 260]] Zero keyframes. [[slnc 450]]
   Watch it move."

dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$tmp/voice.aiff")
len=$(python3 -c "print(round($dur + 0.8, 2))")

ffmpeg -v error -y \
  -f lavfi -i "gradients=s=540x960:n=4:c0=0x0b0d1f:c1=0x2a1658:c2=0x8a2f5b:c3=0x0e2a4a:x0=0:y0=0:x1=540:y1=960:speed=0.006:rate=30:duration=$len" \
  -f lavfi -i "color=c=black:s=540x960:r=30:d=$len" \
  -i "$tmp/voice.aiff" \
  -filter_complex "[0]gblur=sigma=60,scale=1080:1920:flags=bicubic,vignette=PI/4[v]" \
  -map "[v]" -map 2:a -af "adelay=300|300,apad" -t "$len" \
  -c:v libx264 -preset slow -crf 24 -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart \
  public/demo.mp4

node scripts/words.mjs public/demo.mp4 --hints autotypography
