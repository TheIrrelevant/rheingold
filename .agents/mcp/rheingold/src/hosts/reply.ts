/*
 * ---metadata---
 * type: app-source
 * @description: Host reply formats: the stdout each host (Claude Code, Cursor; Codex and Pi use the Claude format) expects for an Outcome, the Cursor duplicate-run filter, and the hook debug trace line (payload shape only, never tool input values; infra/trace.ts writes it). Pure.
 * @layer: backend
 * @depends: kernel/types.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: traceLine moved here from hook.ts (MCP close-out B1); earlier: create (pilot S8a, moved from hooks/adapters.ts)
 */
import type { Host, Outcome, Payload } from "../kernel/index.ts";

/**
 * Cursor also runs the project's Claude hooks (.claude/settings.json). Only the cursor host acts on a Cursor
 * payload, so every rule runs once per event.
 */
export function isDuplicateRun(host: Host, payload: Payload): boolean {
  // Cursor marks its payloads with cursor_version; Codex with turn_id (it has its own `codex` host).
  return host === "claude" && (payload.cursor_version !== undefined || (payload as Record<string, unknown>).turn_id !== undefined);
}

/** The stdout reply each host expects. Allow stays silent so the host keeps its own permission flow. */
export function reply(host: Host, payload: Payload, outcome: Outcome): string {
  const event = payload.hook_event_name ?? "PreToolUse";
  if (outcome.kind === "stop") {
    if (host === "cursor") {
      return JSON.stringify(outcome.text ? { followup_message: outcome.text } : {});
    }
    return outcome.text ? JSON.stringify({ decision: "block", reason: outcome.text }) : "";
  }
  if (outcome.kind === "context") {
    if (host === "cursor") {
      if (event.toLowerCase() === "beforesubmitprompt") {
        return JSON.stringify({ continue: true });
      }
      return JSON.stringify(outcome.text ? { additional_context: outcome.text } : {});
    }
    return outcome.text ? JSON.stringify({ hookSpecificOutput: { hookEventName: event, additionalContext: outcome.text } }) : "";
  }
  const { verdict } = outcome;
  if (verdict.allow) {
    if (host === "cursor") {
      return event.toLowerCase() === "beforeshellexecution" ? JSON.stringify({ permission: "allow" }) : "{}";
    }
    return "";
  }
  if (host === "cursor") {
    return JSON.stringify({ permission: "deny", user_message: verdict.reason, agent_message: verdict.reason });
  }
  return JSON.stringify({
    hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: verdict.reason }
  });
}

/** Hook debug trace line: the shape of a payload and the start of the reply. */
export function traceLine(host: string, payload: Payload, out: string, at: Date): string {
  const input = payload.tool_input;
  return JSON.stringify({
    at: at.toISOString(),
    host,
    event: payload.hook_event_name,
    tool: payload.tool_name,
    session: payload.session_id ?? payload.conversation_id,
    keys: Object.keys(payload),
    inputKeys: input && typeof input === "object" ? Object.keys(input) : undefined,
    reply: out.slice(0, 300)
  });
}
