/*
 * ---metadata---
 * type: test
 * @description: Generation gate on fakes (12f D1, ADR 0014): tool matching across hosts, "go generate" opens one turn only, children and other tools.
 * @depends: features/generate/logic.ts, features/session/store.ts, infra/fakes.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (12f D1)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { memoryTempStore } from "../../infra/fakes.ts";
import { createSessionStore } from "../session/index.ts";
import { checkGenerate, isGenerationTool, onGeneratePrompt } from "./logic.ts";

test("generation tools are matched by server and tool in every host format", () => {
  for (const name of ["mcp__krea-ai__generate_image", "mcp__krea-ai__enhance_video", "mcp__krea-ai__remove_background", "mcp__blender__generate_3d", "mcp__blender__generate_gaussian_world", "mcp__claude_ai_Adobe__image_generative_expand", "mcp__rheingold__comfy_generate", "MCP:generate_video", "MCP:comfy_generate"]) {
    assert.equal(isGenerationTool(name), true, name);
  }
  for (const name of ["mcp__krea-ai__list_models", "mcp__krea-ai__get_balance", "mcp__blender__get_scene_info", "mcp__blender__execute_blender_code", "mcp__rheingold__comfy_status", "mcp__other__generate_image", "Write", "Bash", "MCP:list_models"]) {
    assert.equal(isGenerationTool(name), false, name);
  }
});

test("go generate opens generation for one turn only", () => {
  const session = createSessionStore(memoryTempStore());
  const tool = "mcp__krea-ai__generate_image";
  assert.equal(checkGenerate(session, "the user", "s", tool).allow, false);
  assert.match(onGeneratePrompt(session, "the user", "s", "ok, go generate the hero") ?? "", /open for this turn only/);
  assert.equal(checkGenerate(session, "the user", "s", tool).allow, true);
  assert.equal(onGeneratePrompt(session, "the user", "s", "next"), undefined);
  const denied = checkGenerate(session, "the user", "s", tool);
  assert.match(denied.allow ? "" : denied.reason, /go generate/);
  assert.equal(checkGenerate(session, "the user", "s", "mcp__krea-ai__list_models").allow, true);
});

test("a child never opens generation", () => {
  const session = createSessionStore(memoryTempStore());
  session.patch("c", "session", "child", true);
  assert.equal(onGeneratePrompt(session, "the user", "c", "go generate"), undefined);
  assert.equal(checkGenerate(session, "the user", "c", "mcp__blender__generate_image").allow, false);
});
