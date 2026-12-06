/*
 * ---metadata---
 * type: app-source
 * @description: The touchbar hook rule (ADR 0015): observe-only, last in HOOK_RULES; writes the state contract v1 record of the session on prompt, allowed tool, post-tool, notification and stop, deletes it on session end, sweeps stale records and starts the info bar on a prompt. Returns no text and no verdict.
 * @layer: backend
 * @depends: features/touchbar/logic.ts, kernel/hook-rule.ts
 * last-updated: 2026-12-06
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: cwd falls back to the first workspace root (ADR 0015 amendment 2); earlier: payload model (amendment 1)
 */
import type { HookEvent, HookRule } from "../../kernel/index.ts";
import { fileName, isStale, nextRecord, type AppStarter, type Change, type Origin, type TouchbarStore } from "./logic.ts";

export interface TouchbarDeps {
  store: TouchbarStore;
  /** Undefined in spawned children and in tests: nothing is started. */
  starter?: AppStarter;
  now(): number;
  child: boolean;
  origin(): Origin | undefined;
}

export function touchbarRule(deps: TouchbarDeps): HookRule {
  const sweep = (now: number) => {
    for (const name of deps.store.list()) {
      if (isStale(deps.store.read(name), now)) deps.store.remove(name);
    }
  };

  /** Cursor payloads have no cwd: the first workspace root (ADR 0015 amendment 2). */
  const firstRoot = (roots: unknown): string | undefined =>
    Array.isArray(roots) && typeof roots[0] === "string" && roots[0] !== "" ? roots[0] : undefined;

  const apply = (ev: HookEvent, change: Change) => {
    if (!ev.host) return;
    const name = fileName(ev.host, ev.session);
    if (!name) return;
    const now = deps.now();
    const prev = deps.store.read(name);
    const record = nextRecord(prev, change, {
      host: ev.host,
      session: ev.session,
      now,
      child: deps.child,
      cwd: ev.payload.cwd ?? firstRoot(ev.payload.workspace_roots),
      transcript: ev.payload.transcript_path,
      model: typeof ev.payload.model === "string" ? ev.payload.model : undefined,
      origin: deps.origin
    });
    deps.store.write(name, record);
    if (!prev || deps.store.sweepDue(now)) sweep(now);
  };

  return {
    id: "touchbar",
    description: "writes the Touchbar Rheingold state record per session and starts the info bar (observe-only)",
    onSessionStart: (ev) => {
      apply(ev, { kind: "start" });
      return undefined;
    },
    onPrompt: (ev) => {
      apply(ev, { kind: "prompt" });
      if (ev.host && deps.starter) deps.starter.ensureRunning(deps.now());
      return undefined;
    },
    // onAllowed, not onPreTool: a denied tool does not count as work.
    onAllowed: (ev) => apply(ev, { kind: "tool", tool: ev.tool }),
    onPostTool: (ev) => {
      apply(ev, { kind: "tool", tool: ev.tool });
      return undefined;
    },
    onNotification: (ev) => {
      if (ev.kind === "permission_prompt") apply(ev, { kind: "waiting" });
    },
    onStop: (ev) => {
      apply(ev, { kind: "stop" });
      return undefined;
    },
    onSessionEnd: (ev) => {
      const name = ev.host ? fileName(ev.host, ev.session) : undefined;
      if (name) deps.store.remove(name);
    }
  };
}
