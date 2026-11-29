/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/gates.ts in S11b): Shim: the session_end gate moved to src/features/session/logic/close.ts (pilot S7b). Keeps the old root-based API for gates.test.ts until S11.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/session
 */
import * as session from "../features/session/index.ts";
import { createFs, createPaths } from "../infra/index.ts";

export type { GateResult } from "../features/session/index.ts";

export const localDay = (date = new Date()): string => session.localDay(date);

export const sessionEnd = (root: string, remaining = false): session.GateResult =>
  session.sessionEnd(session.createNoteTimes(createFs(), createPaths(root)), new Date(), remaining);
