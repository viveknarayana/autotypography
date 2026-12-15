"use client";

import type { PlayerRef } from "@remotion/player";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { powerWordKeys, spokenText } from "@/lib/captions";
import { mixPlan } from "@/lib/mix";
import { SPOKEN_MEDIA, SPOKEN_WORDS } from "@/lib/spoken";
import {
  ACCENTS,
  FPS,
  STYLES,
  type MediaClip,
  type Placement,
  type StyleId,
  type Word,
} from "@/lib/types";
import type { KineticVideoProps } from "@/remotion/KineticVideo";

const Preview = dynamic(() => import("@/components/Preview"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-sm text-neutral-500">Loading preview…</div>
  ),
});

const STYLE_LABEL = Object.fromEntries(STYLES.map((style) => [style.id, style.label])) as Record<StyleId, string>;

type RenderState =
  | { status: "idle" }
  | { status: "rendering"; id: string; progress: number }
  | { status: "done"; url: string }
  | { status: "error"; message: string };

function Section({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="border-b border-white/[0.06] px-5 py-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

export default function Home() {
  const [styleId, setStyleId] = useState<StyleId>("mix");
  const [words, setWords] = useState<Word[]>(SPOKEN_WORDS);
  const [media, setMedia] = useState<MediaClip | null>(SPOKEN_MEDIA);
  const [accent, setAccent] = useState(ACCENTS[0].value);
  const [placement, setPlacement] = useState<Placement>("center");
  const [lead, setLead] = useState(0.03);
  const [camera, setCamera] = useState(true);
  const [status, setStatus] = useState<string>("Sample clip, timed automatically. Drop any video to time its words.");
  const [busy, setBusy] = useState(false);
  const [hints, setHints] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [current, setCurrent] = useState(-1);
  const [render, setRender] = useState<RenderState>({ status: "idle" });
  const playerRef = useRef<PlayerRef>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const plan = useMemo(() => mixPlan(words), [words]);
  const power = useMemo(() => powerWordKeys(words), [words]);

  const props: KineticVideoProps = {
    words,
    styleId,
    mediaSrc: media?.src,
    mediaKind: media?.kind,
    mediaDuration: media?.duration,
    accent,
    placement,
    lead,
    camera,
  };

  // Follow playback in the transcript.
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const onFrame = (event: { detail: { frame: number } }) => {
      const time = event.detail.frame / FPS + lead;
      let index = -1;
      for (let i = 0; i < words.length; i++) {
        if (words[i].start <= time) index = i;
        else break;
      }
      setCurrent(index);
    };
    player.addEventListener("frameupdate", onFrame);
    return () => player.removeEventListener("frameupdate", onFrame);
  });

  useEffect(() => {
    if (!busy) return;
    const started = Date.now();
    const timer = setInterval(() => setElapsed((Date.now() - started) / 1000), 200);
    return () => clearInterval(timer);
  }, [busy]);

  const seek = useCallback((seconds: number) => {
    playerRef.current?.seekTo(Math.max(0, Math.round(seconds * FPS)));
  }, []);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setElapsed(0);
    setRender({ status: "idle" });
    setStatus(`Transcribing ${file.name}…`);
    const body = new FormData();
    body.append("file", file);
    if (hints.trim()) body.append("hints", hints.trim());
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
      setMedia({ src: data.mediaUrl, kind: data.mediaKind, duration: data.duration ?? 0 });
      setSelected(null);
      setStyleId((value) => (value === "demo" ? "mix" : value));
      const unsure = data.words.filter((word) => (word.conf ?? 1) < 0.5).length;
      setStatus(
        `${data.words.length} words timed from ${file.name}` + (unsure ? ` · ${unsure} to double-check` : ""),
      );
    } catch {
      setStatus("Transcription failed. Is the dev server running?");
    } finally {
      setBusy(false);
    }
  }

  function updateWord(index: number, patch: Partial<Word>) {
    setWords((list) => list.map((word, i) => (i === index ? { ...word, ...patch, conf: undefined } : word)));
  }

  function deleteWord(index: number) {
    setWords((list) => list.filter((_, i) => i !== index));
    setSelected(null);
  }

  function mergeNext(index: number) {
    setWords((list) => {
      const next = list[index + 1];
      if (!next) return list;
      const merged = { text: `${list[index].text} ${next.text}`, start: list[index].start, end: next.end };
      return [...list.slice(0, index), merged, ...list.slice(index + 2)];
    });
  }

  function exportWords() {
    const blob = new Blob([JSON.stringify(words, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "words.json";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  async function importWords(file: File | undefined) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Word[] | { words: Word[] };
      const list = Array.isArray(parsed) ? parsed : parsed.words;
      if (!Array.isArray(list) || !list.every((w) => typeof w.text === "string" && w.end > w.start)) {
        throw new Error("bad");
      }
      setWords(list);
      setSelected(null);
      setStatus(`${list.length} words imported from ${file.name}`);
    } catch {
      setStatus("That file isn't a words JSON (an array of {text, start, end}).");
    }
  }

  async function startRender() {
    setRender({ status: "rendering", id: "", progress: 0 });
    const response = await fetch("/api/render", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(props),
    });
    const data = (await response.json()) as { id?: string; error?: string };
    if (!data.id) {
      setRender({ status: "error", message: data.error ?? "Render failed." });
      return;
    }
    const id = data.id;
    setRender({ status: "rendering", id, progress: 0 });
    const poll = async () => {
      const res = await fetch(`/api/render?id=${id}`);
      const job = (await res.json()) as { status: string; progress: number; url?: string; error?: string };
      if (job.status === "done" && job.url) setRender({ status: "done", url: job.url });
      else if (job.status === "error") setRender({ status: "error", message: job.error ?? "Render failed." });
      else {
        setRender({ status: "rendering", id, progress: job.progress });
        setTimeout(poll, 700);
      }
    };
    setTimeout(poll, 700);
  }

  const chosen = selected !== null ? words[selected] : null;

  return (
    <main
      className="flex h-screen flex-col overflow-hidden bg-[#0a0a0b] text-neutral-100"
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget === event.target) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        void onFile(event.dataTransfer.files?.[0]);
      }}
    >
      <header className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3">
        <div className="flex items-baseline gap-3">
          <h1 className="text-[15px] font-semibold tracking-tight">
            autotypography<span style={{ color: accent }}>.</span>
          </h1>
          <p className="hidden text-xs text-neutral-500 sm:block">Kinetic typography timed to any clip</p>
        </div>
        <div className="flex items-center gap-2">
          <label
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              busy ? "bg-white/5 text-neutral-500" : "bg-white text-neutral-950 hover:bg-neutral-200"
            }`}
          >
            {busy ? `Transcribing… ${elapsed.toFixed(0)}s` : "Upload video"}
            <input
              type="file"
              accept="video/*,audio/*,.mp4,.mov,.m4v,.webm,.mkv,.mp3,.wav,.m4a"
              className="hidden"
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                void onFile(file);
              }}
            />
          </label>
          {render.status === "rendering" ? (
            <span className="rounded-lg bg-white/5 px-3 py-1.5 text-xs tabular-nums text-neutral-300">
              Rendering {Math.round(render.progress * 100)}%
            </span>
          ) : render.status === "done" ? (
            <a
              href={render.url}
              download
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-neutral-950"
              style={{ background: accent }}
            >
              Download MP4
            </a>
          ) : (
            <button
              type="button"
              onClick={() => void startRender()}
              className="rounded-lg bg-white/[0.08] px-3 py-1.5 text-xs font-medium text-neutral-200 hover:bg-white/[0.14]"
            >
              Render MP4
            </button>
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <div className="relative flex min-w-0 flex-1 flex-col items-center justify-center gap-3 p-6">
          <div className="aspect-[9/16] h-full max-h-[calc(100vh-150px)] overflow-hidden rounded-2xl bg-black shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/[0.06]">
            <Preview props={props} mediaDuration={media?.duration ?? 0} playerRef={playerRef} />
          </div>
          <p className="max-w-md text-center text-xs text-neutral-500">{status}</p>
          {render.status === "error" ? (
            <pre className="max-w-xl whitespace-pre-wrap text-[11px] text-red-400">{render.message}</pre>
          ) : null}
          {dragging ? (
            <div
              className="pointer-events-none absolute inset-4 grid place-items-center rounded-3xl border-2 border-dashed text-sm font-medium"
              style={{ borderColor: accent, color: accent, background: "rgba(10,10,11,0.85)" }}
            >
              Drop a video to time its words
            </div>
          ) : null}
        </div>

        <aside className="flex w-[400px] shrink-0 flex-col overflow-y-auto border-l border-white/[0.06] bg-[#0d0d0f]">
          <Section title="Transcription">
            <input
              value={hints}
              onChange={(event) => setHints(event.target.value)}
              placeholder="Names or jargon in your clip, e.g. Remotion, Kai"
              className="w-full rounded-lg bg-white/[0.04] px-3 py-2 text-xs outline-none ring-1 ring-white/[0.06] placeholder:text-neutral-600 focus:ring-white/20"
            />
            <p className="mt-1.5 text-[11px] text-neutral-600">
              Used on your next upload, so unusual words come out spelled right.
            </p>
          </Section>

          <Section title="Style">
            <div className="grid grid-cols-2 gap-1.5">
              {STYLES.map((style) => (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => setStyleId(style.id)}
                  className={`rounded-lg border px-3 py-2 text-left transition ${
                    styleId === style.id
                      ? "border-white/30 bg-white/[0.08]"
                      : "border-white/[0.05] bg-white/[0.02] hover:bg-white/[0.05]"
                  }`}
                >
                  <div className="text-[13px] font-medium">{style.label}</div>
                  <div className="text-[11px] leading-snug text-neutral-500">{style.hint}</div>
                </button>
              ))}
            </div>
          </Section>

          <Section title="Look">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-neutral-400">Accent</span>
                <div className="flex gap-1.5">
                  {ACCENTS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      title={option.name}
                      onClick={() => setAccent(option.value)}
                      className={`h-6 w-6 rounded-full transition ${
                        accent === option.value ? "ring-2 ring-white ring-offset-2 ring-offset-[#0d0d0f]" : ""
                      }`}
                      style={{ background: option.value }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-neutral-400">Position</span>
                <div className="flex rounded-lg bg-white/[0.04] p-0.5">
                  {(["center", "lower"] as Placement[]).map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setPlacement(value)}
                      className={`rounded-md px-3 py-1 text-xs capitalize ${
                        placement === value ? "bg-white/[0.12] text-white" : "text-neutral-500"
                      }`}
                    >
                      {value === "lower" ? "Lower third" : "Center"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="shrink-0 text-xs text-neutral-400">Sync</span>
                <input
                  type="range"
                  min={-0.25}
                  max={0.25}
                  step={0.01}
                  value={lead}
                  onChange={(event) => setLead(Number(event.target.value))}
                  className="w-full"
                  style={{ accentColor: accent }}
                />
                <span className="w-16 shrink-0 text-right text-xs tabular-nums text-neutral-400">
                  {lead >= 0 ? "+" : ""}
                  {Math.round(lead * 1000)}ms
                </span>
              </div>
              <label className="flex items-center justify-between text-xs text-neutral-400">
                Camera punch on power words
                <input
                  type="checkbox"
                  checked={camera}
                  onChange={(event) => setCamera(event.target.checked)}
                  style={{ accentColor: accent }}
                />
              </label>
            </div>
          </Section>

          {styleId === "mix" ? (
            <Section title="Mix plan">
              <div className="flex flex-col gap-1">
                {plan.map((phrase, index) => (
                  <button
                    key={`${phrase.start}-${index}`}
                    type="button"
                    onClick={() => seek(phrase.start)}
                    className="flex items-baseline gap-2 rounded-md px-2 py-1 text-left hover:bg-white/[0.04]"
                  >
                    <span className="w-20 shrink-0 text-[11px] font-medium" style={{ color: accent }}>
                      {STYLE_LABEL[phrase.styleId]}
                    </span>
                    <span className="truncate text-xs text-neutral-400">
                      {phrase.words.map((word) => word.text).join(" ")}
                    </span>
                  </button>
                ))}
              </div>
            </Section>
          ) : null}

          <Section
            title={`Words · ${words.length}`}
            right={
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => importRef.current?.click()}
                  className="rounded-md px-2 py-0.5 text-[11px] text-neutral-400 hover:bg-white/[0.06]"
                >
                  Import
                </button>
                <button
                  type="button"
                  onClick={exportWords}
                  className="rounded-md px-2 py-0.5 text-[11px] text-neutral-400 hover:bg-white/[0.06]"
                >
                  Export
                </button>
                <input
                  ref={importRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    void importWords(file);
                  }}
                />
              </div>
            }
          >
            <div className="flex flex-wrap gap-1">
              {words.map((word, index) => {
                const isPower = power.has(`${word.start}:${spokenText(word.text)}`);
                const unsure = (word.conf ?? 1) < 0.5;
                return (
                  <button
                    key={`${word.start}-${index}`}
                    type="button"
                    onClick={() => {
                      setSelected(index === selected ? null : index);
                      seek(word.start);
                    }}
                    title={`${word.start.toFixed(2)}–${word.end.toFixed(2)}s${word.conf !== undefined ? ` · ${Math.round(word.conf * 100)}% sure` : ""}`}
                    className={`rounded-md px-1.5 py-0.5 text-[13px] transition ${
                      index === selected
                        ? "bg-white text-neutral-950"
                        : index === current
                          ? "bg-white/[0.16] text-white"
                          : "bg-white/[0.04] text-neutral-300 hover:bg-white/[0.08]"
                    } ${unsure ? "underline decoration-red-400/80 decoration-wavy underline-offset-4" : ""}`}
                    style={isPower && index !== selected ? { color: accent } : undefined}
                  >
                    {word.text}
                  </button>
                );
              })}
            </div>
            {chosen && selected !== null ? (
              <div className="mt-3 flex flex-col gap-2 rounded-xl bg-white/[0.04] p-3">
                <input
                  value={chosen.text}
                  onChange={(event) => updateWord(selected, { text: event.target.value })}
                  className="rounded-md bg-black/40 px-2 py-1.5 text-sm outline-none ring-1 ring-white/10 focus:ring-white/30"
                />
                <div className="grid grid-cols-2 gap-2">
                  {(["start", "end"] as const).map((field) => (
                    <div key={field} className="flex items-center gap-1">
                      <span className="w-9 text-[11px] text-neutral-500">{field}</span>
                      <button
                        type="button"
                        className="rounded bg-white/[0.06] px-1.5 text-xs"
                        onClick={() => updateWord(selected, { [field]: Math.max(0, +(chosen[field] - 0.02).toFixed(3)) })}
                      >
                        −
                      </button>
                      <input
                        type="number"
                        step={0.01}
                        value={chosen[field]}
                        onChange={(event) => updateWord(selected, { [field]: Number(event.target.value) })}
                        className="w-16 rounded bg-black/40 px-1 py-0.5 text-center text-xs tabular-nums outline-none"
                      />
                      <button
                        type="button"
                        className="rounded bg-white/[0.06] px-1.5 text-xs"
                        onClick={() => updateWord(selected, { [field]: +(chosen[field] + 0.02).toFixed(3) })}
                      >
                        +
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      seek(chosen.start - 0.4);
                      playerRef.current?.play();
                    }}
                    className="rounded-md bg-white/[0.06] px-2 py-1 hover:bg-white/[0.1]"
                  >
                    Play from here
                  </button>
                  <button
                    type="button"
                    onClick={() => mergeNext(selected)}
                    className="rounded-md bg-white/[0.06] px-2 py-1 hover:bg-white/[0.1]"
                  >
                    Merge with next
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteWord(selected)}
                    className="ml-auto rounded-md px-2 py-1 text-red-400 hover:bg-red-500/10"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-[11px] leading-relaxed text-neutral-600">
                Click a word to jump to it and fix its text or timing. Accent words are the power words; wavy
                underlines mark words the recognizer wasn&apos;t sure about.
              </p>
            )}
          </Section>
        </aside>
      </div>
    </main>
  );
}
