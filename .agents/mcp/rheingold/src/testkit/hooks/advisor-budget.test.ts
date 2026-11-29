/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/advisor-budget.ts in S11b): Shim: the advisor budget moved to src/features/advisor-budget (pilot S7b). Keeps the old API for hooks/adapters.ts and the tests: the limit read from RHEINGOLD_ADVISOR_MAX_CONTEXT on every call, legacy fixed names (equal to the workspace config) until the hooks move (S9).
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/advisor-budget
 */
import * as budget from "../../features/advisor-budget/index.ts";
import { readFlags } from "../../infra/config.ts";
import { createTranscript } from "../../infra/index.ts";

/** Context limit above which the advisor stays off. Override with RHEINGOLD_ADVISOR_MAX_CONTEXT. */
export const advisorLimit = (): number => readFlags(process.env).advisorMaxContext ?? budget.DEFAULT_LIMIT;

export const contextTokens = (path: string | undefined): number | undefined => budget.contextTokens(createTranscript(), path);

/** Context note for UserPromptSubmit: text only when the advisor must stay off, otherwise undefined. */
export const advisorNote = (transcript: string | undefined): string | undefined =>
  budget.advisorNote(createTranscript(), { limit: advisorLimit(), advisorName: "Fable", userName: "the user" }, transcript);
