/*
 * ---metadata---
 * type: app-source
 * @description: ToolRegistry over the Fs and Paths ports: every Tools/<id>/ folder with a TOOL.md, in listing order.
 * @layer: data
 * @depends: kernel/ports.ts, features/workspace/logic.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a)
 */
import type { Fs, Paths } from "../../../kernel/index.ts";
import type { ToolRegistry } from "../logic.ts";

export function createToolRegistry(fs: Fs, paths: Paths): ToolRegistry {
  const dir = paths.join(paths.root, "Tools");
  return {
    tools: () =>
      fs.exists(dir)
        ? fs
            .list(dir)
            .filter((id) => fs.stat(paths.join(dir, id))?.isDirectory === true && fs.exists(paths.join(dir, id, "TOOL.md")))
            .map((id) => ({ id, manifest: `Tools/${id}/TOOL.md`, text: fs.read(paths.join(dir, id, "TOOL.md")) ?? "" }))
        : []
  };
}
