/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the agency feature. Re-exports only.
 * @layer: surface
 * @depends: features/agency/logic.ts, io.ts, tools.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5b)
 */
export { listBrands, openBrand } from "./logic.ts";
export type { AgencyConfig, AgencyStore, FileCard } from "./logic.ts";
export { createAgencyStore } from "./io.ts";
export { registerAgencyTools } from "./tools.ts";
