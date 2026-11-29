/*
 * ---metadata---
 * type: app-source
 * @description: Plan feature ports: PlanStore, the workspace plan.md (read and replace).
 * @layer: business
 * @depends: none
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S5a)
 */

/** The workspace plan file. */
export interface PlanStore {
  /** The text, or undefined when plan.md is missing. */
  read(): string | undefined;
  write(text: string): void;
}
