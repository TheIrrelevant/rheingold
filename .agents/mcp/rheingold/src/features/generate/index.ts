/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the generate feature (ADR 0014). Re-exports only.
 * @layer: surface
 * @depends: features/generate/logic.ts, rules.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (12f D1)
 */
export { checkGenerate, GENERATION_TOOLS, isGenerationTool, mcpParts, onGeneratePrompt } from "./logic.ts";
export { generateGateRule, type GenerateRuleDeps } from "./rules.ts";
