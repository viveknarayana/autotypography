import { spawn } from "child_process";
import { randomUUID } from "crypto";
import { existsSync } from "fs";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "fs/promises";
import os from "os";
import path from "path";
import { NextResponse } from "next/server";
import type { Word } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 600;

const MAX_BYTES = 400 * 1024 * 1024;
const VIDEO_EXT = new Set([".mp4", ".mov", ".m4v", ".webm", ".mkv", ".avi"]);

function pythonBin(): string {
  const candidates = [
    process.env.AUTOTYPOGRAPHY_PYTHON,
    path.join(process.cwd(), ".venv", "bin", "python"),
    path.join(process.cwd(), ".venv", "Scripts", "python.exe"),
    "python3",
  ].filter((value): value is string => Boolean(value));
  return (
    candidates.find((candidate) => candidate === "python3" || existsSync(candidate)) ??
    "python3"
  );
}

function ffmpegBin(): string {
  const candidate = process.env.FFMPEG ?? "/opt/homebrew/bin/ffmpeg";
  return existsSync(candidate) ? candidate : "ffmpeg";
}

function ffprobeBin(): string {
  const ffmpeg = ffmpegBin();
  const sibling = path.join(path.dirname(ffmpeg), "ffprobe");
  return existsSync(sibling) ? sibling : "ffprobe";
}

function run(command: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    child.stdout.on("data", (chunk: Buffer) => {
      out += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      err += chunk.toString();
    });
    child.on("error", (error) => reject(error));
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(err.trim() || `${path.basename(command)} failed (${code}).`));
        return;
      }
      resolve(out.trim());
    });
  });
}

function runTranscribe(mediaPath: string, hints: string): Promise<Word[]> {
  const script = path.join(process.cwd(), "scripts", "transcribe.py");
  const model = process.env.AUTOTYPOGRAPHY_MODEL ?? "small.en";
  return new Promise((resolve, reject) => {
    const child = spawn(pythonBin(), [script, mediaPath, "--model", model, ...(hints ? ["--hints", hints] : [])], {
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, PATH: `${path.dirname(ffmpegBin())}${path.delimiter}${process.env.PATH ?? ""}` },
    });
    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error("Transcription took too long."));
    }, 600_000);
    child.stdout.on("data", (chunk: Buffer) => {
      out += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      err += chunk.toString();
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        reject(new Error(err.trim() || `Transcription failed (${code}).`));
        return;
      }
      try {
        const parsed = JSON.parse(out) as Word[];
        if (!Array.isArray(parsed)) {
          reject(new Error("Transcription returned an unexpected result."));
          return;
        }
        resolve(
          parsed.filter(
            (word) =>
              word &&
              typeof word.text === "string" &&
              word.text.trim().length > 0 &&
              Number.isFinite(word.start) &&
              Number.isFinite(word.end) &&
              word.end > word.start,
          ),
        );
      } catch {
        reject(new Error("Transcription returned invalid JSON."));
      }
    });
  });
}

async function mediaDuration(filePath: string): Promise<number> {
  const raw = await run(ffprobeBin(), [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "csv=p=0",
    filePath,
  ]);
  const duration = Number(raw);
  return Number.isFinite(duration) ? duration : 0;
}

export async function POST(request: Request) {
  const form = await request.formData();
  const media = form.get("file") ?? form.get("audio");
  const hints = String(form.get("hints") ?? "").replace(/[^\p{L}\p{N} ,'.-]/gu, "").slice(0, 300).trim();
  if (!(media instanceof File)) {
    return NextResponse.json({ error: "Choose a video or audio file." }, { status: 400 });
  }
  if (media.size === 0 || media.size > MAX_BYTES) {
    return NextResponse.json({ error: "That file needs to be under 400MB." }, { status: 400 });
  }

  const dir = await mkdtemp(path.join(os.tmpdir(), "autotypography-"));
  const ext = path.extname(media.name).toLowerCase() || ".bin";
  const sourcePath = path.join(dir, `source${ext}`);
  try {
    await writeFile(sourcePath, Buffer.from(await media.arrayBuffer()));
    const words = await runTranscribe(sourcePath, hints);
    if (words.length === 0) {
      return NextResponse.json({ error: "No words found in that video." }, { status: 422 });
    }

    const id = randomUUID();
    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });
    const storedName = `${id}${VIDEO_EXT.has(ext) || ext === ".mp3" || ext === ".wav" || ext === ".m4a" ? ext : ".mp4"}`;
    await copyFile(sourcePath, path.join(uploadDir, storedName));
    const duration = await mediaDuration(sourcePath);
    const mediaKind = VIDEO_EXT.has(ext) ? "video" : "audio";

    return NextResponse.json({
      words,
      mediaUrl: `/uploads/${storedName}`,
      mediaKind,
      duration,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Transcription failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
