/*
 * ---metadata---
 * type: test
 * @description: Provider contract (RULE.md 7, static parts): every provider has an id, model rules whose default model is included and a paid hint, a known startup mode, and the four methods. Runs on a fake and on the Pi provider without starting a process.
 * @depends: provider.ts, policy.ts, providers/pi.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (rheingold close-out C2)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Provider } from "./provider.ts";
import { piProvider } from "./providers/pi.ts";

const fake: Provider = {
  id: "fake",
  rules: { defaultModel: "fake/free", isIncluded: (m) => m.id.endsWith("free"), paidHint: "free only" },
  startup: "mcp",
  models: async () => [],
  status: async () => ({ loggedIn: true }) as never,
  spawn: async () => ({}) as never,
  resume: async () => ({}) as never
};

for (const provider of [fake, piProvider]) {
  test(`provider contract: ${provider.id}`, () => {
    assert.match(provider.id, /^[a-z][a-z0-9-]*$/);
    assert.ok(provider.rules.defaultModel.length > 0);
    assert.equal(provider.rules.isIncluded({ id: provider.rules.defaultModel } as never), true, "the default model is included");
    assert.ok(provider.rules.paidHint.length > 0);
    assert.ok(provider.startup === undefined || provider.startup === "mcp" || provider.startup === "marker");
    for (const method of ["models", "status", "spawn", "resume"] as const) assert.equal(typeof provider[method], "function");
  });
}
