/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the ideas feature. Re-exports only.
 * @layer: surface
 * @depends: features/ideas/logic.ts, io.ts, tools.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5b)
 */
export { catalogOf, ideasCatalog, metadataOf, moneyCatalog, tagsOf } from "./logic.ts";
export type { IdeaCard, IdeaStore } from "./logic.ts";
export { createIdeaStore } from "./io.ts";
export { registerIdeasTools } from "./tools.ts";
