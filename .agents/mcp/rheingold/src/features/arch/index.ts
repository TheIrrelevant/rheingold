/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the arch feature (ADR 0013). Re-exports only.
 * @layer: surface
 * @depends: features/arch/logic.ts, io.ts, external.ts, rules.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: checkedPackage (close-out C1); earlier: createArchChecker, touch notes (12d-4); earlier: checkNewRepo (12d-3); earlier: checkNewPackage and createArchTree (12d-2); earlier: create (12d-1)
 */
export { createArchChecker } from "./external.ts";
export { createArchTree } from "./io.ts";
export { checkApproval, checkNewPackage, checkNewRepo, onArchPrompt, checkedPackage, recordTouch, touchedNotes, type ArchChecker, type ArchFinding, type ArchTree } from "./logic.ts";
export { archRule, type ArchRuleDeps } from "./rules.ts";
