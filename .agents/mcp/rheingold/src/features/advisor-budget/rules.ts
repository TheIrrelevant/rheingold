/*
 * ---metadata---
 * type: app-source
 * @description: Hook rule of the advisor budget: once a persona is set, a prompt over the context limit gets the advisor-off note.
 * @layer: backend
 * @depends: features/advisor-budget/logic.ts, kernel/hook-rule.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S9b)
 */
import type { HookRule, Transcript } from "../../kernel/index.ts";
import { advisorNote, type AdvisorBudget } from "./logic.ts";

export function advisorBudgetRule(transcript: Transcript, budget: AdvisorBudget): HookRule {
  return {
    id: "advisor-budget",
    description: "over the context limit the advisor stays off",
    onPrompt: (ev) => (ev.state().persona ? advisorNote(transcript, budget, ev.payload.transcript_path) : undefined)
  };
}
