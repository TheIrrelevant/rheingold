/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the experience feature. Re-exports only.
 * @layer: surface
 * @depends: features/experience/logic.ts, io.ts, tools.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a)
 */
export { addExperience, ENTRY_DIR, searchExperience } from "./logic.ts";
export type { ExperienceHit, ExperienceStore, LessonKind } from "./logic.ts";
export { createExperienceStore } from "./io.ts";
export { registerExperienceTools, type ExperienceDeps } from "./tools.ts";
