/*
 * ---metadata---
 * type: app-source
 * @description: Session start gate: the protocol text, the tools open before a persona, child marking, the first-prompt memory, a bare persona id as answer, the hard tool gate and the persona lock after persona_select. Pure over SessionPort, ChildMarker and a persona check.
 * @layer: business
 * @depends: kernel/types.ts, features/session/logic/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: switchPersona for the modes port (pilot S10b); earlier: create (pilot S7b): moved from hooks/session-gate.ts
 */
import type { Verdict } from "../../../kernel/index.ts";
import type { GateDeps } from "./ports.ts";

/** Tools that stay open before a persona is chosen: the rheingold tools and the host helpers to reach them. */
const OPEN_TOOLS = new Set(["ToolSearch", "AskUserQuestion", "session_begin", "persona_select"]);

export function protocol(user: string): string {
  return [
    "RHEINGOLD SESSION PROTOCOL. This runs before anything else, whatever the user wrote, even an empty message.",
    "1. Call the rheingold MCP tool session_begin with your provider and model. If it is deferred, load it with ToolSearch first.",
    "   Pass memoryLoaded: true when MEMORY.md is already in your context (Claude Code imports it through CLAUDE.md).",
    `   It returns MEMORY.md, ${user}'s preferences (USER-PREFERENCES.md), the active hooks, the project MCP servers, the skills, and the persona table.`,
    "2. Read MEMORY.md and the preferences from that payload and follow them all session. List the active hooks and the tools you have (host tools and MCP servers).",
    "3. Show the persona table and ask the user which persona to use. Then stop and wait for the answer.",
    "   Do not act on the user's message yet. Every other tool is blocked until a persona is selected.",
    "4. When the user names a persona, call persona_select with its id. Follow the instructions it returns."
  ].join("\n");
}

// Cursor names MCP tools "MCP:<tool>" without the server, so rheingold tools are matched by their own names.
const CURSOR_RHEINGOLD = /^MCP:(session_begin|persona_select|session_end|(experience|handoff|spawn|agency|ideas|money)_[a-z_]+)$/;

export function isOpenTool(name: string): boolean {
  return OPEN_TOOLS.has(name) || /rheingold/i.test(name) || CURSOR_RHEINGOLD.test(name);
}

/** A prompt that is just a persona id (optionally "persona: id") names the persona, so the gate works without the MCP. */
function personaAnswer(deps: GateDeps, prompt: string): string | undefined {
  // A spawned child carries the persona its parent chose as a marker.
  const id = deps.marker.parse(prompt) ?? prompt.trim().toLowerCase().replace(/^persona\s*[:=]?\s*/, "").replace(/\s+/g, "-");
  return /^[a-z0-9-]+$/.test(id) && deps.personaExists(id) ? id : undefined;
}

/** A prompt with the spawn persona marker marks the session as a child, once and for good. */
export function markChild(deps: GateDeps, id: string, prompt: string): void {
  if (!deps.session.read(id).child && deps.marker.parse(prompt)) {
    deps.session.patch(id, "session", "child", true);
  }
}

/** User prompt: before a persona is chosen, keep the first real prompt and return the protocol context. */
export function onPrompt(deps: GateDeps, id: string, prompt: string): string | undefined {
  const state = deps.session.read(id);
  if (state.persona) {
    return undefined;
  }
  const answer = personaAnswer(deps, prompt);
  if (answer) {
    return [
      onPersonaSelected(deps, id, answer),
      `The user chose ${answer}. Call persona_select with "${answer}" to load the identity and skills.`,
      `If the rheingold MCP is not connected, read .agents/personas/${answer}/identity.md, MEMORY.md and USER-PREFERENCES.md directly instead.`
    ].join("\n");
  }
  if (state.firstPrompt === undefined && prompt.trim()) {
    deps.session.patch(id, "session", "firstPrompt", prompt.trim().slice(0, 2000));
  }
  return protocol(deps.userName);
}

/** Hard gate: every tool except the open ones is denied until a persona is selected. */
export function gateTool(deps: Pick<GateDeps, "session">, id: string, toolName: string): Verdict {
  if (deps.session.read(id).persona || isOpenTool(toolName)) {
    return { allow: true };
  }
  return {
    allow: false,
    reason: `Session protocol first. ${toolName} is blocked until a persona is selected: call session_begin, ask the user for a persona, then call persona_select.`
  };
}

/** After persona_select: lock the persona and return what the agent must do next. */
/** The one writer of the session persona; the modes feature gets it as a port (ADR 0007). */
export function switchPersona(deps: Pick<GateDeps, "session">, id: string, persona: string | undefined): void {
  deps.session.patch(id, "session", "persona", persona);
}

export function onPersonaSelected(deps: GateDeps, id: string, personaId: string): string | undefined {
  if (!/^[a-z0-9-]+$/.test(personaId) || !deps.personaExists(personaId)) {
    return undefined;
  }
  const state = deps.session.read(id);
  deps.session.patch(id, "session", "persona", personaId);
  const steps = [
    `Persona ${personaId} is locked for this session. Operate as this persona from now on.`,
    "Report the persona skills from the persona_select payload: which are available and which are missing.",
    "Read plan.md from the persona_select payload (field plan). Show first the recurring work due today (plan.recurring.due), then the Now items, then Next briefly. Use the calendar field (next 3 days) to place the work around fixed appointments.",
    "Then tell the user, in their language, that you are ready for the task."
  ];
  if (state.firstPrompt) {
    steps.push(`The user's first message was: "${state.firstPrompt}". Remind them of it and ask before starting on it.`);
  }
  return steps.join("\n");
}
