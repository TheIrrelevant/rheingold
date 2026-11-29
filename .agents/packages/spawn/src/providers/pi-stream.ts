/*
 * ---metadata---
 * type: app-source
 * @description: Reads Pi's JSON event stream (pi --mode json): session id, final assistant text, errors, summed usage, and the hook guard (no tool may run before the rheingold hook message).
 * last-updated: 2026-11-24
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: first version
 */

interface Usage {
  input?: number;
  output?: number;
  cacheRead?: number;
  totalTokens?: number;
  cost?: { total?: number };
}

interface PiMessage {
  role?: string;
  customType?: string;
  content?: unknown;
  stopReason?: string;
  errorMessage?: string;
  model?: string;
  usage?: Usage;
}

export interface StreamState {
  sessionId?: string;
  /** True once the rheingold extension injected its context message. */
  hooked: boolean;
  /** Set when a tool started before the hook message: the child runs unhooked. */
  unhooked?: string;
  tools: number;
  text?: string;
  error?: string;
  model?: string;
  settled: boolean;
  tokens: number;
  costUsd: number;
}

export function newState(): StreamState {
  return { hooked: false, tools: 0, settled: false, tokens: 0, costUsd: 0 };
}

function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .filter((block) => block && typeof block === "object" && (block as { type?: string }).type === "text")
    .map((block) => String((block as { text?: unknown }).text ?? ""))
    .join("\n")
    .trim();
}

/** Applies one JSONL record to the state. Unknown or broken records are ignored. */
export function applyRecord(state: StreamState, line: string): StreamState {
  let event: { type?: string; id?: string; message?: PiMessage; toolName?: string; parentToolCallId?: string };
  try {
    event = JSON.parse(line);
  } catch {
    return state;
  }
  switch (event.type) {
    case "session":
      state.sessionId = event.id;
      break;
    case "tool_execution_start":
      state.tools += 1;
      if (!state.hooked && !state.unhooked) state.unhooked = event.toolName ?? "unknown tool";
      break;
    case "message_end": {
      const message = event.message ?? {};
      if (message.role === "custom" && message.customType === "rheingold") state.hooked = true;
      if (message.role !== "assistant") break;
      const usage = message.usage ?? {};
      state.tokens += usage.totalTokens ?? (usage.input ?? 0) + (usage.output ?? 0);
      state.costUsd += usage.cost?.total ?? 0;
      state.model = message.model ?? state.model;
      if (message.stopReason === "error") {
        state.error = message.errorMessage ?? "model error";
      } else {
        const text = textOf(message.content);
        if (text) state.text = text;
      }
      break;
    }
    case "agent_settled":
      state.settled = true;
      break;
  }
  return state;
}

/** Splits a stdout chunk on LF only (Unicode separators may sit inside JSON strings); returns the unfinished rest. */
export function feed(state: StreamState, buffer: string, chunk: string): string {
  const parts = (buffer + chunk).split("\n");
  const rest = parts.pop() ?? "";
  for (const part of parts) {
    const line = part.endsWith("\r") ? part.slice(0, -1) : part;
    if (line.trim()) applyRecord(state, line);
  }
  return rest;
}
