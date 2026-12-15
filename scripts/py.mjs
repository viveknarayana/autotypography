#!/usr/bin/env node
// Runs a Python script with the project's whisper environment:
// $KINETIC_PYTHON, ./.venv, ~/Projects/kinetic-venv, then python3.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export function findPython() {
  return (
    [
      process.env.KINETIC_PYTHON,
      path.join(root, ".venv", "bin", "python"),
      path.join(root, ".venv", "Scripts", "python.exe"),
      path.join(os.homedir(), "Projects", "kinetic-venv", "bin", "python"),
    ].find((candidate) => candidate && existsSync(candidate)) ?? "python3"
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [script, ...rest] = process.argv.slice(2);
  const result = spawnSync(findPython(), [path.join(root, script), ...rest], {
    stdio: "inherit",
    env: { ...process.env, PATH: `/opt/homebrew/bin${path.delimiter}${process.env.PATH ?? ""}` },
  });
  process.exit(result.status ?? 1);
}
