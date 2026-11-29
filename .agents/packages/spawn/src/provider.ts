/*
 * ---metadata---
 * type: app-source
 * @description: Provider-neutral contract for spawning, resuming, and checking the auth of subagents.
 * last-updated: 2026-11-25
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: rules required, browser login removed (Cursor provider removed)
 */

export interface ModelInfo {
  id: string;
  displayName: string;
  aliases: string[];
}

export interface AuthStatus {
  loggedIn: boolean;
  email?: string;
  expiresAt?: string;
}

/** One run of a child agent, as the provider executes it. */
export interface RunRequest {
  /** Full prompt, already wrapped by the subagent protocol. */
  prompt: string;
  modelId: string;
  mode: "agent" | "plan";
  /** Workspace root. The child loads project hooks, rules, and MCP servers from here. */
  cwd: string;
  name: string;
  /** Persona id the child runs as. */
  persona?: string;
}

export interface RunOutcome {
  agentId: string;
  runId: string;
  status: string;
  result?: string;
  error?: string;
  modelId?: string;
  durationMs?: number;
  usage?: Record<string, unknown>;
  /** Billed totals for the whole agent from the SDK usage API (cost lags briefly). Absent when not reported. */
  billedTokens?: number;
  chargedCents?: number;
}

export interface Provider {
  readonly id: string;
  /** Included models and default. */
  readonly rules: import("./policy.ts").ModelRules;
  /**
   * "mcp": the child calls session_begin and persona_select itself.
   * "marker": the persona marker opens the gate; the child skips both calls and reads identity.md (Pi).
   */
  readonly startup?: "mcp" | "marker";
  models(): Promise<ModelInfo[]>;
  status(): Promise<AuthStatus>;
  spawn(request: RunRequest): Promise<RunOutcome>;
  /** Sends a follow-up to an existing child agent; its earlier context is kept. Local agents need the model again. */
  resume(agentId: string, prompt: string, cwd: string, modelId: string): Promise<RunOutcome>;
}
