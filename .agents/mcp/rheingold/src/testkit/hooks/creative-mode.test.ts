/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/creative-mode.ts in S11b): Shim: the creative mode moved to src/features/modes/logic/specs.ts (pilot S7b). Keeps the old exports for hooks/adapters.ts and the tests with the legacy fixed context until S9.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: bodies moved to features/modes
 */
import { creativeMode } from "../../features/modes/index.ts";
import { LEGACY_MODES, modeTrigger, onModePrompt, type ModeSpec, type Trigger } from "./persona-mode.test.ts";

export const CREATIVE_PERSONA = LEGACY_MODES.personas.creative;

export const CREATIVE_MODE: ModeSpec = creativeMode(LEGACY_MODES);

export function creativeTrigger(prompt: string): Trigger {
  return modeTrigger(CREATIVE_MODE, prompt);
}

export function onCreativePrompt(root: string, session: string, prompt: string): string | undefined {
  return onModePrompt(root, session, prompt, CREATIVE_MODE);
}
