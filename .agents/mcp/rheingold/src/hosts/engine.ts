/*
 * ---metadata---
 * type: app-source
 * @description: Ordered hook engine (ADR 0004): routes one Claude-shaped payload by event to the HookRule handlers in list order. First deny / first stop text wins; prompt texts join in list order. Per-rule fail-open (ADR 0005, S10a): a handler that throws is reported through Log and counts as allow / no text; the other rules still run.
 * @layer: backend
 * @depends: kernel/prompt-text.ts, kernel/hook-rule.ts, kernel/ports.ts, kernel/types.ts, kernel/shell-command.ts
 * last-updated: 2026-12-05
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: host on every event, notification / permissionrequest / sessionend routed to onNotification / onSessionEnd (ADR 0015); earlier: prompt rules see only the user's own text (pilot S10c, B1); earlier: per-rule fail-open (pilot S10a); earlier: create (pilot S9a)
 */
import { userText, type AgentHost, type HookEvent, type HookRule, type Log, type Outcome, type Paths, type Payload, type SessionPort, type SessionView, type ToolEvent, type Verdict } from "../kernel/index.ts";

export interface EngineDeps {
  paths: Paths;
  session: SessionPort;
  /** File text after an Edit (file-rules applyEdit); undefined when old_string does not match. */
  applyEdit(path: string, oldText: string, newText: string, all: boolean): string | undefined;
  /** Where a throwing rule is reported (stderr in the hook). */
  log: Log;
}

/** Runs one handler; a throw is reported and yields `fallback` (ADR 0005). */
function guard<T>(log: Log, rule: HookRule, handler: string, run: () => T, fallback: T): T {
  try {
    return run();
  } catch (error) {
    log.error(`rheingold hook rule ${rule.id}.${handler} failed and was skipped: ${error instanceof Error ? error.message : String(error)}`);
    return fallback;
  }
}

const ALLOW: Verdict = { allow: true };

const str = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined);

export function sessionOf(payload: Payload): string {
  return payload.session_id || payload.conversation_id || "unknown";
}

export function targetPath(paths: Paths, payload: Payload): string | undefined {
  const raw = str(payload.tool_input?.file_path) ?? str(payload.tool_input?.path);
  return raw === undefined ? undefined : paths.isAbsolute(raw) ? raw : paths.resolve(payload.cwd ?? paths.root, raw);
}

function toolEvent(deps: EngineDeps, payload: Payload, host?: AgentHost): ToolEvent {
  const tool = payload.tool_name ?? "";
  const input = payload.tool_input ?? {};
  const path = targetPath(deps.paths, payload);
  let done = false;
  let after: string | undefined;
  const compute = (): string | undefined => {
    if (!path) return undefined;
    if (tool === "Write") return str(input.content);
    if (tool !== "Edit") return undefined;
    const oldText = str(input.old_string);
    const newText = str(input.new_string);
    // An edit that cannot apply fails in the tool itself; the rules do not block it.
    return oldText === undefined || newText === undefined ? undefined : deps.applyEdit(path, oldText, newText, input.replace_all === true);
  };
  return {
    session: sessionOf(payload),
    payload,
    host,
    tool,
    input,
    cwd: payload.cwd ?? deps.paths.root,
    path,
    after: () => {
      if (!done) {
        after = compute();
        done = true;
      }
      return after;
    }
  };
}

function firstDeny(rules: HookRule[], log: Log, handler: string, check: (rule: HookRule) => Verdict | undefined): Verdict {
  for (const rule of rules) {
    const verdict = guard(log, rule, handler, () => check(rule), undefined);
    if (verdict && !verdict.allow) return verdict;
  }
  return ALLOW;
}

function firstText(rules: HookRule[], log: Log, handler: string, text: (rule: HookRule) => string | undefined): string | undefined {
  let found: string | undefined;
  for (const rule of rules) {
    const value = guard(log, rule, handler, () => text(rule), undefined);
    if (found === undefined && value !== undefined) found = value;
  }
  return found;
}

/** Routes one hook payload by its event name (case-insensitive), as the legacy handle() did. */
export function runHook(rules: HookRule[], deps: EngineDeps, payload: Payload, host?: AgentHost): Outcome {
  const event = (payload.hook_event_name ?? "PreToolUse").toLowerCase();
  const base: HookEvent = { session: sessionOf(payload), payload, host };
  const { log } = deps;
  const each = (handler: string, run: (rule: HookRule) => void) => {
    for (const rule of rules) guard(log, rule, handler, () => run(rule), undefined);
  };
  switch (event) {
    case "sessionstart":
      return { kind: "context", text: firstText(rules, log, "onSessionStart", (r) => r.onSessionStart?.(base)) };
    case "userpromptsubmit":
    case "beforesubmitprompt": {
      let state: Readonly<SessionView> | undefined;
      const raw = payload.prompt ?? "";
      const ev = { ...base, prompt: userText(raw), rawPrompt: raw, state: () => (state ??= deps.session.read(base.session)) };
      const texts = rules.map((r) => guard(log, r, "onPrompt", () => r.onPrompt?.(ev), undefined));
      return { kind: "context", text: texts.filter(Boolean).join("\n") || undefined };
    }
    case "beforeshellexecution": {
      // Cursor's own shell hook: a second layer under preToolUse for every terminal command.
      const ev = { ...base, command: payload.command ?? "", cwd: payload.cwd ?? deps.paths.root };
      return { kind: "verdict", verdict: firstDeny(rules, log, "onShell", (r) => r.onShell?.(ev)) };
    }
    case "pretooluse": {
      const ev = toolEvent(deps, payload, host);
      const verdict = firstDeny(rules, log, "onPreTool", (r) => r.onPreTool?.(ev));
      if (verdict.allow) each("onAllowed", (r) => r.onAllowed?.(ev));
      return { kind: "verdict", verdict };
    }
    case "posttooluse":
    case "aftermcpexecution": {
      const ev = toolEvent(deps, payload, host);
      return { kind: "context", text: firstText(rules, log, "onPostTool", (r) => r.onPostTool?.(ev)) };
    }
    case "subagentstop": {
      const ev = { ...base, agentType: payload.agent_type, transcript: str((payload as Record<string, unknown>).agent_transcript_path) };
      each("onSubagentStop", (r) => r.onSubagentStop?.(ev));
      return { kind: "stop" };
    }
    case "notification":
    case "permissionrequest": {
      const raw = (payload as Record<string, unknown>).notification_type;
      const kind = event === "permissionrequest" ? "permission_prompt" : typeof raw === "string" ? raw : undefined;
      each("onNotification", (r) => r.onNotification?.({ ...base, kind }));
      return { kind: "context" };
    }
    case "sessionend":
      each("onSessionEnd", (r) => r.onSessionEnd?.(base));
      return { kind: "context" };
    case "stop":
      return { kind: "stop", text: firstText(rules, log, "onStop", (r) => r.onStop?.(base)) };
    default:
      return { kind: "context" };
  }
}
