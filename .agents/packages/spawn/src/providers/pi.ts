/*
 * ---metadata---
 * type: app-source
 * @description: Pi provider (earendil-works/pi CLI, models through OpenRouter): runs `pi --mode json` in the workspace with the rheingold extension and project MCP, free models only by default, refuses to run unhooked.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: default node and pi paths from the home folder, no fixed user path (rheingold E1); earlier: children get RHEINGOLD_CHILD=1 (global Warhammer 40k Pings stay silent); earlier: login removed (Cursor provider removed); earlier: persona skills only (--no-skills + --skill .agents/skills/<persona>), MEMORY.md and USER-PREFERENCES.md appended to the system prompt; first version
 * @depends: ./pi-stream.ts, ../provider.ts, ../policy.ts
 */
import { spawn, spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import type { ModelRules } from "../policy.ts";
import type { AuthStatus, ModelInfo, Provider, RunOutcome, RunRequest } from "../provider.ts";
import { feed, newState, type StreamState } from "./pi-stream.ts";

const NODE = process.env.RHEINGOLD_NODE ?? join(homedir(), ".local", "bin", "node");
const PI = process.env.RHEINGOLD_PI ?? join(homedir(), ".local", "bin", "pi");
const TIMEOUT_MS = Number(process.env.RHEINGOLD_PI_TIMEOUT_MS ?? 20 * 60_000);

/** Agent children: built-ins plus the rheingold MCP; plan children only read. */
const TOOLS = { agent: "read,write,edit,bash,grep,find,ls,mcp__rheingold__*", plan: "read,grep,find,ls" };
/** A child never spawns, writes handoffs or ends the session (MEMORY.md, Subagents). */
const EXCLUDED = "mcp__rheingold__spawn_*,mcp__rheingold__handoff_write,mcp__rheingold__session_end";

export const PI_RULES: ModelRules = {
  defaultModel: "openrouter/nvidia/nemotron-3-ultra-550b-a55b:free",
  isIncluded: (model) => model.id.startsWith("openrouter/") && model.id.endsWith(":free"),
  paidHint: "is not an OpenRouter :free model and bills OpenRouter credit"
};

let cachedKey: string | undefined;

/** The OpenRouter key from this process or, for hosts started without it, from the user's interactive zsh. Never logged. */
export function openRouterKey(): string | undefined {
  if (process.env.OPENROUTER_API_KEY) return process.env.OPENROUTER_API_KEY;
  if (cachedKey) return cachedKey;
  const out = spawnSync("/bin/zsh", ["-i", "-c", 'printf "@@K@@%s@@K@@" "$OPENROUTER_API_KEY"'], { encoding: "utf8", timeout: 15_000 });
  const key = /@@K@@(.*?)@@K@@/.exec(out.stdout ?? "")?.[1];
  cachedKey = key || undefined;
  return cachedKey;
}

function childEnv(): NodeJS.ProcessEnv {
  const key = openRouterKey();
  // RHEINGOLD_CHILD keeps global observers (Warhammer 40k Pings) silent in spawned children.
  const env = { ...process.env, RHEINGOLD_CHILD: "1" };
  return key ? { ...env, OPENROUTER_API_KEY: key } : env;
}

/** Rows of `pi --list-models`: "provider  model  context ...". */
export function parseModelList(text: string): ModelInfo[] {
  return text
    .split("\n")
    .slice(1)
    .map((line) => line.trim().split(/\s+/))
    .filter((cols) => cols.length >= 2 && cols[0] !== "provider")
    .map(([provider, model]) => ({ id: `${provider}/${model}`, displayName: `${provider}/${model}`, aliases: [] }));
}

/** Persona from a session id made by spawn(): "rheingold-<persona>-<time>". */
export function personaOf(sessionId: string): string | undefined {
  return /^rheingold-([a-z0-9-]+)-[a-z0-9]+$/.exec(sessionId)?.[1];
}

/**
 * Context for one child: only its persona's skills (not the whole catalog), plus the workspace rules.
 * AGENTS.md alone does not carry MEMORY.md, so both rule files are appended to the system prompt.
 */
export function contextArgs(persona: string | undefined): string[] {
  const skills = persona && /^[a-z0-9-]+$/.test(persona) ? ["--skill", `.agents/skills/${persona}`] : [];
  return ["--no-skills", ...skills, "--append-system-prompt", "MEMORY.md", "--append-system-prompt", "USER-PREFERENCES.md"];
}

export function piArgs(request: Pick<RunRequest, "modelId" | "mode" | "prompt" | "persona">, sessionId: string): string[] {
  return [
    PI, "-a", "--mode", "json", "-p",
    ...contextArgs(request.persona ?? personaOf(sessionId)),
    "--session-id", sessionId,
    "--model", request.modelId,
    "--tools", TOOLS[request.mode],
    "--exclude-tools", EXCLUDED,
    "--", request.prompt
  ];
}

export function toOutcome(state: StreamState, sessionId: string, durationMs: number, killed?: string): RunOutcome {
  const error = killed ?? (state.unhooked ? `unhooked: ${state.unhooked} started before the rheingold hook loaded` : state.error);
  return {
    agentId: state.sessionId ?? sessionId,
    runId: `${sessionId}@${Date.now()}`,
    status: error || !state.settled ? "error" : "finished",
    result: state.text,
    error: error ?? (state.settled ? undefined : "pi ended before the agent settled"),
    modelId: state.model,
    durationMs,
    usage: { totalTokens: state.tokens, costUsd: state.costUsd, toolCalls: state.tools },
    billedTokens: state.tokens,
    chargedCents: Math.round(state.costUsd * 100)
  };
}

/** One pi run. Kills its own child (by PID) when a tool starts unhooked or the wall clock runs out. */
function run(request: Pick<RunRequest, "modelId" | "mode" | "prompt" | "cwd" | "persona">, sessionId: string): Promise<RunOutcome> {
  return new Promise((done) => {
    const started = Date.now();
    const state = newState();
    let buffer = "";
    let killed: string | undefined;
    const child = spawn(NODE, piArgs(request, sessionId), { cwd: request.cwd, env: childEnv(), stdio: ["ignore", "pipe", "pipe"] });
    const stop = (reason: string) => {
      if (!killed) {
        killed = reason;
        child.kill();
      }
    };
    const timer = setTimeout(() => stop(`timeout after ${TIMEOUT_MS} ms`), TIMEOUT_MS);
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      buffer = feed(state, buffer, chunk);
      if (state.unhooked) stop(`unhooked: ${state.unhooked} started before the rheingold hook loaded`);
    });
    child.stderr.resume();
    child.on("error", (error) => stop(`pi did not start: ${error.message}`));
    child.on("close", () => {
      clearTimeout(timer);
      feed(state, buffer, "\n");
      done(toOutcome(state, sessionId, Date.now() - started, killed));
    });
  });
}

export const piProvider: Provider = {
  id: "pi",
  rules: PI_RULES,
  startup: "marker",

  async models() {
    const out = spawnSync(NODE, [PI, "--list-models"], { encoding: "utf8", env: childEnv(), timeout: 60_000 });
    return parseModelList(out.stdout ?? "");
  },

  async status(): Promise<AuthStatus> {
    return { loggedIn: Boolean(openRouterKey()) };
  },

  spawn(request) {
    const sessionId = `${request.name}-${Date.now().toString(36)}`.replace(/[^A-Za-z0-9._-]/g, "-").toLowerCase();
    return run(request, sessionId);
  },

  resume(agentId, prompt, cwd, modelId) {
    return run({ prompt, cwd, modelId, mode: "agent" }, agentId);
  }
};
