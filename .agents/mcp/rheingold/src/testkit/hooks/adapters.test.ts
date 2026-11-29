/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/adapters.ts in S11b): Shim until S11: the legacy handle(root, payload) and evaluate(root, payload) over the ordered rule engine (plugins.ts hookEngine), with the workspace config and the given root, for the tests that still call them; reply and isDuplicateRun re-exported from hosts.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: the handle() switch removed, handle and evaluate run the rule engine (pilot S9e, ADR 0004); earlier: reply and isDuplicateRun moved to hosts/reply.ts and re-exported (pilot S8a); earlier: Host, Payload, Outcome moved to kernel/types.ts and re-exported (pilot S2)
 * @depends: plugins.ts, infra/index.ts, infra/config.ts, hosts/index.ts
 */
import { createConfig } from "../../infra/config.ts";
import { createCalendarBridge, createClock, createFs, createHasher, createLog, createPaths } from "../../infra/index.ts";
import type { Ctx, Outcome, Payload, Verdict } from "../../kernel/index.ts";
import { hookEngine, hookInfra } from "../../plugins.ts";
import { fixtureRoot } from "../config.test.ts";

export type { Host, Outcome, Payload } from "../../kernel/types.ts";
export { isDuplicateRun, reply, sessionOf } from "../../hosts/index.ts";

/** The hook tests run on the config fixture (the values the legacy constants had), whatever root a test hands in. */
function engine(root: string, only?: string[]): (payload: Payload) => Outcome {
  const config = createConfig(fixtureRoot());
  const ctx: Ctx = { config, paths: createPaths(root), clock: createClock(), hash: createHasher(), log: createLog() };
  const io = hookInfra(ctx, { fs: createFs(), calendar: createCalendarBridge(), load: (file) => import(file) });

  return hookEngine(ctx, io, only);
}

/** Routes one hook payload by its event name through the rule engine. */
export function handle(root: string, payload: Payload): Outcome {
  return engine(root)(payload);
}

/** The stateless file checks of one pre-tool payload (process guard, file rules, vault), without the gate or session rules. */
export function evaluate(root: string, payload: Payload): Verdict {
  const outcome = engine(root, ["process-guard", "file-rules", "vault"])({ ...payload, hook_event_name: "PreToolUse" });
  return outcome.kind === "verdict" ? outcome.verdict : { allow: true };
}
