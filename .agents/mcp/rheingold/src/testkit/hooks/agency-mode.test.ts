/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/agency-mode.ts in S11b): Shim: the agency mode moved to src/features/modes/logic/specs.ts (pilot S7b). Keeps the old exports for hooks/adapters.ts and the tests with the legacy fixed context until S9.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/modes
 */
import { agencyMode } from "../../features/modes/index.ts";
import { LEGACY_MODES, modeTrigger, onModePrompt, type ModeSpec, type Trigger } from "./persona-mode.test.ts";

export const AGENCY_PERSONA = LEGACY_MODES.personas.agency;

export const AGENCY_MODE: ModeSpec = agencyMode(LEGACY_MODES);

export type AgencyTrigger = Trigger;

export function agencyTrigger(prompt: string): Trigger {
  return modeTrigger(AGENCY_MODE, prompt);
}

export function onAgencyPrompt(root: string, session: string, prompt: string): string | undefined {
  return onModePrompt(root, session, prompt, AGENCY_MODE);
}
