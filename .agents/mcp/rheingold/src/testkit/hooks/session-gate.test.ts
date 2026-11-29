/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/session-gate.ts in S11b): Shim: the session start gate moved to src/features/session/logic/gate.ts (pilot S7b). Keeps readState / writeState and the old root- and session-based API for the hooks and tests with the legacy fixed user name until the hooks move (S9).
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: writeState writes the file directly, the store has no replace (pilot S10b); earlier: bodies moved to features/session; earlier: state through features/session/store.ts (pilot S7a)
 */
import * as session from "../../features/session/index.ts";
import { createFs, createPaths, createTempStore } from "../../infra/index.ts";
import type { SessionView, Verdict } from "../../kernel/index.ts";

export type GateState = SessionView;

export { isOpenTool } from "../../features/session/index.ts";

/** Legacy fixed user name (equal to the workspace config) until S9. */
const USER = "the user";

export const PROTOCOL = session.protocol(USER);

const store = () => session.createSessionStore(createTempStore());

export function readState(id: string): GateState {
  return store().read(id) as GateState;
}

/** Whole-state write for tests that seed a session; the store itself only patches by owner (ADR 0007). */
export function writeState(id: string, state: GateState): void {
  createTempStore().write("session", id, JSON.stringify(state));
}

const deps = (root: string): session.GateDeps => ({
  session: store(),
  marker: session.createChildMarker(),
  personaExists: session.createPersonaExists(createFs(), createPaths(root)),
  userName: USER
});

/** A prompt with the spawn persona marker marks the session as a child, once and for good. */
export const markChild = (id: string, prompt: string): void => session.markChild(deps("/"), id, prompt);

/** User prompt: before a persona is chosen, keep the first real prompt and return the protocol context. */
export const onPrompt = (root: string, id: string, prompt: string): string | undefined => session.onPrompt(deps(root), id, prompt);

/** Hard gate: every tool except the open ones is denied until a persona is selected. */
export const gateTool = (id: string, toolName: string): Verdict => session.gateTool({ session: store() }, id, toolName);

/** After persona_select: lock the persona and return what the agent must do next. */
export const onPersonaSelected = (root: string, id: string, personaId: string): string | undefined =>
  session.onPersonaSelected(deps(root), id, personaId);
