/*
 * ---metadata---
 * type: app-source
 * @description: Workspace git checks: pre-commit (no added Turkish lines, metadata headers kept, CHANGELOG.md staged when the repo has one), pre-push (outgoing commits update CHANGELOG.md), and the hook scripts that call the rheingold hook entry. Pure over the Git port and Paths; file presence is handed in.
 * @layer: business
 * @depends: kernel/ports.ts, kernel/checked-path.ts, kernel/file-checks.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: blocked characters from Config (2026-11-30); earlier: create (pilot S7b): moved from hooks/git.ts; git through the Git port, metadata and path checks from the kernel
 */
import { hasMetadata, isChecked, newBlockedLines, type BlockedChars, type Git, type Paths } from "../../kernel/index.ts";

export interface GitHooksDeps {
  git: Git;
  paths: Paths;
  /** True when a file exists. */
  exists(path: string): boolean;
  /** Characters a commit may not add (Config.blockedChars); undefined blocks nothing. */
  blocked?: BlockedChars;
}

/** Returns the list of problems; empty means the commit may proceed. */
export function preCommit(deps: GitHooksDeps, repo: string): string[] {
  const { git, paths } = deps;
  const staged = (git.run(repo, ["diff", "--cached", "--name-only", "--diff-filter=ACMR"]) ?? "").split("\n").filter(Boolean);
  const errors: string[] = [];
  for (const file of staged) {
    const path = paths.join(repo, file);
    if (!isChecked(paths, repo, path)) {
      continue;
    }
    const after = git.run(repo, ["show", `:${file}`]) ?? "";
    const before = git.run(repo, ["show", `HEAD:${file}`]);
    if (newBlockedLines(deps.blocked, before ?? "", after).length > 0) {
      errors.push(`${deps.blocked?.name} characters added in ${file}`);
    }
    const legacy = before !== undefined && hasMetadata(paths, path, before) === false;
    if (hasMetadata(paths, path, after) === false && !legacy) {
      errors.push(`Missing metadata header in ${file}`);
    }
  }
  if (deps.exists(paths.join(repo, "CHANGELOG.md")) && staged.length > 0 && !staged.includes("CHANGELOG.md")) {
    errors.push("CHANGELOG.md must be staged with this commit");
  }
  return errors;
}

export function prePush(deps: GitHooksDeps, repo: string): string[] {
  const { git } = deps;
  if (!deps.exists(deps.paths.join(repo, "CHANGELOG.md"))) {
    return [];
  }
  const upstream = git.run(repo, ["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"])?.trim();
  if (!upstream) {
    return [];
  }
  const changed = (git.run(repo, ["diff", "--name-only", `${upstream}..HEAD`]) ?? "").split("\n");
  const ahead = (git.run(repo, ["rev-list", "--count", `${upstream}..HEAD`]) ?? "0").trim();
  return ahead !== "0" && !changed.includes("CHANGELOG.md") ? ["Outgoing commits do not update CHANGELOG.md"] : [];
}

/** The pre-commit or pre-push script that runs `hookEntry git <stage>` with `node`. */
export function hookScript(node: string, hookEntry: string, stage: string): string {
  return [
    "#!/bin/sh",
    "# ---metadata---",
    "# description: Installed by rheingold. Runs the workspace git checks.",
    "# ---end-metadata---",
    `exec "${node}" --experimental-strip-types "${hookEntry}" git ${stage} "$(git rev-parse --show-toplevel)"`,
    ""
  ].join("\n");
}

/** Writes pre-commit and pre-push into a repository so both call the hook entry. */
export function installGitHooks(git: Git, repo: string, node: string, hookEntry: string): void {
  for (const stage of ["pre-commit", "pre-push"]) {
    git.installHook(repo, stage, hookScript(node, hookEntry, stage));
  }
}
