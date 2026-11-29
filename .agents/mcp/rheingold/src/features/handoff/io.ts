/*
 * ---metadata---
 * type: app-source
 * @description: HandoffStore over the Fs and Paths ports: <root>/.agents/handoff/<slug>.md, link targets resolved against the workspace root and shown relative to the handoff folder.
 * @layer: data
 * @depends: kernel/ports.ts, features/handoff/logic.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a)
 */
import type { Fs, Paths } from "../../kernel/index.ts";
import type { HandoffStore } from "./logic.ts";

export function createHandoffStore(fs: Fs, paths: Paths): HandoffStore {
  const dir = paths.join(paths.root, ".agents", "handoff");
  const fileOf = (name: string) => paths.join(dir, `${name}.md`);
  return {
    link: (link) => {
      const path = paths.isAbsolute(link) ? link : paths.join(paths.root, link);
      return { href: paths.relative(dir, path), exists: fs.exists(path) };
    },
    save: (name, text) => {
      fs.mkdir(dir);
      fs.write(fileOf(name), text);
      return paths.relative(paths.root, fileOf(name));
    },
    load: (name) => {
      const text = fs.exists(fileOf(name)) ? fs.read(fileOf(name)) : undefined;
      return text === undefined ? undefined : { file: paths.relative(paths.root, fileOf(name)), text };
    },
    all: () =>
      fs.exists(dir)
        ? fs
            .list(dir)
            .filter((name) => name.endsWith(".md"))
            .map((name) => ({ file: paths.relative(paths.root, paths.join(dir, name)), text: fs.read(paths.join(dir, name)) ?? "" }))
        : []
  };
}
