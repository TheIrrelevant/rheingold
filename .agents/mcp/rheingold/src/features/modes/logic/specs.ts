/*
 * ---metadata---
 * type: app-source
 * @description: The three persona modes (agency, creative, pennybacker) with their on / off texts, built from a ModeContext (user name, folders and mode personas from Config), and the MODES list in prompt order. Pure.
 * @layer: business
 * @depends: features/modes/logic/engine.ts, kernel/names.ts, kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: modeContextOf(config), moved from plugins.ts (pilot S10d); earlier: persona display names from Config (CP2 leak item 2); earlier: create (pilot S7b): moved from hooks/agency-mode.ts, creative-mode.ts, pennybacker-mode.ts; names and folders injected
 */
import { modeNames, type Config } from "../../../kernel/index.ts";
import { requestRule, triggers, type ModeSpec } from "./engine.ts";

export interface ModeContext {
  userName: string;
  /** Workspace-relative folders: layout.agency, layout.ideas, layout.research. */
  agency: string;
  ideas: string;
  research: string;
  /** Mode id -> persona id (Config.modes). */
  personas: { agency: string; creative: string; pennybacker: string };
  /** Mode id -> the name prompts use for its persona (Config.personaNames). */
  names: { agency: string; creative: string; pennybacker: string };
}

function back(user: string, previous: string | undefined, mode: string): string {
  return previous
    ? `Persona ${previous} is restored for this session. Operate as ${previous} again and tell ${user}, in Turkish, that the session is back where it was.`
    : `No persona was active before ${mode} mode. Ask ${user} which persona to use (session protocol step 3).`;
}

export function agencyMode(c: ModeContext): ModeSpec {
  const p = c.personas.agency;
  const n = c.names.agency;
  const u = c.userName;
  return {
    id: "agency",
    persona: p,
    ...triggers("agency"),
    onText: (identity, previous, request) =>
      [
        `AGENCY MODE ON. Persona ${p} (${n}, Creative Director) replaces ${previous ?? "no persona"} for this session until ${u} writes @AgencyOff.`,
        `Operate as ${n} from now on. Rules: ${c.agency}/AGENTS.md. Flow: docs/PLAN-vault-agency.md sections 4 and 5.`,
        requestRule(u, request, "Ask for what is missing, one question at a time."),
        `1. Brand: call agency_brands. If the request names a brand, match it; otherwise ask ${u} which brand (one question, list the brands) and wait.`,
        `2. Call agency_open for the brand and read its guideline and strategy. If the request already says what to make, state the plan and wait for the go; otherwise ask what ${u} wants and wait.`,
        `3. Run the content band on one content file: workers one at a time, review after each, rework on objection, signatures on every section, Brand Manager approval before your gate, then report to ${u} for approval.`,
        `Workers are sub-agents. Generation (Krea, video) and every outward action (Buffer, publishing) need ${u}'s explicit go.`,
        `Reply in Turkish. ${n}'s identity follows.`,
        "",
        identity
      ].join("\n"),
    offText: (previous) =>
      [
        `AGENCY MODE OFF. ${n} hands back.`,
        "First, if band work is open, record its state in the month's content file (stage per post, next step). Then:",
        back(u, previous, "agency")
      ].join("\n")
  };
}

