/*
 * ---metadata---
 * type: library-source
 * @description: Public API of @rheingold/spawn: a spawner that applies the subagent protocol on any provider. Re-exports only.
 * @layer: surface
 * @depends: spawner.ts, provider.ts, policy.ts, prompt.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: re-exports only, createSpawner moved to spawner.ts (rheingold close-out C2, Profile C); earlier: Cursor provider removed: no pool fallback, no login; models report `included`
 */
export type { AuthStatus, ModelInfo, Provider, RunOutcome, RunRequest } from "./provider.ts";
export { isChild, SPAWNER_ENV, type ModelRules } from "./policy.ts";
export { childPrompt, parsePersonaMarker, personaMarker, resumePrompt } from "./prompt.ts";
export { createSpawner, type ResumeOptions, type SpawnInput, type Spawner } from "./spawner.ts";
