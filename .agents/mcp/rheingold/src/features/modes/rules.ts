/*
 * ---metadata---
 * type: app-source
 * @description: Hook rule of the modes feature: on a prompt, the first mode (list order) whose trigger matches switches the persona and returns its context.
 * @layer: backend
 * @depends: features/modes/logic/engine.ts, kernel/hook-rule.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S9b)
 */
import type { HookRule } from "../../kernel/index.ts";
import { onModePrompt, type ModeDeps, type ModeSpec } from "./logic/engine.ts";

export function modesRule(deps: ModeDeps, specs: ModeSpec[]): HookRule {
  return {
    id: "modes",
    description: "mode triggers swap the persona until the mode's off trigger",
    onPrompt: (ev) => {
      for (const spec of specs) {
        const text = onModePrompt(deps, ev.session, ev.prompt, spec);
        if (text !== undefined && text !== null) return text;
      }
      return undefined;
    }
  };
}
