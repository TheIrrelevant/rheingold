/*
 * ---metadata---
 * type: app-source
 * @description: Public surface of the ComfyUI plugin (ADR 0014). Re-exports only.
 * @layer: surface
 * @depends: features/comfy/logic.ts, external.ts, tools.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (12f D3)
 */
export { createComfyPort, type ComfyOptions } from "./external.ts";
export { insideRoot, type ComfyPort, type GenerateRequest, type ParamValue } from "./logic.ts";
export { registerComfyTools } from "./tools.ts";
