/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the handoff feature. Re-exports only.
 * @layer: surface
 * @depends: features/handoff/logic.ts, io.ts, tools.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a)
 */
export { handoffText, listOpenHandoffs, readHandoff, slug, writeHandoff } from "./logic.ts";
export type { Handoff, HandoffStore, LinkInfo, OpenHandoff } from "./logic.ts";
export { createHandoffStore } from "./io.ts";
export { registerHandoffTools, type HandoffDeps } from "./tools.ts";
