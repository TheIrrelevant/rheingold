/*
 * ---metadata---
 * type: app-source
 * @description: Hook rule of the generate feature (ADR 0014): "go generate" opens generation for the turn; a generation tool outside such a turn is denied.
 * @layer: backend
 * @depends: features/generate/logic.ts, kernel/hook-rule.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (12f D1, ADR 0014)
 */
import type { HookRule, SessionPort } from "../../kernel/index.ts";
import { checkGenerate, onGeneratePrompt } from "./logic.ts";

export interface GenerateRuleDeps {
  session: SessionPort;
  userName: string;
}

export function generateGateRule(deps: GenerateRuleDeps): HookRule {
  return {
    id: "generate-gate",
    description: "Krea, Blender, Adobe generative and ComfyUI generation only in a turn where the user wrote go generate",
    onPrompt: (ev) => onGeneratePrompt(deps.session, deps.userName, ev.session, ev.prompt),
    onPreTool: (ev) => checkGenerate(deps.session, deps.userName, ev.session, ev.tool)
  };
}
