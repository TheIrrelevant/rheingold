/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/handoff.ts in S11b): Shim: handoff write, read and open list moved to src/features/handoff (pilot S5a); the old root-based signatures stay for session.ts and handoff.test.ts until their moves (S7, S11).
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/handoff; this file wires real adapters per call
 */
import {
  createHandoffStore,
  listOpenHandoffs as listOpen,
  readHandoff,
  writeHandoff,
  type Handoff,
  type OpenHandoff
} from "../features/handoff/index.ts";
import { createClock, createFs, createPaths } from "../infra/index.ts";

export type { Handoff, OpenHandoff } from "../features/handoff/index.ts";
export { slug } from "../features/handoff/index.ts";

const store = (root: string) => createHandoffStore(createFs(), createPaths(root));

export function handoffWrite(root: string, note: Handoff): { file: string; missingLinks: string[] } {
  return writeHandoff(store(root), createClock(), note);
}

export function handoffRead(root: string, project: string): { file: string; text: string } {
  return readHandoff(store(root), project);
}

export function listOpenHandoffs(root: string): OpenHandoff[] {
  return listOpen(store(root));
}
