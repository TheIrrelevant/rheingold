/*
 * ---metadata---
 * type: app-source
 * @description: Git adapter: `git -C <repo>` through execFileSync (stderr ignored, undefined on failure) and executable hook scripts in .git/hooks, as hooks/git.ts and hooks/session-end.ts do today.
 * @layer: infra
 * @depends: node:child_process, node:fs, node:path, kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S2)
 */
import { execFileSync } from "node:child_process";
import { chmodSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Git } from "../kernel/index.ts";

export function createGit(): Git {
  return {
    run: (repo, args) => {
      try {
        return execFileSync("git", ["-C", repo, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
      } catch {
        return undefined;
      }
    },
    installHook: (repo, name, body) => {
      const path = join(repo, ".git", "hooks", name);
      writeFileSync(path, body);
      chmodSync(path, 0o755);
    }
  };
}
