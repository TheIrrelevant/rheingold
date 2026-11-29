/*
 * ---metadata---
 * type: app-source
 * @description: ArchTree over the Fs port (ADR 0013): existence and text reads for the arch checks, and whether a repo has a commit (read from .git/HEAD, its ref file or packed-refs; no git process).
 * @layer: data
 * @depends: kernel/ports.ts, features/arch/logic.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: hasCommits (12d-3); earlier: create (12d-2)
 */
import type { Fs, Paths } from "../../kernel/index.ts";
import type { ArchTree } from "./logic.ts";

export function createArchTree(fs: Fs, paths: Paths): ArchTree {
  const hasCommits = (repo: string): boolean => {
    const git = paths.join(repo, ".git");
    if (!fs.exists(git)) return false;
    if (fs.stat(git)?.isDirectory !== true) return true; // worktree or submodule link: treat as existing history
    const head = (fs.read(paths.join(git, "HEAD")) ?? "").trim();
    const ref = /^ref:\s*(\S+)$/.exec(head)?.[1];
    if (!ref) return /^[0-9a-f]{40,64}$/.test(head);
    if (fs.exists(paths.join(git, ...ref.split("/")))) return true;
    return (fs.read(paths.join(git, "packed-refs")) ?? "").split("\n").some((line) => line.endsWith(` ${ref}`));
  };
  return { exists: (path) => fs.exists(path), read: (path) => fs.read(path), hasCommits };
}
