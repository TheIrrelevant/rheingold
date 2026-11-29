/*
 * ---metadata---
 * type: app-source
 * @description: session_begin and persona_select payloads (F7): the run state of this MCP process (provider, model, persona), the hook contract list built from HooksText (Config), the rules, and the workspace sources read through the BeginSources port (personas, skills, tools, MCP servers, handoffs, MEMORY, preferences, identity, plan, calendar). Pure.
 * @layer: business
 * @depends: none
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: hookRules field after hooks, additive (pilot S11c); earlier: persona display names from Config (CP2 leak item 2); earlier: create (pilot S7b): moved from session.ts; sources behind a port, names and folders from HooksText
 */

/** What session_begin and persona_select read; wired in src/plugins.ts from the workspace, handoff and plan features. */
export interface BeginSources {
  personas(): unknown;
  skills(): unknown;
  workspaceTools(): unknown;
  mcpServers(): unknown;
  openHandoffs(): unknown;
  memory(): string;
  preferences(): string | null;
  /** The persona's identity.md; throws for an unknown persona. */
  identity(id: string): string;
  personaSkills(id: string): unknown;
  plan(): unknown;
  calendar(days: number): unknown;
  /** Id and description of each hook rule in execution order (HOOK_RULES). */
  hookRules(): Array<{ id: string; description: string }>;
}

/** Names and folders the hook contract text uses (from Config). */
export interface HooksText {
  userName: string;
  profile: string;
  knowledge: string;
  archive: string;
  reports: string;
  ideas: string;
  ideaTags: number;
  spawnLog: string;
  /** Mode id -> the name prompts use for its persona. */
  modeNames: { agency: string; creative: string; pennybacker: string };
}

export interface RunState {
  begun: boolean;
  provider: string;
  model: string;
  persona: string | null;
}

/** The in-process session of this MCP server; `current` stamps handoff notes. */
export function createRunState() {
  const state: RunState = { begun: false, provider: "", model: "", persona: null };
  return {
    state,
    current: (): { model?: string; persona?: string } => ({ model: state.model || undefined, persona: state.persona ?? undefined }),
    reset: (): void => {
      state.begun = false;
      state.provider = "";
      state.model = "";
      state.persona = null;
    }
  };
}

export type Run = ReturnType<typeof createRunState>;

export function hooksList(h: HooksText): string[] {
  const u = h.userName;
  const ideas = h.ideas.split("/").at(-1) ?? h.ideas;
  return [
    "session-start gate: every tool except rheingold is blocked until persona_select",
    "metadata: writes need a metadata header (legacy files without one stay editable)",
    "turkish: writes may not add Turkish characters",
    "metadata-first: the first read of a file with metadata returns only its header",
    "changelog: git commit and push need CHANGELOG.md in repositories that have one",
    "process guard: no pkill, killall, kill -1 / 0 / -pgid, pgrep-fed kill, osascript quit, shutdown, or launchctl kill in shell or MCP code; kill by PID only",
    `profile lock: nothing under ${h.profile} is written, moved or deleted (tools, shell, MCP code) unless ${u}'s own prompt says "profile unlock"; that turn only`,
    `vault index: INDEX.md in each main ${h.knowledge} folder is rebuilt after every write, move or delete; read it first, never edit it`,
    `vault naming (Protocol C): ${h.archive} YYYY/<Month>/YYYY-MM-DD-post|story.md (published posts move there right after publishing) (media -NN), ${h.reports} YYYY-MM-DD-report.md on the month's last day, ideas in ${ideas} need exactly ${h.ideaTags} tags`,
    `agency mode: @Agency or /agency swaps the persona for ${h.modeNames.agency} (previous kept); @AgencyOff or /agencyoff restores it; tools agency_brands and agency_open`,
    "content band: monthly content files accept only owner sections with a new signature block; stage moves by stage owners; spawn Claude workers with subagent_type = persona",
    `spawn budget: Claude sub-agents denied at 90% weekly or unreadable usage; spawn_agent runs Pi with OpenRouter :free models, code and technical work only; every run logged in ${h.spawnLog}`,
    `creative mode: @Creative or /creative swaps the persona for ${h.modeNames.creative} (previous kept); @CreativeOff restores it; tool ideas_catalog`,
    `pennybacker mode: @Pennybacker or /pennybacker swaps the persona for ${h.modeNames.pennybacker} (previous kept); @PennybackerOff restores it; tool money_catalog; 6-month, 1-year, 2-year P&L in three scenarios`,
    `mode opening: the rest of the trigger message is the request; the mode persona states its plan and waits for ${u}'s go`
  ];
}

