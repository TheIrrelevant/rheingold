/*
 * ---metadata---
 * type: test
 * @description: Checks creative mode (Protocol D): @Creative swaps in Maximilian, mode-to-mode switches keep the original persona, and the idea catalog.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: fixture writes rheingold.config.json (pilot S5b); earlier: first version
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { handle } from "./testkit/hooks/adapters.test.ts";
import { creativeTrigger } from "./testkit/hooks/creative-mode.test.ts";
import { readState, writeState } from "./testkit/hooks/session-gate.test.ts";
import { ideasCatalog, metadataOf, moneyCatalog } from "./testkit/ideas.test.ts";

function workspace(): string {
  const root = mkdtempSync(join(tmpdir(), "creative-"));
  // Idea folders come from the workspace config (pilot S5b).
  writeFileSync(join(root, "rheingold.config.json"), JSON.stringify({ ideas: "VAULT/2-Ideas", research: "VAULT/7-Pennybacker", ideaTags: 5 }));
  for (const id of ["maximilian", "elizabeth"]) {
    mkdirSync(join(root, ".agents/personas", id), { recursive: true });
    writeFileSync(join(root, ".agents/personas", id, "identity.md"), `---\nname: ${id}\n---\n# ${id}\n`);
  }
  const ideas = join(root, "VAULT/2-Ideas");
  mkdirSync(join(ideas, "analysis"), { recursive: true });
  writeFileSync(join(ideas, "schattenkrone.md"), "---\ntype: idea\ndescription: >\n  Ableton based music\n  design app.\ntags: [music, ableton, application, ai, orchestral]\n---\n\nMusic Design Application\n");
  writeFileSync(join(ideas, "half.md"), "---\ndescription: Few tags.\ntags: [a, b]\n---\nBody");
  writeFileSync(join(ideas, "schattenkrone-creative.md"), "---\ntype: creative\n---\n");
  writeFileSync(join(ideas, "INDEX.md"), "---\ntype: index\n---\n");
  writeFileSync(join(ideas, "analysis/2026-10-29-analysis.md"), "---\ntype: analysis\n---\n");
  writeFileSync(join(ideas, "analysis/2026-10-30-analysis.md"), "---\ntype: analysis\n---\n");
  return root;
}

const prompt = (root: string, id: string, text: string) => {
  const out = handle(root, { hook_event_name: "UserPromptSubmit", session_id: id, prompt: text, cwd: root });
  return out.kind === "context" ? out.text ?? "" : "";
};

test("triggers: @Creative and /creative on, @CreativeOff and /creativeoff off", () => {
  assert.equal(creativeTrigger("@Creative"), "on");
  assert.equal(creativeTrigger("/creative schattenkrone"), "on");
  assert.equal(creativeTrigger("@CreativeOff"), "off");
  assert.equal(creativeTrigger("/creativeoff"), "off");
  assert.equal(creativeTrigger("a creative idea"), undefined);
  assert.equal(creativeTrigger("@creative-director"), undefined);
});

test("@Creative swaps in Maximilian and @CreativeOff restores the persona", () => {
  const root = workspace();
  const id = `creative-${randomUUID()}`;
  writeState(id, { persona: "example-engineer" });
  assert.match(prompt(root, id, "@Creative"), /CREATIVE MODE ON\. Persona maximilian .* replaces example-engineer/);
  assert.deepEqual([readState(id).persona, readState(id).mode, readState(id).previousPersona], ["maximilian", "creative", "example-engineer"]);
  assert.match(prompt(root, id, "@AgencyOff"), /agency mode is not on/);
  assert.match(prompt(root, id, "@CreativeOff"), /Persona example-engineer is restored/);
  assert.deepEqual([readState(id).persona, readState(id).mode], ["example-engineer", undefined]);
});

test("switching from agency to creative keeps the original persona", () => {
  const root = workspace();
  const id = `creative-${randomUUID()}`;
  writeState(id, { persona: "example-engineer" });
  prompt(root, id, "@Agency");
  prompt(root, id, "@Creative");
  assert.deepEqual([readState(id).persona, readState(id).mode, readState(id).previousPersona], ["maximilian", "creative", "example-engineer"]);
  prompt(root, id, "@CreativeOff");
  assert.equal(readState(id).persona, "example-engineer");
});

test("the idea catalog reads full metadata and skips outputs, the index and analyses", () => {
  const root = workspace();
  const catalog = ideasCatalog(root);
  assert.deepEqual(catalog.ideas.map((idea) => idea.slug), ["half", "schattenkrone"]);
  const s = catalog.ideas[1];
  assert.equal(s.metadata.description, "Ableton based music design app.");
  assert.deepEqual(s.tags, ["music", "ableton", "application", "ai", "orchestral"]);
  assert.equal(s.summary, "Music Design Application");
  assert.equal(s.creative, "VAULT/2-Ideas/schattenkrone-creative.md");
  assert.equal(s.planning, undefined);
  assert.deepEqual(catalog.tagWarnings, ["half: 2 tags (rule: exactly 5)"]);
  assert.equal(catalog.latestAnalysis, "VAULT/2-Ideas/analysis/2026-10-30-analysis.md");
  assert.deepEqual(metadataOf("no header"), {});
});

test("the trigger message's request reaches the mode persona, which must state its plan and wait", () => {
  const root = workspace();
  const id = `creative-${randomUUID()}`;
  writeState(id, { persona: "example-engineer" });
  const on = prompt(root, id, "@Agency kraftreich icin sosyal medya postlarina basla");
  assert.match(on, /the user's request in the trigger message: "kraftreich icin sosyal medya postlarina basla"/);
  assert.match(on, /Start no work .* before the user's go/);
  prompt(root, id, "@AgencyOff");
  assert.match(prompt(root, id, "@Creative"), /carries no request beyond the trigger/);
});

test("@Pennybacker swaps in Pennybacker; money_catalog reads VAULT/7-Pennybacker and skips business and planning files", () => {
  const root = workspace();
  mkdirSync(join(root, ".agents/personas/pennybacker"), { recursive: true });
  writeFileSync(join(root, ".agents/personas/pennybacker/identity.md"), "---\nname: pennybacker\n---\n# Pennybacker\n");
  const money = join(root, "VAULT/7-Pennybacker");
  mkdirSync(join(money, "analysis"), { recursive: true });
  writeFileSync(join(money, "grok-trading-bot.md"), "---\ntype: money-idea\ndescription: Grok bot 3000 to 30000 claim.\ntags: [trading, ai, grok, claim, crypto]\n---\nSeen on X.\n");
  writeFileSync(join(money, "grok-trading-bot-business.md"), "---\ntype: business\n---\n");
  const id = `penny-${randomUUID()}`;
  writeState(id, { persona: "example-engineer" });
  assert.match(prompt(root, id, "@Pennybacker grok bot iddiasini incele"), /PENNYBACKER MODE ON\. Persona pennybacker .* replaces example-engineer[\s\S]*request in the trigger message: "grok bot iddiasini incele"/);
  assert.equal(readState(id).mode, "pennybacker");
  assert.match(prompt(root, id, "@PennybackerOff"), /Persona example-engineer is restored/);
  const catalog = moneyCatalog(root);
  assert.deepEqual(catalog.ideas.map((idea) => idea.slug), ["grok-trading-bot"]);
  assert.deepEqual(catalog.ideas[0].outputs, { business: "VAULT/7-Pennybacker/grok-trading-bot-business.md" });
});
