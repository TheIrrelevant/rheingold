/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the modes feature. Re-exports only.
 * @layer: surface
 * @depends: features/modes/logic/engine.ts, logic/specs.ts, rules.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: hook rule (pilot S9b); earlier: create (pilot S7b)
 */
export { modeTrigger, onModePrompt, requestOf, requestRule, triggers, type ModeDeps, type ModeSpec, type Trigger } from "./logic/engine.ts";
export { agencyMode, creativeMode, modeContextOf, modes, pennybackerMode, type ModeContext } from "./logic/specs.ts";
export { modesRule } from "./rules.ts";
