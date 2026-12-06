"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { phraseSpans } from "@/lib/captions";
import { SPOKEN_MEDIA, SPOKEN_WORDS } from "@/lib/spoken";
import {
  MIX_STYLES,
  PILE_WORDS,
  SAMPLE_WORDS,
  STYLES,
  type MediaClip,
  type StyleId,
  type Word,
} from "@/lib/types";

const Preview = dynamic(() => import("@/components/Preview"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-sm text-neutral-400">
      Loading preview…
    </div>
  ),
});

export default function Home() {
  const [styleId, setStyleId] = useState<StyleId>("mix");
  const [words, setWords] = useState<Word[] | null>(SPOKEN_WORDS);
  const [media, setMedia] = useState<MediaClip | null>(SPOKEN_MEDIA);
  const [status, setStatus] = useState<string | null>(
    `${SPOKEN_WORDS.length} words, timed from the sample video.`,
  );
  const [busy, setBusy] = useState(false);

  const spoken =
    words ?? (styleId === "pile" ? PILE_WORDS : SAMPLE_WORDS);
  const phrases = phraseSpans(spoken);

  async function onVideo(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setStatus("Reading the video and timing each word…");
    const body = new FormData();
    body.append("file", file);
    try {
      const response = await fetch("/api/transcribe", { method: "POST", body });
      const data = (await response.json()) as {
        words?: Word[];
        mediaUrl?: string;
        mediaKind?: "video" | "audio";
        duration?: number;
        error?: string;
      };
      if (!response.ok || !data.words || !data.mediaUrl || !data.mediaKind) {
        setStatus(data.error ?? "Transcription failed.");
        return;
      }
      setWords(data.words);
      setMedia({
        src: data.mediaUrl,
        kind: data.mediaKind,
        duration: data.duration ?? 0,
      });
      setStyleId((current) => (current === "demo" ? "mix" : current));
      setStatus(`${data.words.length} words, timed from the video.`);
    } catch {
      setStatus("Transcription failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col bg-neutral-950 text-neutral-100">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Kinetic</h1>
          <p className="max-w-md text-sm text-neutral-400">
            Words stay white, with space between them. Mix changes the effect every phrase.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <label className="cursor-pointer rounded-full bg-white/10 px-3 py-1.5 text-sm text-neutral-200">
            {busy ? "Transcribing…" : "Add video"}
            <input
              type="file"
              accept="video/*,audio/*,.mp4,.mov,.m4v,.webm,.mkv,.mp3,.wav,.m4a"
              className="hidden"
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                void onVideo(file);
              }}
            />
          </label>
          {STYLES.map((style) => (
            <button
              key={style.id}
              type="button"
              onClick={() => setStyleId(style.id)}
              className={`rounded-full px-3 py-1.5 text-sm ${
                styleId === style.id
                  ? "bg-white text-neutral-950"
                  : "bg-white/10 text-neutral-200"
              }`}
            >
              {style.label}
            </button>
          ))}
        </div>
      </header>
      {styleId === "mix" ? (
        <div className="flex flex-wrap gap-2 px-6 pt-4">
          {phrases.map((phrase, index) => (
            <span
              key={`${phrase.start}-${index}`}
              className="rounded-full bg-white px-3 py-1 text-sm font-medium text-neutral-950"
            >
              {MIX_STYLES[index % MIX_STYLES.length]} · {phrase.words.map((word) => word.text).join(" ")}
            </span>
          ))}
        </div>
      ) : null}
      {status ? <p className="px-6 pt-3 text-sm text-neutral-400">{status}</p> : null}
      {words ? (
        <div className="flex flex-wrap gap-2 px-6 pt-3">
          {words.map((word, index) => (
            <span
              key={`${word.start}-${index}`}
              className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-neutral-300"
            >
              {word.text}
              <span className="ml-1 text-neutral-500">{word.start.toFixed(2)}s</span>
            </span>
          ))}
        </div>
      ) : null}
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="aspect-[9/16] h-[min(80vh,860px)] overflow-hidden rounded-2xl bg-neutral-950 shadow-2xl">
          <Preview styleId={styleId} words={words} media={media} />
        </div>
      </div>
    </main>
  );
}
