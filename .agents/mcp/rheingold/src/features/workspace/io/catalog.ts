/*
 * ---metadata---
 * type: app-source
 * @description: WorkspaceReader over the Fs and Paths ports: persona folders, skill files, MEMORY.md, USER-PREFERENCES.md and .cursor/mcp.json; missing required files throw as before.
 * @layer: data
 * @depends: kernel/ports.ts, features/workspace/logic.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a)
 */
import type { Fs, Paths } from "../../../kernel/index.ts";
import type { WorkspaceReader } from "../logic.ts";

export function createWorkspaceReader(fs: Fs, paths: Paths): WorkspaceReader {
  const at = (...parts: string[]) => paths.join(paths.root, ...parts);
  const isDir = (path: string) => fs.stat(path)?.isDirectory === true;
  const isFile = (path: string) => fs.stat(path)?.isFile === true;
  /** Folder entries; a missing folder throws, as readdirSync did. */
  const entries = (dir: string) => {
    if (!isDir(dir)) throw new Error(`ENOENT: no such directory, scandir '${dir}'`);
    return fs.list(dir);
  };
  const required = (path: string) => {
    const text = fs.read(path);
    if (text === undefined) throw new Error(`ENOENT: no such file, open '${path}'`);
    return text;
  };
  return {
    personaIds: () => {
      const dir = at(".agents", "personas");
      return entries(dir).filter((id) => isDir(paths.join(dir, id)) && isFile(paths.join(dir, id, "identity.md")));
    },
    identity: (id) => fs.read(at(".agents", "personas", id, "identity.md")),
    skillFiles: () => {
      const dir = at(".agents", "skills");
      const out: Array<{ group: string; skill: string; head: string }> = [];
      for (const group of entries(dir).filter((name) => isDir(paths.join(dir, name)))) {
        for (const skill of fs.list(paths.join(dir, group))) {
          const file = paths.join(dir, group, skill, "SKILL.md");
          if (isFile(file)) out.push({ group, skill, head: required(file).slice(0, 600) });
        }
      }
      return out;
    },
    memory: () => required(at("MEMORY.md")),
    preferences: () => fs.read(at("USER-PREFERENCES.md")) ?? null,
    mcpServersJson: () => required(at(".cursor", "mcp.json"))
  };
}
