/*
 * ---metadata---
 * type: app-source
 * @description: Spawner port over @rheingold/spawn with the Pi provider (the only file that imports the package); allowPaid is always false.
 * @layer: external
 * @depends: @rheingold/spawn, features/spawn/logic/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5b): moved from spawn-tools.ts
 */
import { createSpawner } from "@rheingold/spawn";
import { PI_RULES, piProvider } from "@rheingold/spawn/pi";
import type { Spawner } from "./logic/ports.ts";

/** `personaExists` rejects unknown personas before any spend. */
export function createPiSpawner(root: string, personaExists: (id: string) => boolean): Spawner {
  const spawner = createSpawner(piProvider, root, personaExists);
  // No-extra-cost rule (the user, 2026-10-29): :free models only; allowPaid is never true.
  return {
    defaultModel: PI_RULES.defaultModel,
    spawn: (input) => spawner.spawn({ ...input, allowPaid: false }),
    resume: (agentId, message, model) => spawner.resume(agentId, message, { model, allowPaid: false }),
    models: () => spawner.models(),
    status: () => spawner.status()
  };
}
