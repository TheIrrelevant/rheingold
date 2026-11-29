/*
 * ---metadata---
 * type: app-source
 * @description: Hook debug trace sink: appends one line to <tmpdir>/rheingold-hook-debug.log, only while the flag file <tmpdir>/rheingold-hook-debug exists.
 * @layer: infra
 * @depends: none
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (MCP close-out B1): moved from hook.ts trace
 */
import { appendFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Returns a writer when tracing is switched on, undefined otherwise (the caller then builds no line). */
export function createTraceSink(dir: string = tmpdir()): ((line: string) => void) | undefined {
  if (!existsSync(join(dir, "rheingold-hook-debug"))) return undefined;
  return (line) => appendFileSync(join(dir, "rheingold-hook-debug.log"), `${line}\n`);
}
