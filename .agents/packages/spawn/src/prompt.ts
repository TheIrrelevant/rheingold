/*
 * ---metadata---
 * type: app-source
 * @description: Subagent protocol prompts: the persona marker, the child start prompt, and the resume prompt.
 * last-updated: 2026-11-24
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: marker startup discovers the persona's skills first; rule files come through the system prompt; earlier: marker startup for providers whose children skip session_begin / persona_select (Pi); the child is told its real provider and model
 */

/** The session-start gate reads this marker and locks the persona the parent chose. */
export function personaMarker(persona: string): string {
  return `[rheingold persona=${persona}]`;
}

export function parsePersonaMarker(text: string): string | undefined {
  return text.match(/\[rheingold persona=([a-z0-9-]+)\]/)?.[1];
}

export interface ChildPromptInput {
  persona: string;
  task: string;
  parentSession?: string;
  /** "marker" skips the MCP start calls; the hooks lock the persona from the marker. Default "mcp". */
  startup?: "mcp" | "marker";
  provider?: string;
  model?: string;
}

function startLines(input: ChildPromptInput): string[] {
  if (input.startup === "marker") {
    return [
      `You run on provider ${input.provider ?? "unknown"}, model ${input.model ?? "unknown"}. Use these exact names whenever you are asked for them.`,
      "Start protocol, before the task:",
      "1. The session protocol is already done: the marker above locked your persona. Do not call session_begin or persona_select.",
      `2. Read .agents/personas/${input.persona}/identity.md and act as that persona.`,
      "3. Your skill list holds only this persona's skills. Before the task, check which ones fit it and read their SKILL.md; then work.",
      "4. MEMORY.md and USER-PREFERENCES.md are in your system prompt; follow them.",
      "5. The workspace hooks apply to you: a blocked tool call names the rule; fix the cause, never work around it."
    ];
  }
  return [
    "Start protocol, before the task:",
    "1. Call the rheingold MCP tool session_begin with your provider and model.",
    `2. Call persona_select with "${input.persona}". Do not ask the user for a persona; the parent already chose it.`,
    "3. Follow MEMORY.md and the persona identity from those payloads. The workspace hooks apply to you too."
  ];
}

export function childPrompt(input: ChildPromptInput): string {
  return [
    personaMarker(input.persona),
    `You are a rheingold subagent. The parent agent${input.parentSession ? ` (session ${input.parentSession})` : ""} chose your persona: ${input.persona}.`,
    ...startLines(input),
    "Rules:",
    "- Do not spawn other agents.",
    "- Do not commit, push, write handoff notes, or run the session end protocol. The parent does that.",
    "- Stay inside the task. If something blocks you, stop and report it instead of working around it.",
    "When you finish, report: a short summary, every file you changed, the tests or checks you ran with their result, and anything left open.",
    "",
    "TASK:",
    input.task.trim()
  ].join("\n");
}

export function resumePrompt(message: string): string {
  return [
    "Follow-up from the parent agent. Keep your persona, protocol, and rules from the first message.",
    "Report again at the end: summary, changed files, checks with results, open items.",
    "",
    message.trim()
  ].join("\n");
}
