/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/spawn-watch.ts in S11b): Shim: the Claude sub-agent watch moved to src/features/spawn/logic/watch.ts (pilot S7b). Keeps the old session-based API for hooks/pre-checks.ts, hooks/adapters.ts and the tests: usage path from RHEINGOLD_USAGE_FILE per call, the legacy fixed spawn-log path, row time = the real clock, until the hooks move (S9).
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: legacy names passed (CP2 leak item 1); earlier: bodies moved to features/spawn
 */
import * as spawn from "../../features/spawn/index.ts";
import { createSessionStore } from "../../features/session/index.ts";
import { createFs, createLog, createPaths, createTempStore, createTranscript, createUsageSnapshot } from "../../infra/index.ts";
import type { Verdict } from "../../kernel/types.ts";
import { SPAWN_LOG } from "../spawn-log.test.ts";
import { LEGACY_SPAWN_NAMES, snapshotPath } from "../usage.test.ts";

export { AGENT_TOOLS, type PendingSpawn } from "../../features/spawn/index.ts";

const deps = (root: string): spawn.WatchDeps => ({
  names: LEGACY_SPAWN_NAMES,
  usage: createUsageSnapshot(snapshotPath()),
  transcript: createTranscript(),
  session: createSessionStore(createTempStore()),
  log: spawn.createSpawnLog(createFs(), createPaths(root), SPAWN_LOG, createLog())
});

/** PreToolUse on Agent: deny over budget or without readable usage; otherwise remember the start for the log. */
export const onAgentSpawn = (session: string, input: Record<string, unknown>, now = Date.now()): Verdict =>
  spawn.onAgentSpawn(deps("/"), session, input, now);

/** Tokens and model of a sub-agent run, summed once per API message from its transcript. */
export const transcriptUsage = (path: string | undefined): { tokens?: number; model?: string } => spawn.transcriptUsage(createTranscript(), path);

/** SubagentStop: match the oldest pending spawn of the same type and write one log row. */
export const onSubagentStop = (root: string, session: string, agentType: string | undefined, transcript: string | undefined, now = Date.now()): void =>
  spawn.onSubagentStop(deps(root), session, agentType, transcript, now, new Date());
