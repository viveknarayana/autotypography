import { spawn } from "child_process";
import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import os from "os";
import path from "path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

type Job = {
  status: "rendering" | "done" | "error";
  progress: number;
  url?: string;
  error?: string;
  log: string;
};

// Jobs live as long as the dev server does; that's enough for a local tool.
const jobs: Map<string, Job> =
  ((globalThis as { __autotypographyJobs?: Map<string, Job> }).__autotypographyJobs ??= new Map());

export async function POST(request: Request) {
  const props = (await request.json()) as { words?: unknown[]; mediaSrc?: string };
  if (!Array.isArray(props.words) || props.words.length === 0) {
    return NextResponse.json({ error: "Nothing to render." }, { status: 400 });
  }
  if (props.mediaSrc && !/^\/[\w./-]+$/.test(props.mediaSrc)) {
    return NextResponse.json({ error: "Media must be a file in public/." }, { status: 400 });
  }
  const id = randomUUID().slice(0, 8);
  const root = process.cwd();
  const propsPath = path.join(os.tmpdir(), `autotypography-props-${id}.json`);
  await writeFile(propsPath, JSON.stringify(props));
  await mkdir(path.join(root, "public", "exports"), { recursive: true });
  const outName = `autotypography-${id}.mp4`;
  const job: Job = { status: "rendering", progress: 0, log: "" };
  jobs.set(id, job);

  const child = spawn(
    path.join(root, "node_modules", ".bin", "remotion"),
    ["render", "src/remotion/index.ts", "KineticVideo", path.join("public", "exports", outName), `--props=${propsPath}`],
    { cwd: root, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, FORCE_COLOR: "0" } },
  );
  const onData = (chunk: Buffer) => {
    const text = chunk.toString();
    job.log = (job.log + text).slice(-4000);
    const matches = [...text.matchAll(/(\d+)\/(\d+)/g)];
    const last = matches[matches.length - 1];
    if (last) {
      const done = Number(last[1]);
      const total = Number(last[2]);
      if (total > 0) job.progress = Math.max(job.progress, Math.min(0.99, done / total));
    }
  };
  child.stdout.on("data", onData);
  child.stderr.on("data", onData);
  child.on("close", (code) => {
    if (code === 0) {
      job.status = "done";
      job.progress = 1;
      job.url = `/exports/${outName}`;
    } else {
      job.status = "error";
      job.error = job.log.split("\n").filter(Boolean).slice(-6).join("\n") || `Render failed (${code}).`;
    }
  });
  child.on("error", (error) => {
    job.status = "error";
    job.error = error.message;
  });

  return NextResponse.json({ id });
}

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const job = jobs.get(id);
  if (!job) return NextResponse.json({ error: "No such render." }, { status: 404 });
  const { log: _log, ...rest } = job;
  return NextResponse.json(rest);
}
