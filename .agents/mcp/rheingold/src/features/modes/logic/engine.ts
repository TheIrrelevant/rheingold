/*
 * ---metadata---
 * type: app-source
 * @description: Persona mode engine: on / off triggers (@Name, /name, @NameOff), the request after the trigger, the shared plan-then-wait rule, and the switch that stores mode, previous persona and persona through SessionPort. Pure; the persona identity text comes from an injected reader.
 * @layer: business
 * @depends: kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: the persona is set through the switchPersona port (pilot S10b); earlier: create (pilot S7b): moved from hooks/persona-mode.ts; session state through SessionPort, identity reader and user name injected
 */
import type { SessionPort } from "../../../kernel/index.ts";

export interface ModeSpec {
  /** Mode id stored in the session state, e.g. "agency". */
  id: string;
  /** Persona the mode switches to. */
  persona: string;
  on: RegExp;
  off: RegExp;
  /** Context injected when the mode starts; `previous` is the persona it replaces, `request` the rest of the user's message. */
  onText(identity: string, previous: string | undefined, request: string): string;
  /** Context injected when the mode ends. */
  offText(previous: string | undefined): string;
}

export type Trigger = "on" | "off" | undefined;

export interface ModeDeps {
  session: SessionPort;
  /** The persona's identity.md text; throws when it is missing. */
  identity(persona: string): string;
  /** Sets the session persona; the session feature owns that key (ADR 0007). */
  switchPersona(id: string, persona: string | undefined): void;
}

/** Which trigger of a mode a prompt carries. Off wins when both appear. */
export function modeTrigger(spec: Pick<ModeSpec, "on" | "off">, prompt: string): Trigger {
  if (spec.off.test(prompt)) {
    return "off";
  }
  return spec.on.test(prompt) ? "on" : undefined;
}

/** Builds the on and off patterns for `@Name` and `/name`, with an optional separator before "off". */
export function triggers(word: string): { on: RegExp; off: RegExp } {
  return {
    off: new RegExp(`(^|[\\s(])(@${word}[-_ ]?off|/${word}[-_]?off)(?![a-z0-9])`, "i"),
    on: new RegExp(`(^|[\\s(])(@${word}|/${word})(?![a-z0-9_-])`, "i")
  };
}

/** The user's message without the trigger word: the request the mode persona starts from. */
export function requestOf(spec: ModeSpec, prompt: string): string {
  return prompt.replace(spec.on, "$1").replace(/\s+/g, " ").trim();
}

/** The shared opening rule of every mode: use the request, state the plan, wait for the go. */
export function requestRule(user: string, request: string, missing: string): string {
  if (!request) {
    return `${user}'s message carries no request beyond the trigger. ${missing}`;
  }
  return [
    `${user}'s request in the trigger message: "${request}"`,
    "Do not ask again what this message already answers. Work out the plan from it (use the mode's read-only tools to resolve names), then reply in Turkish with a short block: what you will do, in which steps, with which files and team, and end with: \"Hazirim, baslatmak icin onayini bekliyorum.\" in proper Turkish.",
    `Start no work (no spawns, no writes, no searches beyond resolving names) before ${user}'s go. If something essential is missing or ambiguous, ask that one question instead.`
  ].join("\n");
}

function identityOf(deps: ModeDeps, persona: string): string {
  try {
    return deps.identity(persona);
  } catch {
    return `(identity file missing: .agents/personas/${persona}/identity.md)`;
  }
}

/**
 * User prompt: switch into or out of one mode. Returns context for the host, or undefined without a trigger.
 * Switching from one mode into another keeps the persona from before the first mode. A spawned child never switches.
 */
export function onModePrompt(deps: ModeDeps, id: string, prompt: string, spec: ModeSpec): string | undefined {
  const trigger = modeTrigger(spec, prompt);
  const state = deps.session.read(id);
  if (!trigger || state.child) {
    return undefined;
  }
  const set = (mode: string | undefined, previous: string | undefined, persona: string | undefined) => {
    deps.session.patch(id, "modes", "mode", mode);
    deps.session.patch(id, "modes", "previousPersona", previous);
    deps.switchPersona(id, persona);
  };
  if (trigger === "on") {
    if (state.mode === spec.id) {
      return `The ${spec.id} mode is already on (${spec.persona}). Previous persona: ${state.previousPersona ?? "none"}. Continue as ${spec.persona}.`;
    }
    const previous = state.mode ? state.previousPersona : state.persona;
    set(spec.id, previous, spec.persona);
    return spec.onText(identityOf(deps, spec.persona), previous, requestOf(spec, prompt));
  }
  if (state.mode !== spec.id) {
    return `The ${spec.id} mode is not on; nothing to switch off. Continue with the current persona.`;
  }
  const previous = state.previousPersona;
  set(undefined, undefined, previous);
  return spec.offText(previous);
}
