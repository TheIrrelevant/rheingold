/*
 * ---metadata---
 * type: app-source
 * @description: SpawnLogStore and SpawnStopStore over the Fs and Paths ports; paths are workspace-relative (layout.spawnLog / layout.spawnStop). A log failure is reported through Log and never breaks a spawn.
 * @layer: data
 * @depends: kernel/ports.ts, features/spawn/logic/ports.ts, logic/log-entry.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5b): moved from spawn-log.ts and spawn-stop.ts
 */
import type { Fs, Log, Paths } from "../../kernel/index.ts";
import { LOG_MARKER } from "./logic/log-entry.ts";
import type { SpawnLogStore, SpawnStopStore } from "./logic/ports.ts";

export function createSpawnLog(fs: Fs, paths: Paths, rel: string, log: Log): SpawnLogStore {
  const file = paths.join(paths.root, rel);
  return {
    append: (head, row) => {
      try {
        if (!fs.exists(file) || !(fs.read(file) ?? "").includes(LOG_MARKER)) {
          fs.mkdir(paths.dirname(file));
          fs.append(file, head);
        }
        fs.append(file, `${row}\n`);
      } catch (error) {
        log.error(`rheingold spawn log: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  };
}

export function createSpawnStop(fs: Fs, paths: Paths, rel: string): SpawnStopStore {
  const file = paths.join(paths.root, rel);
  return {
    path: rel,
    exists: () => fs.exists(file),
    read: () => fs.read(file),
    write: (text) => {
      fs.mkdir(paths.dirname(file));
      fs.write(file, text);
    }
  };
}

/** True for a persona id with an identity.md under .agents/personas. */
export function createPersonaCheck(fs: Fs, paths: Paths): (id: string) => boolean {
  return (id) => /^[a-z0-9-]+$/.test(id) && fs.exists(paths.join(paths.root, ".agents", "personas", id, "identity.md"));
}
