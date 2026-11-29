/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/pings.ts in S11b): Shim: the pings moved to src/features/pings (pilot S7b), playing goes through infra/pinger.ts. Keeps the old API for hook.ts and the tests until S9.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/pings and infra/pinger.ts
 */
import * as pings from "../../features/pings/index.ts";
import { readFlags } from "../../infra/config.ts";
import { createPaths, createPinger } from "../../infra/index.ts";

export { pingReply, type PingHost } from "../../features/pings/index.ts";

/** Sound category for one event, or undefined when nothing should play. */
export const pingCategory = (host: pings.PingHost, payload: Record<string, unknown>, env: NodeJS.ProcessEnv = process.env): string | undefined =>
  pings.pingCategory(host, payload, readFlags(env).child);

/** Plays the category in the background; the hook returns at once. A missing package is ignored. */
export const playPing = (root: string, category: string): void => createPinger(pings.pingScript(createPaths(root))).play(category);
