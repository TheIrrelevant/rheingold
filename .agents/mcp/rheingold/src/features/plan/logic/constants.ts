/*
 * ---metadata---
 * type: app-source
 * @description: Plan feature constants: the workspace-relative plan file name. Pure.
 * @layer: business
 * @depends: none
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S3): PLAN_FILE moved out of plan.ts to break the plan.ts <-> plan-view.ts cycle (C1)
 */

/** The plan file, relative to the workspace root. */
export const PLAN_FILE = "plan.md";
