/*
 * ---metadata---
 * type: test
 * @description: Content band with neutral persona ids: parser, section owners and signatures, a signed stage move by its role, an unknown writer, and the shell rule for content files.
 * @depends: features/content-band/index.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7b, before Checkpoint 2)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import * as band from "./index.ts";

const roles: band.BandRoles = { lizzy: ["lea"], copywriter: ["cal"], "brand manager": ["bob"], "social media manager": ["sam"], assets: ["art", "lea"] };
const sig = (persona: string, date: string, extra = "") => `\`\`\`signature\npersona: ${persona}\nrole: r\nmodel: m\nstage: s\n${extra}date: ${date}\n\`\`\`\n`;
const doc = (stage: string, copy: string, notes = "") => `---\ntitle: Month\n---\n# Plan\n\n## Post 01 . stage: ${stage}\n\n### Copy\n${copy}\n${notes}`;

test("parser: head, posts, sections, signatures, roles", () => {
  const parsed = band.parseContent(doc("copy", `Text\n${sig("cal", "2026-11-01 10:00")}`));
  const post = parsed.posts.get("01");
  assert.equal(post?.stage, "copy");
  assert.deepEqual([...(post?.sections.keys() ?? [])], ["Copy"]);
  assert.equal(band.signatures(post?.sections.get("Copy") ?? "")[0].persona, "cal");
  assert.equal(band.sectionRole("Notes / Brand Manager"), "brand manager");
  assert.equal(band.sectionRole("Schedule"), "social media manager");
});

test("section owner with a new signature passes; others and unsigned edits are denied", () => {
  const before = doc("copy", `Text\n${sig("cal", "2026-11-01 10:00")}`);
  const signed = doc("copy", `Text v2\n${sig("cal", "2026-11-01 10:00")}${sig("cal", "2026-11-02 10:00")}`);
  assert.equal(band.checkBand(roles, before, signed, "cal", "Lea").allow, true);
  assert.equal(band.checkBand(roles, before, signed, "bob", "Lea").allow, false);
  assert.equal(band.checkBand(roles, before, doc("copy", `Text v2\n${sig("cal", "2026-11-01 10:00")}`), "cal", "Lea").allow, false);
  assert.match(JSON.stringify(band.checkBand(roles, before, signed, undefined, "Lea")), /persona is unknown/);
});

test("stage move by its role, signed at least as late as anyone", () => {
  const before = doc("copy", `T\n${sig("cal", "2026-11-01 10:00")}`);
  const notes = `### Notes / Lizzy\nok\n${sig("lea", "2026-11-03 09:00")}`;
  assert.equal(band.checkBand(roles, before, doc("assets", `T\n${sig("cal", "2026-11-01 10:00")}`, notes), "lea", "Lea").allow, true);
  assert.equal(band.checkBand(roles, before, doc("assets", `T\n${sig("cal", "2026-11-01 10:00")}`), "cal", "Lea").allow, false);
});

test("shell: reads pass, writes to content files are denied", () => {
  const name = /\d{4}-\d{2}\.md/i;
  assert.equal(band.checkBandCommand(name, "cat content/2026-11/2026-11.md").allow, true);
  assert.equal(band.checkBandCommand(name, "echo x > 2026-11.md").allow, false);
  assert.equal(band.checkBandCommand(name, "sed -i '' s/a/b/ 2026-11.md").allow, false);
  assert.equal(band.checkBandCommand(name, "rm notes.txt").allow, true);
});