function rules(u: string): string[] {
  return [
    "Before writing in a project, call experience_search with the project and the task words. Do not open the whole experience file.",
    "Record a new lesson with experience_add. Do not append it to a long experience file.",
    `All work runs through plan.md (workspace root); persona_select returns it. Every task maps to a plan item; work ${u} orders that is not in the plan is added first (dated or repeating -> Daily Jobs, undated -> Now or Next). Change it only on ${u}'s direction.`,
    "After every plan.md change, call plan_calendar_sync so the calendar matches the plan.",
    "Handoffs are only for continuing a plan item that is mid-way (for example when the context is full and the session resets): the plan item, what is half done, the next concrete step. Never put plan items in a handoff.",
    "Session end updates plan.md (tick, move to Done, add ordered items) and calls plan_calendar_sync when the plan changed.",
    "Before continuing work from an earlier session, call handoff_read. When the work passes to a later session, call handoff_write.",
    "At session end, call experience_add, then session_end. session_end does not require a handoff note."
  ];
}

export function beginSession(src: BeginSources, run: Run, h: HooksText, provider: string, model: string, memoryLoaded = false): string {
  run.state.begun = true;
  run.state.provider = provider;
  run.state.model = model;
  run.state.persona = null;
  return JSON.stringify(
    {
      ready: false,
      provider,
      model,
      next: "List the active hooks and your tools, mention any open handoffs, show the persona table, and ask the user which persona to use. Wait for the answer, then call persona_select. Do not start task work before that.",
      hooks: hooksList(h),
      hookRules: src.hookRules(),
      tools: ["session_begin", "persona_select", "experience_search", "experience_add", "handoff_read", "handoff_write", "plan_calendar_sync", "calendar_read", "session_end"],
      rules: rules(h.userName),
      spawn: "spawn_agent starts a local Pi child in this workspace: the persona marker locks its persona, it loads only that persona's skills plus MEMORY.md and USER-PREFERENCES.md, and the rheingold hooks apply.",
      personas: src.personas(),
      skills: src.skills(),
      workspaceTools: src.workspaceTools(),
      mcpServers: src.mcpServers(),
      openHandoffs: src.openHandoffs(),
      memory: memoryLoaded ? "Already in context (memoryLoaded). MEMORY.md is the workspace authority." : src.memory(),
      preferences: src.preferences() ?? "USER-PREFERENCES.md is missing; follow MEMORY.md."
    },
    null,
    2
  );
}

export function selectPersona(src: BeginSources, run: Run, personaId: string): string {
  if (!run.state.begun) {
    throw new Error("Call session_begin before persona_select.");
  }
  const identity = src.identity(personaId);
  run.state.persona = personaId;
  return JSON.stringify(
    {
      ready: true,
      provider: run.state.provider,
      model: run.state.model,
      persona: personaId,
      skills: src.personaSkills(personaId),
      next: "Report the available and missing persona skills. Show the plan in this order: first plan.recurring.due (recurring daily, weekly, monthly work due today, with plan.recurring.today; flag plan.recurring.invalid lines), then the Now items of plan.text, then Next briefly. Read calendar.events (today and the next 2 days, all calendars): name fixed appointments and order the work around them (for example checks before a 15:00 meeting, posts in the background). If calendar.ok is false, say so in one line. Then tell the user, in their language, that you are ready for the task.",
      plan: src.plan(),
      calendar: src.calendar(3),
      identity
    },
    null,
    2
  );
}
