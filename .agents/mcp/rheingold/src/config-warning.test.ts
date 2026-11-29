/*
 * ---metadata---
 * type: test
 * @description: The config-warning hook rule through hookEngine: a workspace without (or with a broken) rheingold.config.json gets the note on every prompt, after the other texts; a valid config adds nothing.
 * @depends: plugins.ts, infra/index.ts, infra/config.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S10d)
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createConfig } from "./infra/config.ts";
import { createCalendarBridge, createClock, createFs, createGit, createHasher, createLog, createPaths, createTempStore, createTranscript, createUsageSnapshot } from "./infra/index.ts";
import type { HookInfra } from "./kernel/index.ts";
import { hookEngine } from "./plugins.ts";

function promptText(config: string | undefined): string | undefined {
  const root = mkdtempSync(join(tmpdir(), "cfg-"));
  mkdirSync(join(root, ".agents/personas/example-engineer"), { recursive: true });
  writeFileSync(join(root, ".agents/personas/example-engineer/identity.md"), "# example-engineer\n");
  if (config !== undefined) writeFileSync(join(root, "rheingold.config.json"), config);
  const ctx = { config: createConfig(root, {}), paths: createPaths(root), clock: createClock(), hash: createHasher(), log: createLog(() => undefined) };
  const io: HookInfra = {
    fs: createFs(),
    calendar: createCalendarBridge({ disabled: true }),
    load: (file) => import(file),
    temp: createTempStore(),
    git: createGit(),
    transcript: createTranscript(),
    usage: createUsageSnapshot(join(root, "usage.json"))
  };
  const out = hookEngine(ctx, io)({ hook_event_name: "UserPromptSubmit", session_id: `cfg-${randomUUID()}`, prompt: "hello" });
  return out.kind === "context" ? out.text : undefined;
}

test("a missing config adds the warning after the protocol text", () => {
  const text = promptText(undefined) ?? "";
  assert.match(text, /\nConfig warning: rheingold\.config\.json is missing: neutral defaults in use\. The hook rules run on neutral defaults/);
});

test("a broken config is named too", () => {
  assert.match(promptText("{ not json") ?? "", /Config warning: rheingold\.config\.json is broken/);
});

test("a valid config adds no note", () => {
  assert.doesNotMatch(promptText('{"userName": "the user"}') ?? "", /Config warning/);
});
