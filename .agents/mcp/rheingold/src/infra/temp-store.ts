/*
 * ---metadata---
 * type: app-source
 * @description: TempStore adapter with today's locations and file names (F9): <tmp>/rheingold-session/<key>.json, <tmp>/rheingold-read/<key>.txt, keys sanitised as before; hook debug flag <tmp>/rheingold-hook-debug and log <tmp>/rheingold-hook-debug.log.
 * @layer: infra
 * @depends: node:fs, node:os, node:path, kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S2)
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TempArea, TempStore } from "../kernel/index.ts";

const AREAS: Record<TempArea, { dir: string; ext: string }> = {
  session: { dir: "rheingold-session", ext: "json" },
  read: { dir: "rheingold-read", ext: "txt" }
};

/** Same key rule as hooks/session-gate.ts stateFile and hooks/checks.ts seenFile. */
export const safeKey = (key: string): string => key.replace(/[^A-Za-z0-9_-]/g, "_") || "unknown";

export function createTempStore(base: string = tmpdir()): TempStore {
  const file = (area: TempArea, key: string, create: boolean) => {
    const dir = join(base, AREAS[area].dir);
    if (create) mkdirSync(dir, { recursive: true });
    return join(dir, `${safeKey(key)}.${AREAS[area].ext}`);
  };
  return {
    read: (area, key) => {
      const path = file(area, key, false);
      try {
        return existsSync(path) ? readFileSync(path, "utf8") : undefined;
      } catch {
        return undefined;
      }
    },
    write: (area, key, text) => writeFileSync(file(area, key, true), text),
    append: (area, key, text) => appendFileSync(file(area, key, true), text),
    debugOn: () => existsSync(join(base, "rheingold-hook-debug")),
    debugAppend: (line) => appendFileSync(join(base, "rheingold-hook-debug.log"), line.endsWith("\n") ? line : `${line}\n`)
  };
}
