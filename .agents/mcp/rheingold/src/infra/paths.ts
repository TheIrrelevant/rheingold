/*
 * ---metadata---
 * type: app-source
 * @description: Paths adapter over node:path and node:os homedir; the root is handed in by the entry (from infra/root.ts).
 * @layer: infra
 * @depends: node:os, node:path, kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S2)
 */
import { homedir } from "node:os";
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import type { Paths } from "../kernel/index.ts";

export function createPaths(root: string, home: string = homedir()): Paths {
  return {
    root,
    home,
    sep,
    join: (...parts) => join(...parts),
    resolve: (...parts) => resolve(...parts),
    relative: (from, to) => relative(from, to),
    dirname: (path) => dirname(path),
    basename: (path, suffix) => (suffix === undefined ? basename(path) : basename(path, suffix)),
    extname: (path) => extname(path),
    isAbsolute: (path) => isAbsolute(path)
  };
}
