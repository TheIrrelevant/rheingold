/*
 * ---metadata---
 * type: app-source
 * @description: HookRule contract (ADR 0004) and its events. Every handler is optional; HOOK_RULES order (src/plugins.ts) is execution order. Feature ports are closed over by each rule's factory, so handlers take only the event.
 * @layer: shared
 * @depends: kernel/types.ts, kernel/ports.ts
 * last-updated: 2026-12-05
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: host on every event, onNotification and onSessionEnd (ADR 0015); earlier: prompt is the user's own text, rawPrompt the payload (pilot S10c); earlier: create (pilot S9a)
 */
import type { SessionView } from "./ports.ts";
import type { Payload, Verdict } from "./types.ts";

/** The agent host a hook run came from (the hook.ts mode); payloads of Codex and Pi are rewritten to the Claude shape, so only the mode knows it. */
export type AgentHost = "claude" | "codex" | "cursor" | "pi";

export interface HookEvent {
  /** session_id, else conversation_id, else "unknown". */
  session: string;
  payload: Payload;
  /** Set by hook.ts from its mode (ADR 0015); undefined when the engine runs without one (tests, tools). */
  host?: AgentHost;
}

/** Claude Notification (permission_prompt, idle_prompt, ...) and Codex PermissionRequest. */
export interface NotificationEvent extends HookEvent {
  /** Claude `notification_type`; "permission_prompt" for Codex PermissionRequest. */
  kind?: string;
}

export interface PromptEvent extends HookEvent {
  /** Only what the user typed (kernel userText, B1): every trigger matches this. */
  prompt: string;
  /** The whole prompt payload, harness blocks included; no trigger may match it. */
  rawPrompt: string;
  /**
   * Session state, read once per prompt at the first rule that asks; later rules see that same read.
   * (The legacy handle() read it once after the modes and before the session text.)
   */
  state(): Readonly<SessionView>;
}

export interface ToolEvent extends HookEvent {
  tool: string;
  input: Record<string, unknown>;
  /** payload.cwd, else the workspace root. */
  cwd: string;
  /** tool_input.file_path or .path, resolved against cwd. */
  path?: string;
  /** Write / Edit only: the file text after the tool, computed once on first call; undefined when it cannot be known. */
  after(): string | undefined;
}

/** Cursor beforeShellExecution. */
export interface ShellEvent extends HookEvent {
  command: string;
  cwd: string;
}

export interface SubagentEvent extends HookEvent {
  agentType?: string;
  transcript?: string;
}

export interface HookRule {
  id: string;
  description: string;
  /** Context text for SessionStart; the first text wins. */
  onSessionStart?(ev: HookEvent): string | undefined;
  /** Texts joined in list order. */
  onPrompt?(ev: PromptEvent): string | undefined;
  /** First deny wins; later rules are skipped. */
  onPreTool?(ev: ToolEvent): Verdict;
  onShell?(ev: ShellEvent): Verdict;
  /** After an allowed pre-tool. */
  onAllowed?(ev: ToolEvent): void;
  /** Every rule runs; the first text wins. */
  onPostTool?(ev: ToolEvent): string | undefined;
  /** The first block text wins. */
  onStop?(ev: HookEvent): string | undefined;
  onSubagentStop?(ev: SubagentEvent): void;
  /** Every rule runs; no output (ADR 0015). */
  onNotification?(ev: NotificationEvent): void;
  /** Every rule runs; no output (ADR 0015). */
  onSessionEnd?(ev: HookEvent): void;
}
