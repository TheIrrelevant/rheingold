/*
 * ---metadata---
 * type: test
 * @description: Persona modes with a neutral ModeContext: triggers, the request after the trigger, switching on and off through SessionPort, mode to mode keeps the first persona, children never switch, missing identity text.
 * @depends: features/modes/index.ts, features/session/index.ts, infra/fakes.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: switchPersona port (pilot S10b); earlier: create (pilot S7b, before Checkpoint 2)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createSessionStore, switchPersona } from "../session/index.ts";
import { memoryTempStore } from "../../infra/fakes.ts";
import * as modes from "./index.ts";

const context: modes.ModeContext = { userName: "the user", agency: "agency", ideas: "knowledge/ideas", research: "knowledge/research", personas: { agency: "lead", creative: "scout", pennybacker: "banker" }, names: { agency: "Lea", creative: "Scout", pennybacker: "Banker" } };
const [agency, creative] = modes.modes(context);

test("triggers and request", () => {
  assert.equal(modes.modeTrigger(agency, "@Agency make posts"), "on");
  assert.equal(modes.modeTrigger(agency, "@AgencyOff"), "off");
  assert.equal(modes.modeTrigger(agency, "mail@agency.com"), undefined);
  assert.equal(modes.requestOf(agency, "@Agency make 3 posts"), "make 3 posts");
  assert.match(modes.requestRule("the user", "", "Ask."), /^the user's message carries no request/);
});

test("on, mode to mode, off through SessionPort", () => {
  const session = createSessionStore(memoryTempStore());
  const deps: modes.ModeDeps = { session, identity: (p) => `identity of ${p}`, switchPersona: (id, p) => switchPersona({ session }, id, p) };
  session.patch("s", "session", "persona", "amy");
  const on = modes.onModePrompt(deps, "s", "@Agency make posts", agency) ?? "";
  assert.match(on, /Persona lead \(Lea, Creative Director\) replaces amy .* until the user writes @AgencyOff/);
  assert.match(on, /Rules: agency\/AGENTS\.md/);
  assert.match(on, /identity of lead$/);
  modes.onModePrompt(deps, "s", "/creative", creative);
  assert.deepEqual([session.read("s").mode, session.read("s").persona, session.read("s").previousPersona], ["creative", "scout", "amy"]);
  assert.match(modes.onModePrompt(deps, "s", "@AgencyOff", agency) ?? "", /agency mode is not on/);
  assert.match(modes.onModePrompt(deps, "s", "@CreativeOff", creative) ?? "", /Persona amy is restored/);
  assert.deepEqual([session.read("s").mode, session.read("s").persona], [undefined, "amy"]);
});

test("children never switch; a missing identity is named", () => {
  const session = createSessionStore(memoryTempStore());
  session.patch("c", "session", "child", true);
  const deps: modes.ModeDeps = { session, identity: () => { throw new Error("missing"); }, switchPersona: (id, p) => switchPersona({ session }, id, p) };
  assert.equal(modes.onModePrompt(deps, "c", "@Agency", agency), undefined);
  assert.match(modes.onModePrompt(deps, "s2", "@Agency", agency) ?? "", /identity file missing: \.agents\/personas\/lead\/identity\.md/);
});
