/*
 * ---metadata---
 * type: app-source
 * @description: ExperienceStore over the Fs and Paths ports: every .md under <root>/.agents/experience in recursive listing order, writes that create their folders.
 * @layer: data
 * @depends: kernel/ports.ts, features/experience/logic.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a)
 */
import type { Fs, Paths } from "../../kernel/index.ts";
import type { ExperienceStore } from "./logic.ts";

export function createExperienceStore(fs: Fs, paths: Paths): ExperienceStore {
  const dir = paths.join(paths.root, ".agents", "experience");
  return {
    files: () => fs.listDeep(dir).filter((name) => name.endsWith(".md")).map((name) => paths.join(dir, name)),
    read: (path) => {
      const text = fs.read(path);
      if (text === undefined) throw new Error(`Cannot read ${path}`);
      return text;
    },
    exists: (rel) => fs.exists(paths.join(paths.root, rel)),
    write: (rel, text) => {
      const file = paths.join(paths.root, rel);
      fs.mkdir(paths.dirname(file));
      fs.write(file, text);
    },
    relative: (path) => paths.relative(paths.root, path)
  };
}
