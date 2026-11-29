/*
 * ---metadata---
 * type: app-source
 * @description: Persona check (a persona id with an identity.md under .agents/personas) and NoteTimes (markdown modification times, two levels deep, as gates.ts collected them) over Fs and Paths; PiSkills (the session persona's skill folder for the Pi main session, none for a child) over SessionPort, Fs and Paths.
 * @layer: data
 * @depends: kernel/ports.ts, features/session/logic/close.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: createPiSkills, moved from hooks/pi.ts (pilot S8c); earlier: NoteTimes; create (pilot S7b)
 */
import type { Fs, Paths, SessionPort } from "../../kernel/index.ts";
import type { NoteTimes } from "./logic/close.ts";

export function createPersonaExists(fs: Fs, paths: Paths): (id: string) => boolean {
  return (id) => fs.exists(paths.join(paths.root, ".agents", "personas", id, "identity.md"));
}

export function createNoteTimes(fs: Fs, paths: Paths): NoteTimes {
  const collect = (dir: string, depth: number): Date[] => {
    if (!fs.exists(dir) || depth > 2) return [];
    const found: Date[] = [];
    for (const name of fs.list(dir)) {
      const path = paths.join(dir, name);
      const stat = fs.stat(path);
      if (stat?.isDirectory) found.push(...collect(path, depth + 1));
      else if (name.endsWith(".md") && stat) found.push(new Date(stat.mtimeMs));
    }
    return found;
  };
  return { mtimes: (rel) => collect(paths.join(paths.root, rel), 0) };
}

/** What the Pi extension loads as skills: only the session persona's folder; a spawned child gets its skills from --skill. */
export interface PiSkills {
  persona: string;
  child: boolean;
  skillPath?: string;
}

export function createPiSkills(session: SessionPort, fs: Fs, paths: Paths): (id: string) => PiSkills {
  return (id) => {
    const state = session.read(id);
    const persona = state.persona ?? "";
    const dir = /^[a-z0-9-]+$/.test(persona) ? paths.join(paths.root, ".agents", "skills", persona) : "";
    return { persona, child: Boolean(state.child), skillPath: !state.child && dir && fs.exists(dir) ? dir : undefined };
  };
}
