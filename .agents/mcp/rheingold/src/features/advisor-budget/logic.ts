/*
 * ---metadata---
 * type: app-source
 * @description: Advisor budget: the context size of the last main-chain model call from the host transcript tail, and the prompt note that keeps the advisor off above the limit. Pure over the Transcript port; the limit and names come from Config.
 * @layer: business
 * @depends: kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7b): moved from hooks/advisor-budget.ts; file reads through Transcript, limit and names injected
 */
import type { Transcript } from "../../kernel/index.ts";

/** Default context limit when Config.flags.advisorMaxContext is not set. */
export const DEFAULT_LIMIT = 400_000;

/** Only the tail is read: transcripts grow to many MB, the last main-chain usage line sits near the end. */
const TAIL_BYTES = 4 * 1024 * 1024;

export interface AdvisorBudget {
  limit: number;
  /** The advisor's name for the note, such as Fable. */
  advisorName?: string;
  userName: string;
}

/**
 * Context size of the last main-chain model call: input + cache read + cache creation tokens.
 * Sub-agent (sidechain) lines are skipped. Undefined when the transcript is missing or has no usage yet.
 */
export function contextTokens(transcript: Transcript, path: string | undefined): number | undefined {
  const tail = path ? transcript.tail(path, TAIL_BYTES) : undefined;
  if (tail === undefined) {
    return undefined;
  }
  const lines = tail.split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (!line.includes('"usage"')) {
      continue;
    }
    try {
      const entry = JSON.parse(line);
      const usage = entry.message?.usage;
      if (entry.isSidechain === true || entry.type !== "assistant" || !usage) {
        continue;
      }
      return ["input_tokens", "cache_read_input_tokens", "cache_creation_input_tokens"]
        .map((field) => (typeof usage[field] === "number" ? usage[field] : 0))
        .reduce((a, b) => a + b, 0);
    } catch {
      // The first line of the tail is usually cut; skip it.
    }
  }
  return undefined;
}

/** Context note for UserPromptSubmit: text only when the advisor must stay off, otherwise undefined. */
export function advisorNote(transcript: Transcript, budget: AdvisorBudget, path: string | undefined): string | undefined {
  const tokens = contextTokens(transcript, path);
  if (tokens === undefined || tokens <= budget.limit) {
    return undefined;
  }
  const k = (n: number) => `${Math.round(n / 1000)}k`;
  const advisor = budget.advisorName ? `the advisor (${budget.advisorName})` : "the advisor";
  return `Advisor budget: context is ${k(tokens)} tokens, over the ${k(budget.limit)} limit. Do not call ${advisor} until the context is back under the limit; suggest /compact to ${budget.userName} instead.`;
}
