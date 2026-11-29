/*
 * ---metadata---
 * type: test
 * @description: Config contract (ADR 0006): neutral defaults without a file, workspace file merged over the defaults, missing config in a rheingold workspace (.agents/personas) and broken config give defaults plus a warning and never throw, F8 env flags, node path precedence.
 * @depends: infra/config.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: workspace marker .agents/personas; earlier: create (pilot S4)
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { CONFIG_FILE, createConfig, DEFAULT_LAYOUT } from "./config.ts";

const root = (files: Record<string, string> = {}, vault = false) => {
  const dir = mkdtempSync(join(tmpdir(), "rheingold-config-"));
  if (vault) mkdirSync(join(dir, ".agents", "personas"), { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
  return dir;
};

test("neutral defaults without a config file and without .agents/personas: no warning", () => {
  const config = createConfig(root(), {}, "/usr/bin/node");
  assert.deepEqual(config.layout, DEFAULT_LAYOUT);
  assert.equal(config.userName, "the user");
  assert.equal(config.blockedChars, undefined);
  assert.equal(config.node, "/usr/bin/node");
  assert.deepEqual(config.modes, {});
  assert.deepEqual(config.band, {});
  assert.equal(config.advisorName, undefined);
  assert.equal(config.warning, undefined);
});

test("the workspace file merges over the defaults", () => {
  const file = {
    agency: "space/agency/",
    brand: { content: "3-Content" },
    contentFile: "<YYYY-MM>/<YYYY-MM>-content.md",
    userName: "Boss",
    blockedChars: "turkish",
    node: "/opt/node",
    modes: { agency: "lead", broken: 3 },
    band: { copywriter: ["writer", 1] },
    advisorName: "Adviser"
  };
  const config = createConfig(root({ [CONFIG_FILE]: JSON.stringify(file) }), {}, "/usr/bin/node");
  assert.equal(config.layout.agency, "space/agency");
  assert.deepEqual(config.layout.brand, { ...DEFAULT_LAYOUT.brand, content: "3-Content" });
  assert.equal(config.layout.contentFile, "<YYYY-MM>/<YYYY-MM>-content.md");
  assert.equal(config.layout.profile, DEFAULT_LAYOUT.profile);
  assert.equal(config.userName, "Boss");
  assert.equal(config.blockedChars, "turkish");
  assert.equal(config.node, "/opt/node");
  assert.deepEqual(config.modes, { agency: "lead" });
  assert.deepEqual(config.band, { copywriter: ["writer"] });
  assert.equal(config.advisorName, "Adviser");
  assert.equal(config.warning, undefined);
  assert.equal("userName" in config.layout, false, "extra keys stay out of the layout");
});

test("a missing config in a rheingold workspace (.agents/personas) and a broken config give defaults and a warning", () => {
  const missing = createConfig(root({}, true), {});
  assert.deepEqual(missing.layout, DEFAULT_LAYOUT);
  assert.match(missing.warning ?? "", /missing/);
  const broken = createConfig(root({ [CONFIG_FILE]: "{ not json" }), {});
  assert.deepEqual(broken.layout, DEFAULT_LAYOUT);
  assert.match(broken.warning ?? "", /broken/);
  const list = createConfig(root({ [CONFIG_FILE]: "[1, 2]" }), {});
  assert.match(list.warning ?? "", /not a JSON object/);
});

test("F8 env flags are read once into flags; RHEINGOLD_NODE wins over the file", () => {
  const dir = root({ [CONFIG_FILE]: JSON.stringify({ node: "/opt/node" }) });
  const config = createConfig(dir, {
    RHEINGOLD_ADVISOR_MAX_CONTEXT: "250000",
    RHEINGOLD_NO_CALENDAR: "1",
    RHEINGOLD_USAGE_FILE: "/tmp/usage.json",
    RHEINGOLD_CHILD: "1",
    RHEINGOLD_NODE: "/env/node"
  });
  assert.deepEqual(config.flags, { advisorMaxContext: 250000, noCalendar: true, usageFile: "/tmp/usage.json", child: true });
  assert.equal(config.node, "/env/node");
  assert.equal(createConfig(dir, { RHEINGOLD_ADVISOR_MAX_CONTEXT: "-5" }).flags.advisorMaxContext, undefined);
});
