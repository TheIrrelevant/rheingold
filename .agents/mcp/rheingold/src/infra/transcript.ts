/*
 * ---metadata---
 * type: app-source
 * @description: Transcript adapter: reads only the tail of a large JSONL transcript (as hooks/advisor-budget.ts readTail) or the whole text (as hooks/spawn-watch.ts); undefined when the file is missing.
 * @layer: infra
 * @depends: node:fs, kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S2)
 */
import { closeSync, existsSync, fstatSync, openSync, readFileSync, readSync } from "node:fs";
import type { Transcript } from "../kernel/index.ts";

export function createTranscript(): Transcript {
  return {
    tail: (path, bytes) => {
      if (!existsSync(path)) return undefined;
      const fd = openSync(path, "r");
      try {
        const size = fstatSync(fd).size;
        const length = Math.min(size, bytes);
        const buffer = Buffer.alloc(length);
        readSync(fd, buffer, 0, length, size - length);
        return buffer.toString("utf8");
      } finally {
        closeSync(fd);
      }
    },
    text: (path) => (existsSync(path) ? readFileSync(path, "utf8") : undefined)
  };
}
