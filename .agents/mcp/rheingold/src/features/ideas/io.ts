/*
 * ---metadata---
 * type: app-source
 * @description: IdeaStore over the Fs and Paths ports.
 * @layer: data
 * @depends: kernel/ports.ts, features/ideas/logic.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5b)
 */
import type { Fs, Paths } from "../../kernel/index.ts";
import type { IdeaStore } from "./logic.ts";

export function createIdeaStore(fs: Fs, paths: Paths): IdeaStore {
  const at = (rel: string) => paths.join(paths.root, rel);
  return {
    files: (folder) => (fs.exists(at(folder)) ? fs.list(at(folder)).filter((name) => fs.stat(paths.join(at(folder), name))?.isFile === true) : []),
    read: (rel) => {
      const text = fs.read(at(rel));
      if (text === undefined) throw new Error(`Cannot read ${rel}`);
      return text;
    },
    analyses: (folder) => {
      const dir = paths.join(at(folder), "analysis");
      return fs.exists(dir) ? fs.list(dir) : [];
    }
  };
}