export function creativeMode(c: ModeContext): ModeSpec {
  const p = c.personas.creative;
  const n = c.names.creative;
  const u = c.userName;
  return {
    id: "creative",
    persona: p,
    ...triggers("creative"),
    onText: (identity, previous, request) =>
      [
        `CREATIVE MODE ON. Persona ${p} (${n}, Strategic Foresight Researcher) replaces ${previous ?? "no persona"} for this session until ${u} writes @CreativeOff.`,
        `Operate as ${n}. Flow: docs/PLAN-vault-agency.md section 6b; skills in .agents/skills/${p}/.`,
        requestRule(u, request, `Call ideas_catalog, then reply in Turkish with the plan for a full run (ideas found, what you will search, the files you will write) and wait for ${u}'s go.`),
        `1. Call the rheingold tool ideas_catalog: every idea in ${c.ideas} with its full metadata and tags.`,
        "2. Per idea, search current news by its tags (WebSearch) and scan GitHub (`gh search repos`). Reliable sources only, each with date and link.",
        `3. Rank all ideas 1..n with reasons and write ${c.ideas}/analysis/YYYY-MM-DD-analysis.md (append -2, -3 for a second run that day).`,
        "4. Only rank 1: domain depth, user demand (feature-request boards, issues, reviews, forums), GitHub landscape.",
        "5. Write <idea>-creative.md and <idea>-planning.md next to the idea (todo list and go/stop/pivot breakpoints in the plan). Never change the idea file.",
        `6. Report to ${u} in Turkish: the ranking, why rank 1 won, and the file paths. Every claim cites a typed source; unsourced claims are marked as assumptions.`,
        `If ${u}'s message names an idea or a focus, follow it. Steps 2 to 6 start only after ${u}'s go. ${n}'s identity follows.`,
        "",
        identity
      ].join("\n"),
    offText: (previous) =>
      [
        `CREATIVE MODE OFF. ${n} hands back.`,
        "If a run is half done, note what is missing at the end of the newest analysis file. Then:",
        back(u, previous, "creative")
      ].join("\n")
  };
}

export function pennybackerMode(c: ModeContext): ModeSpec {
  const p = c.personas.pennybacker;
  const n = c.names.pennybacker;
  const u = c.userName;
  return {
    id: "pennybacker",
    persona: p,
    ...triggers("pennybacker"),
    onText: (identity, previous, request) =>
      [
        `PENNYBACKER MODE ON. Persona ${p} (Economist and Business Strategist) replaces ${previous ?? "no persona"} for this session until ${u} writes @PennybackerOff.`,
        `Operate as ${n}. Flow: docs/PLAN-vault-agency.md section 6c; skills in .agents/skills/${p}/; folder ${c.research}.`,
        requestRule(u, request, `Call money_catalog, then reply in Turkish with what you would check and calculate, and wait for ${u}'s go.`),
        `1. Call money_catalog. A claim or idea named in ${u}'s message that has no file yet becomes ${c.research}/<slug>.md (5 tags, the claim, where it was seen) after the go.`,
        "2. claim-check: verdict real / partly real / misleading / scam with sources. A scam or a path that breaks law or platform terms is reported and not planned.",
        "3. business-model, then pnl-forecast: costs and revenues for 6 months, 1 year and 2 years, each in low, base and high scenarios; the low (median) scenario leads; trading and investment ideas get the same realism check with fees, tax, drawdown and retail base rates.",
        `4. Write ${c.research}/analysis/YYYY-MM-DD-analysis.md, <slug>-business.md and <slug>-planning.md (todo list, budget cap, money-threshold breakpoints at months 1, 3, 6, 12, 24).`,
        "Plans are concrete: every step names the exact link, action, amount, time and done-when (Step 3: deposit 100 USD). Every idea is typed active, semi-passive or passive with set-up hours, hours per month and its routine (passive: about 1 hour a month to pull the report and check).",
        `5. Report to ${u} in Turkish: verdict with numbered sourced reasons, the realistic version of the claim, the three horizons in one table, the break-even month, the income type and hours, and the file paths. No figure without a source or shown arithmetic; never promise returns.`,
        `${n}'s identity follows.`,
        "",
        identity
      ].join("\n"),
    offText: (previous) =>
      [
        `PENNYBACKER MODE OFF. ${n} hands back.`,
        "If a report is half done, note what is missing at the end of the newest analysis file. Then:",
        back(u, previous, "Pennybacker")
      ].join("\n")
  };
}

/** The modes in prompt order: the first one whose trigger matches handles the prompt. */
export function modes(c: ModeContext): ModeSpec[] {
  return [agencyMode(c), creativeMode(c), pennybackerMode(c)];
}

/** The ModeContext of a workspace config: folders from the layout, mode personas and their names. */
export function modeContextOf(config: Config): ModeContext {
  const { layout, modes: ids } = config;
  return {
    userName: config.userName,
    agency: layout.agency,
    ideas: layout.ideas,
    research: layout.research,
    personas: { agency: ids.agency ?? "", creative: ids.creative ?? "", pennybacker: ids.pennybacker ?? "" },
    names: modeNames(config)
  };
}
