# kinetic

Kinetic typography timed to any clip. Drop in a video, every spoken word gets a
timestamp, and Remotion animates the words in one of ten looks.

## Run it

```bash
npm install
npm run dev            # editor at http://localhost:3000
npm run studio         # Remotion Studio, for frame-by-frame work
```

The editor opens on a sample clip, `public/demo.mp4`. Videos aren't committed,
so on a fresh clone build it with `scripts/make_demo.sh` (macOS: it voices the
script with `say` over a drifting gradient and times the words).

Transcription needs Python with `faster-whisper` and `numpy`, plus `ffmpeg`.
The scripts look for Python in `$KINETIC_PYTHON`, then `./.venv`, then
`~/Projects/kinetic-venv`. To set one up:

```bash
python3 -m venv .venv && .venv/bin/pip install faster-whisper numpy
```

## Timestamp any clip

In the editor, drop a video on the page. From the terminal:

```bash
npm run words -- path/to/clip.mp4           # writes path/to/clip.words.json
npm run words -- clip.mov --model medium.en # slower, more accurate words
```

How the timing works (`scripts/transcribe.py`):

1. **faster-whisper** (`small.en` by default) transcribes with word timestamps.
2. **Calibrate.** Whisper runs early or late by a different amount on every
   recording. After a real pause the true start of a word is unambiguous (the
   silence ends), so the median offset at those pauses shifts every word.
3. **Snap.** Each boundary moves to what the audio does: a silence splits two
   words cleanly; in fast speech the nearest energy dip marks the boundary (a
   dip inside a word like be|cause loses to one near whisper's guess); starts
   and ends that sit in silence are trimmed back to the voice, and words still
   being spoken when whisper ends them are held.

`--raw` skips steps 2 and 3. `npm run bench:timing` measures accuracy against
synthetic speech with exactly known boundaries:

```
whisper  start 133ms (p90 198)  end 92ms (p90 158)
refined  start  41ms (p90 167)  end 45ms (p90 157)
```

Fix a word in the editor: click it to jump there, then edit its text or nudge
its start and end. Words the recognizer was unsure about have a wavy underline.
Export and Import move a words JSON in and out (the same format as `npm run words`).

## Looks

| Style | What it does |
| --- | --- |
| Mix | Picks a look per phrase: impact moves for 1–2 words, calm looks for slow phrases, caption looks otherwise |
| Pile | Condensed caps stack up line by line; small words tuck in as italic serif |
| Punch | Heavy outlined caps pop on with a bounce; the active word lights up |
| Highlight | A box glides from word to word as each is said |
| Editorial | Words rise out of a mask; the power word turns into an italic serif |
| Slam | One word at a time, with motion blur; power words shake the frame |
| Reveal | A bar of color wipes each word on |
| Cinematic | Tracked capitals breathe in out of blur, with a big serif accent |
| Glitch | Letters decode out of noise with an RGB split |
| Bounce | Every letter drops in on its own spring |

**Power words** are picked automatically (`src/lib/captions.ts`): words the
speaker holds, lands on before a pause, or that are long or numeric. About one
in seven qualifies. They get the accent color, and the camera punches in on them.

Accent, lower-third placement, sync offset (how far the type runs ahead of the
audio) and the camera punch are all in the editor's Look panel.

## Render

**Render MP4** in the editor writes to `public/exports/`. From the CLI, any
props file works, and the length follows the words and media:

```bash
npx remotion render src/remotion/index.ts KineticVideo out.mp4 --props=props.json
```

where `props.json` is `{ "words": [...], "styleId": "mix", "mediaSrc": "/uploads/clip.mp4", "mediaKind": "video", "mediaDuration": 12.3 }`
(media paths are relative to `public/`).

`scripts/sheet.sh props.json out` renders a quarter-size preview and a contact
sheet of frames, which is the quickest way to judge motion.

## Layout

- `src/remotion/motion.ts`: easing, springs, shake, noise
- `src/remotion/effects.tsx`: word-level effects (decode, RGB split, bounce letters, wipe, mask, track, flip)
- `src/remotion/styles/`: one file per look
- `src/remotion/theme.tsx`: accent, placement, sync offset, the shared stage
- `src/remotion/KineticVideo.tsx`: backdrop, camera, grain, style switching
- `src/lib/mix.ts`: how Mix splits phrases and picks looks
