/*
 * ---metadata---
 * type: test
 * @description: Checks agency mode (Protocol A): @Agency and /agency swap in Lizzy, @AgencyOff restores the previous persona, children never switch, and the brand catalog.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: fixture writes rheingold.config.json (pilot S5b); earlier: 5-Past Posts/YYYY/MM renamed to 5-Archive/YYYY/<Month> (the user); earlier: first version
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { listBrands, openBrand } from "./testkit/agency.test.ts";
import { handle } from "./testkit/hooks/adapters.test.ts";
import { agencyTrigger } from "./testkit/hooks/agency-mode.test.ts";
import { readState, writeState } from "./testkit/hooks/session-gate.test.ts";

/** A temporary workspace with Lizzy's identity and two brands. */
function workspace(): string {
  const root = mkdtempSync(join(tmpdir(), "agency-"));
  // The workspace layout and texts come from the workspace config (pilot S5b).
  writeFileSync(join(root, "rheingold.config.json"), JSON.stringify({
    agency: "VAULT/3-Agency",
    brand: { guideline: "1-Brand Guideline", strategy: "2-Strategy", content: "3-Content", reports: "4-Reports", archive: "5-Archive" },
    contentFile: "<YYYY-MM>/<YYYY-MM>-content.md",
    userName: "the user",
    defaultGuideline: { brand: "Kraftreich", path: "VAULT/3-Agency/Instagram/Kraftreich/1-Brand Guideline/BRAND-GUIDELINE.md" }
  }));
  mkdirSync(join(root, ".agents/personas/elizabeth"), { recursive: true });
  writeFileSync(join(root, ".agents/personas/elizabeth/identity.md"), "---\nname: elizabeth\n---\n# Elizabeth\n");
  const li = join(root, "VAULT/3-Agency/LinkedIn/ExampleBrand");
  for (const section of ["1-Brand Guideline", "2-Strategy", "3-Content/2026-11", "4-Reports", "5-Archive"]) {
    mkdirSync(join(li, section), { recursive: true });
  }
  writeFileSync(join(li, "2-Strategy/todo.md"), "---\ndescription: Open tasks.\n---\n");
  writeFileSync(join(li, "3-Content/2026-11/2026-11-content.md"), "---\ndescription: November posts.\n---\n");
  const ig = join(root, "VAULT/3-Agency/Instagram/Kraftreich/1-Brand Guideline");
  mkdirSync(ig, { recursive: true });
  writeFileSync(join(ig, "BRAND-GUIDELINE.md"), "---\ndescription: Kraftreich guideline.\n---\n");
  return root;
}

function prompt(root: string, session: string, text: string): string {
  const out = handle(root, { hook_event_name: "UserPromptSubmit", session_id: session, prompt: text, cwd: root });
  return out.kind === "context" ? out.text ?? "" : "";
}

test("triggers: @Agency and /agency switch on, @AgencyOff and /agencyoff switch off, plain words do not", () => {
  assert.equal(agencyTrigger("@Agency"), "on");
  assert.equal(agencyTrigger("arkadaslar @agency kasim postlari"), "on");
  assert.equal(agencyTrigger("/agency"), "on");
  assert.equal(agencyTrigger("@AgencyOff"), "off");
  assert.equal(agencyTrigger("/agencyoff"), "off");
  assert.equal(agencyTrigger("@Agency-Off"), "off");
  assert.equal(agencyTrigger("the agency team"), undefined);
  assert.equal(agencyTrigger("mail@agency.de"), undefined);
  assert.equal(agencyTrigger("@Agencyx"), undefined);
});

test("@Agency swaps in Lizzy and @AgencyOff restores the previous persona", () => {
  const root = workspace();
  const id = `agency-${randomUUID()}`;
  writeState(id, { persona: "example-engineer" });

  const on = prompt(root, id, "@Agency");
  assert.match(on, /AGENCY MODE ON\. Persona elizabeth \(Lizzy, Creative Director\) replaces example-engineer/);
  assert.match(on, /# Elizabeth/, "Lizzy's identity is injected");
  assert.deepEqual([readState(id).persona, readState(id).previousPersona, readState(id).mode], ["elizabeth", "example-engineer", "agency"]);

  assert.match(prompt(root, id, "@Agency again"), /already on/);
  assert.equal(readState(id).previousPersona, "example-engineer", "a second @Agency keeps the original persona");

  const off = prompt(root, id, "is bitti @AgencyOff");
  assert.match(off, /AGENCY MODE OFF.*\n.*\nPersona example-engineer is restored/);
  assert.deepEqual([readState(id).persona, readState(id).mode], ["example-engineer", undefined]);
  assert.match(prompt(root, id, "@AgencyOff"), /not on/);
});

test("@Agency as the very first message opens the session gate with Lizzy; off then asks for a persona", () => {
  const root = workspace();
  const id = `agency-${randomUUID()}`;
  const on = prompt(root, id, "@Agency");
  assert.match(on, /replaces no persona/);
  assert.equal(readState(id).persona, "elizabeth");
  const gate = handle(root, { hook_event_name: "PreToolUse", session_id: id, tool_name: "Read", tool_input: {}, cwd: root });
  assert.equal(gate.kind === "verdict" && gate.verdict.allow, true);
  assert.match(prompt(root, id, "@AgencyOff"), /Ask the user which persona/);
  assert.equal(readState(id).persona, undefined);
});

test("a spawned child never switches into agency mode", () => {
  const root = workspace();
  const id = `agency-${randomUUID()}`;
  prompt(root, id, "[rheingold persona=clara] write posts, then @Agency");
  assert.notEqual(readState(id).persona, "elizabeth");
  assert.notEqual(readState(id).mode, "agency");
});

test("brands come from VAULT/3-Agency/<Platform>/<Brand>; agency_open returns files and flags a missing guideline", () => {
  const root = workspace();
  assert.deepEqual(listBrands(root), ["Instagram/Kraftreich", "LinkedIn/ExampleBrand"]);
  const li = openBrand(root, "linkedin/examplebrand");
  assert.equal(li.brand, "LinkedIn/ExampleBrand");
  assert.ok(li.guidelineMissing);
  assert.deepEqual(li.strategy, [{ path: "VAULT/3-Agency/LinkedIn/ExampleBrand/2-Strategy/todo.md", description: "Open tasks." }]);
  assert.deepEqual(li.contentMonths, ["2026-11"]);
  assert.equal(li.latestContent[0].description, "November posts.");
  const ig = openBrand(root, "Instagram/Kraftreich");
  assert.equal(ig.guidelineMissing, undefined);
  assert.equal(ig.guideline[0].description, "Kraftreich guideline.");
  assert.throws(() => openBrand(root, "TikTok/Nobody"), /Unknown brand/);
});
