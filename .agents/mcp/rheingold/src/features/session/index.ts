/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the session feature: state store, start gate, end protocol, session_begin / persona_select / session_end, persona check, note times, Pi skills and child marker. Re-exports only.
 * @layer: surface
 * @depends: features/session/store.ts, logic/ports.ts, logic/gate.ts, logic/end.ts, logic/begin.ts, logic/close.ts, io.ts, external.ts, tools.ts, rules.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: configWarningRule (pilot S10d); earlier: switchPersona (pilot S10b); earlier: hook rule (pilot S9b); earlier: createPiSkills (pilot S8c); earlier: session tools, begin and close (pilot S7b); gate and end protocol (pilot S7b); earlier: create (pilot S7a)
 */
export { createSessionStore, type SessionStore } from "./store.ts";
export type { ChildMarker, EndDeps, GateDeps } from "./logic/ports.ts";
export { gateTool, isOpenTool, markChild, onPersonaSelected, onPrompt, protocol, switchPersona } from "./logic/gate.ts";
export { endProtocol, isEndRequest, isWorkspaceTool, MAX_STOP_BLOCKS, onEndRequest, onSessionEnd, onStop, repoProblems, trackWrite } from "./logic/end.ts";
export { beginSession, createRunState, hooksList, selectPersona, type BeginSources, type HooksText, type Run, type RunState } from "./logic/begin.ts";
export { localDay, sessionEnd, type GateResult, type NoteTimes } from "./logic/close.ts";
export { createNoteTimes, createPersonaExists, createPiSkills, type PiSkills } from "./io.ts";
export { registerSessionTools, type SessionToolDeps } from "./tools.ts";
export { createChildMarker } from "./external.ts";
export { configWarningRule, sessionFlowRule, sessionGateRule } from "./rules.ts";
