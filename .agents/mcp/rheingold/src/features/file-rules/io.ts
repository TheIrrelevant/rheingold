/*
 * ---metadata---
 * type: app-source
 * @description: FileText over Fs and SeenList over TempStore (area "read": <tmpdir>/rheingold-read/<session>.txt, one path per line, F9), same files as hooks/checks.ts used.
 * @layer: data
 * @depends: kernel/ports.ts, features/file-rules/logic.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7a): moved from hooks/checks.ts
 */
import type { Fs, TempStore } from "../../kernel/index.ts";
import type { FileText, SeenList } from "./logic.ts";

export function createFileText(fs: Fs): FileText {
  return { read: (path) => (fs.exists(path) ? fs.read(path) : undefined) };
}

export function createSeenList(temp: TempStore): SeenList {
  return {
    has: (session, path) => (temp.read("read", session) ?? "").split("\n").includes(path),
    add: (session, path) => temp.append("read", session, `${path}\n`)
  };
}
