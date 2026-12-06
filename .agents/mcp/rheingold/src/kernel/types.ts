/*
 * ---metadata---
 * type: app-source
 * @description: Kernel types shared by every hook rule and host: Verdict (with ALLOW / deny helpers), Host, Payload, Outcome. Pure, no imports.
 * @layer: shared
 * @depends: none
 * last-updated: 2026-12-06
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: Payload.model and workspace_roots (touchbar ADR 0015 amendments 1-2); earlier: create (pilot S2): moved from hooks/checks.ts and hooks/adapters.ts, which re-export them
 */

export type Verdict = { allow: true } | { allow: false; reason: string };

export const ALLOW: Verdict = { allow: true };

export function deny(reason: string): Verdict {
  return { allow: false, reason };
}

export type Host = "claude" | "cursor";

export interface Payload {
  hook_event_name?: string;
  tool_name?: string;
  tool_input?: Record<string, unknown>;
  prompt?: string;
  tool_response?: unknown;
  tool_output?: unknown;
  result_json?: unknown;
  cwd?: string;
  transcript_path?: string;
  /** Cursor (and possibly other hosts) send the model id of the turn. */
  model?: string;
  /** Cursor sends its open folders instead of cwd. */
  workspace_roots?: unknown;
  session_id?: string;
  conversation_id?: string;
  cursor_version?: string;
  command?: string;
  /** Claude sub-agent calls carry these; agent_type is the subagent_type the agent was spawned with. */
  agent_id?: string;
  agent_type?: string;
}

/** What a hook run decided: a verdict for pre-tool events, or context to add for the others. */
export type Outcome =
  | { kind: "verdict"; verdict: Verdict }
  | { kind: "context"; text?: string }
  | { kind: "stop"; text?: string };
