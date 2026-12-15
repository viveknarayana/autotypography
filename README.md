<div align="center">

<img src="docs/hero.gif" width="270" alt="Kinetic typography generated from the demo clip" />

# autotypography

**Drop in any video. Every spoken word gets timed, then animated.**

Free, open source, runs on your machine. No watermark, no credits, no upload.

</div>

---

autotypography turns speech into motion-designed type. It transcribes your clip,
times each word to the audio (to within about 40ms), works out which words
carry the weight, and animates them in one of ten looks. Mix picks a
different look for every phrase based on how it's spoken.

<p align="center"><img src="docs/looks.png" alt="The nine looks: Pile, Punch, Highlight, Editorial, Slam, Reveal, Cinematic, Glitch, Bounce" /></p>

## Quick start

You need **Node 20+**, **Python 3.9+**, and **ffmpeg** (`brew install ffmpeg` on
macOS, `sudo apt install ffmpeg` on Ubuntu, `winget install ffmpeg` on Windows).

```bash
git clone https://github.com/viveknarayana/autotypography.git
cd autotypography
npm install
npm run setup      # Python env + speech model, one time (~500MB)
npm run dev        # open http://localhost:3000
```

The editor opens on a sample clip. Drag your own video onto the page, wait a few
seconds while it's transcribed, then pick a look and hit **Render MP4**.

<p align="center"><img src="docs/editor.png" alt="The editor: preview, mix plan, and word timings" /></p>

## What it does

- **Times every word.** Speech recognition, then a pass that snaps each word to the real audio. See [timing](#how-the-timing-works).
- **Finds the words that matter.** Words the speaker holds, lands on before a pause, or that are long or numeric become *power words*: about one in seven. They get the accent color, and the camera punches in on them.
- **Ten looks**, plus **Mix**, which gives impact moves to short punchy phrases, calm looks to slow ones, and caption looks to everything else.
- **Lets you fix anything.** Click a word to jump to it and fix its text or nudge its timing. Words the recognizer wasn't sure about are underlined.
- **Renders real video**: 1080×1920 at 60fps with the original audio.
- **Has knobs that matter**: accent color, center or lower third (to keep a face clear), a sync offset, and the camera punch on or off.

### The looks

| Look | What it does |
| --- | --- |
| **Mix** | A look per phrase, chosen from how the phrase is spoken |
| **Pile** | Condensed caps stack up line by line; small words tuck in as italic serif |
| **Punch** | Heavy outlined caps pop on with a bounce; the active word lights up |
| **Highlight** | A box glides from word to word as each is said |
| **Editorial** | Words rise out of a mask; the power word turns into an italic serif |
| **Slam** | One word at a time, with motion blur; power words shake the frame |
| **Reveal** | A bar of color wipes each word on |
| **Cinematic** | Tracked capitals breathe in out of blur, with a big serif accent |
| **Glitch** | Letters decode out of noise with an RGB split |
| **Bounce** | Every letter drops in on its own spring |
| **Demo** | A reel of all sixteen word-level moves |

## From the command line

Timestamp any clip without opening the editor:

```bash
npm run words -- path/to/clip.mp4            # writes path/to/clip.words.json
npm run words -- clip.mov --model medium.en  # slower, more accurate words
npm run words -- clip.mp4 --model small      # non-English speech
npm run words -- clip.mp4 --hints "Remotion, Kai"  # spell names and jargon right
```

Render without the editor. Media paths are relative to `public/`:

```bash
npx remotion render src/remotion/index.ts KineticVideo out.mp4 --props=props.json
```

```json
{
  "words": [{ "text": "hello", "start": 0.3, "end": 0.62 }],
  "styleId": "mix",
  "mediaSrc": "/uploads/clip.mp4",
  "mediaKind": "video",
  "mediaDuration": 12.3,
  "accent": "#FFD60A",
  "placement": "lower"
}
```

`npm run studio` opens Remotion Studio for frame-by-frame work.

## How the timing works

Speech recognizers place words loosely. Whisper's word timestamps drift by
100–250ms, which is enough for type to feel late or early. `scripts/transcribe.py`
fixes that in three steps:

1. **Transcribe** with [faster-whisper](https://github.com/SYSTRAN/faster-whisper) (`small.en` by default).
2. **Calibrate.** How early or late whisper runs differs from one recording to the next. After a real pause, a word's true start is unambiguous (the silence ends), so the median offset at those pauses shifts every word.
3. **Snap.** A silence splits two words cleanly. In fast speech, the nearest dip in loudness marks the boundary. Dips inside a word, like *be|cause*, lose to one near whisper's guess. Starts and ends that land in silence are trimmed back to the voice.

`npm run bench:timing` checks this against synthetic speech where every
boundary is known exactly:

```
              mean start error    mean end error
whisper       133ms               92ms
refined        41ms               45ms
```

On a second voice, start error drops from 176ms to 40ms. Words that run into
each other with no pause are still the hardest case (about 10% stay 150ms+ off);
fix those in the editor.

## Configuration

| Variable | Default | What it does |
| --- | --- | --- |
| `AUTOTYPOGRAPHY_MODEL` | `small.en` | Any faster-whisper model: `base.en` (fast), `medium.en` (accurate), `small` (multilingual) |
| `AUTOTYPOGRAPHY_PYTHON` | `.venv/bin/python` | Python with faster-whisper installed |
| `FFMPEG` | `ffmpeg` on PATH | Path to ffmpeg |

## Project layout

```
scripts/transcribe.py        speech → word timings, with calibration and snapping
scripts/bench_timing.py      timing accuracy against ground truth
src/lib/captions.ts          line grouping and power-word picking
src/lib/mix.ts               how Mix splits phrases and picks looks
src/remotion/motion.ts       easing, springs, shake, noise
src/remotion/effects.tsx     word-level effects: decode, RGB split, bounce, wipe, mask, track, flip
src/remotion/styles/         one file per look
src/remotion/KineticVideo.tsx  backdrop, camera, grain, look switching
src/app/                     the editor and its transcribe/render API
```

Adding a look means writing one component in `src/remotion/styles/` that takes
`words` and reads the clock with `useClock()`, then registering it in
`KineticVideo.tsx` and `src/lib/types.ts`.

## Notes

- **Tested on macOS (Apple Silicon).** Linux should work the same way; Windows paths are handled but untested.
- **Everything runs locally.** Uploads land in `public/uploads/` and renders in `public/exports/`; both are git-ignored.
- **The sample clip** (`public/demo.mp4`) is a synthetic voice over a gradient. `scripts/make_demo.sh` rebuilds it (macOS).
- **Output is vertical 1080×1920.** Other aspect ratios aren't supported yet.
- **Licensing.** autotypography is MIT. It's built on [Remotion](https://www.remotion.dev), which has its own [license](https://www.remotion.dev/docs/license): free for individuals, non-profits and companies of up to 3 people; larger companies need a Remotion company license.

## License

[MIT](LICENSE)
