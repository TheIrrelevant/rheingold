/*
 * ---metadata---
 * type: app-source
 * @description: Hook rules of the session feature. session-gate: SessionStart protocol, child marking, the tool gate, persona_select. session-flow: end request or protocol context on a prompt, repository tracking after an allowed write, session_end, the Stop gate. config-warning: a prompt note while the workspace config is missing or broken.
 * @layer: backend
 * @depends: features/session/logic/gate.ts, features/session/logic/end.ts, features/session/logic/ports.ts, kernel/hook-rule.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: config-warning rule (pilot S10d); earlier: create (pilot S9b)
 */
import type { HookRule } from "../../kernel/index.ts";
import { isEndRequest, onEndRequest, onSessionEnd, onStop, trackWrite } from "./logic/end.ts";
import { gateTool, markChild, onPersonaSelected, onPrompt, protocol } from "./logic/gate.ts";
import type { EndDeps, GateDeps } from "./logic/ports.ts";

const text = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined);

export function sessionGateRule(gate: GateDeps): HookRule {
  return {
    id: "session-gate",
    description: "every tool except the open ones is denied until a persona is selected; persona_select locks it",
    onSessionStart: () => protocol(gate.userName),
    onPrompt: (ev) => {
      markChild(gate, ev.session, ev.prompt);
      return undefined;
    },
    onPreTool: (ev) => gateTool(gate, ev.session, ev.tool),
    onPostTool: (ev) => {
      if (/session_end/.test(ev.tool)) return undefined;
      const id = text(ev.input.personaId);
      return /persona_select/.test(ev.tool) && id ? onPersonaSelected(gate, ev.session, id) : undefined;
    }
  };
}

export function sessionFlowRule(gate: GateDeps, end: EndDeps): HookRule {
  return {
    id: "session-flow",
    description: "session end protocol, repository tracking and the Stop gate",
    onPrompt: (ev) => {
      const state = ev.state();
      // A child never runs the end protocol, even when its task quotes the trigger phrase.
      const ending = state.persona && !state.child && isEndRequest(ev.prompt);
      return ending ? onEndRequest(end, ev.session) : onPrompt(gate, ev.session, ev.prompt);
    },
    onAllowed: (ev) => {
      if (ev.path && (ev.tool === "Write" || ev.tool === "Edit")) trackWrite(end, ev.session, ev.path);
    },
    onPostTool: (ev) => {
      if (/session_end/.test(ev.tool)) onSessionEnd(end, ev.session, ev.payload.tool_response ?? ev.payload.tool_output ?? ev.payload.result_json);
      return undefined;
    },
    onStop: (ev) => onStop(end, ev.session)
  };
}

/** While Config fell back to neutral defaults, every prompt says so: the guards then watch the default folders, not this workspace's. */
export function configWarningRule(warning: string | undefined): HookRule {
  return {
    id: "config-warning",
    description: "a missing or broken workspace config is reported on every prompt",
    onPrompt: () =>
      warning
        ? `Config warning: ${warning}. The hook rules run on neutral defaults until it is fixed, so the profile lock, vault naming and content band do not guard this workspace's own folders.`
        : undefined
  };
}
