/*
 * ---metadata---
 * type: library-source
 * @description: Public surface of @rheingold/arch-check: re-exports only.
 * @layer: surface
 * @depends: agents.ts, check.ts, classify.ts, parse.ts, report.ts, rules.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: checkProfileC (rheingold close-out C1); earlier: create (rheingold pilot S1b)
 */
export { readAgents, type AgentsInfo } from "./agents.ts";
export { checkProfileB, type CheckInput, type Report } from "./check.ts";
export { checkProfileC, classifyC, type CheckInputC, type RoleC } from "./check-c.ts";
export { classifyB, type Layer, type Place } from "./classify.ts";
export { parseImports, type ImportRef } from "./parse.ts";
export { renderReport } from "./report.ts";
export type { Finding } from "./rules.ts";
