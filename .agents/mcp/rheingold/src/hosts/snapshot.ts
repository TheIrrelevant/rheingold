/*
 * ---metadata---
 * type: app-source
 * @description: EditSnapshot over Fs: the text of a file before an edit lands. Missing file -> undefined; an existing file that cannot be read throws, as the readFileSync calls it replaces did (the hook then fails open). Until S9 the legacy hook files call it directly.
 * @layer: data
 * @depends: kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7a)
 */
import type { EditSnapshot, Fs } from "../kernel/index.ts";

export function createEditSnapshot(fs: Fs): EditSnapshot {
  return {
    before: (path) => {
      if (!fs.exists(path)) return undefined;
      const text = fs.read(path);
      if (text === undefined) throw new Error(`Cannot read ${path}`);
      return text;
    }
  };
}
