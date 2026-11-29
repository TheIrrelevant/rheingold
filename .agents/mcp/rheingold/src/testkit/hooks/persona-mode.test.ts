/*
 * ---metadata---
 * type: test
 * @description: Test kit (no tests, moved from src/hooks/persona-mode.ts in S11b): Shim: the persona mode engine moved to src/features/modes (pilot S7b). Holds the legacy fixed ModeContext (equal to the workspace config) and the root / session wiring for the three mode shims until the hooks move (S9).
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: switchPersona port (pilot S10b); earlier: legacy persona names (CP2 leak item 2); earlier: bodies moved to features/modes; session state through features/session/store.ts
 */
import { readPersonaIdentity } from "../catalog.test.ts";
import * as modes from "../../features/modes/index.ts";
import { createSessionStore, switchPersona } from "../../features/session/index.ts";
import { createTempStore } from "../../infra/index.ts";

export { modeTrigger, requestOf, triggers, type ModeSpec, type Trigger } from "../../features/modes/index.ts";

/** Legacy fixed values until the hook rules take Config in S9. */
export const LEGACY_MODES: modes.ModeContext = {
  userName: "the user",
  agency: "VAULT/3-Agency",
  ideas: "VAULT/2-Ideas",
  research: "VAULT/7-Pennybacker",
  personas: { agency: "elizabeth", creative: "maximilian", pennybacker: "pennybacker" },
  names: { agency: "Lizzy", creative: "Maximilian", pennybacker: "Pennybacker" }
};

export const requestRule = (request: string, missing: string): string => modes.requestRule(LEGACY_MODES.userName, request, missing);

export function onModePrompt(root: string, session: string, prompt: string, spec: modes.ModeSpec): string | undefined {
  const store = createSessionStore(createTempStore());
  const deps: modes.ModeDeps = { session: store, identity: (persona) => readPersonaIdentity(root, persona), switchPersona: (id, persona) => switchPersona({ session: store }, id, persona) };
  return modes.onModePrompt(deps, session, prompt, spec);
}
