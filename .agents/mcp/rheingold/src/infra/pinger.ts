/*
 * ---metadata---
 * type: app-source
 * @description: Pinger adapter: runs the Warhammer 40k Pings script detached (`/bin/sh ping.sh <category>`), as hooks/pings.ts playPing; a missing script is ignored, errors never reach the caller.
 * @layer: infra
 * @depends: node:child_process, node:fs, kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S2)
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import type { Pinger } from "../kernel/index.ts";

export function createPinger(script: string, shell = "/bin/sh"): Pinger {
  return {
    play: (category) => {
      if (!existsSync(script)) return;
      try {
        const child = spawn(shell, [script, category], { stdio: "ignore", detached: true });
        child.on("error", () => undefined);
        child.unref();
      } catch {
        // a sound must never break a hook
      }
    }
  };
}
