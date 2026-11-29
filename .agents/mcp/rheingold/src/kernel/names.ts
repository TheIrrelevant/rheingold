/*
 * ---metadata---
 * type: app-source
 * @description: Display names for personas from Config.personaNames (falling back to the id), and the persona names of the three modes. Pure.
 * @layer: shared
 * @depends: kernel/ports.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (CP2 leak item 2)
 */
import type { Config } from "./ports.ts";

type Names = Pick<Config, "personaNames" | "modes">;

/** The name prompts use for a persona: Config.personaNames, else the id itself. */
export function personaName(config: Pick<Config, "personaNames">, id: string): string {
  return config.personaNames[id] ?? id;
}

/** The persona name of a mode (Config.modes), or `fallback` when the mode has no persona. */
export function modePersonaName(config: Names, mode: string, fallback: string): string {
  const id = config.modes[mode];
  return id ? personaName(config, id) : fallback;
}

/** Persona names of the agency, creative and pennybacker modes. */
export function modeNames(config: Names): { agency: string; creative: string; pennybacker: string } {
  return {
    agency: modePersonaName(config, "agency", "the agency lead"),
    creative: modePersonaName(config, "creative", "the creative researcher"),
    pennybacker: modePersonaName(config, "pennybacker", "the economist")
  };
}
