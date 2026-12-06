/*
 * ---metadata---
 * type: app-source
 * @description: Public API of the touchbar feature (ADR 0015): the hook rule, the record logic and the ports infra implements.
 * @layer: backend
 * @depends: features/touchbar/logic.ts, features/touchbar/rules.ts
 * last-updated: 2026-12-05
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (plan item 15, slice 1d)
 */
export { fileName, isStale, nextRecord, STALE_MS, type AppStarter, type Change, type Facts, type Origin, type Phase, type TouchbarRecord, type TouchbarStore } from "./logic.ts";
export { touchbarRule, type TouchbarDeps } from "./rules.ts";
