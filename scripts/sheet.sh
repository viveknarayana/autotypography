#!/usr/bin/env bash
# Render a small preview of the composition and tile frames from it, for
# eyeballing motion without a browser.
#   scripts/sheet.sh <props.json> <out-prefix> [composition] [cols]
# Writes <out-prefix>.mp4 and <out-prefix>.png (a grid, one cell every 1/6s).
set -euo pipefail
props=$1; out=$2; comp=${3:-KineticVideo}; cols=${4:-8}
npx remotion render src/remotion/index.ts "$comp" "$out.mp4" --props="$props" --scale=0.25 --log=error >/dev/null
ffmpeg -v error -y -i "$out.mp4" -vf "fps=6,scale=180:-1,tile=${cols}x4:padding=4:color=0x333333" -frames:v 1 "$out.png"
