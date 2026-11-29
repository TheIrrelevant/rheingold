/*
 * ---metadata---
 * type: test
 * @description: Checks Protocol C: past post and report naming in 3-Agency, and exactly 5 tags on idea files in 2-Ideas.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: shell test uses the <Month> archive folder (pilot CP0); earlier: 5-Archive rename, first version
 */
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkCommand } from "./testkit/hooks/process-guard.test.ts";
import { checkVaultCommand, checkVaultWrite } from "./testkit/hooks/vault-rules.test.ts";

const root = mkdtempSync(join(tmpdir(), "vault-rules-"));
const at = (rel: string) => join(root, rel);
const PAST = "VAULT/3-Agency/LinkedIn/ExampleBrand/5-Archive";
const REPORTS = "VAULT/3-Agency/Instagram/Kraftreich/4-Reports";
const idea = (tags: string) => `---\ntype: idea\ndescription: x\n${tags}\n---\n# Idea\n`;
const ok = (rel: string, after = "---\ntype: x\n---\n") => assert.equal(checkVaultWrite(root, at(rel), after).allow, true, rel);
const no = (rel: string, after = "---\ntype: x\n---\n") => assert.equal(checkVaultWrite(root, at(rel), after).allow, false, rel);

test("archive: 5-Archive/YYYY/<Month>/YYYY-MM-DD-post|story.md, media share the stem with -NN", () => {
  ok(`${PAST}/2026/November/2026-11-03-post.md`);
  ok(`${PAST}/2026/November/2026-11-05-story.md`);
  ok(`${PAST}/2026/November/2026-11-03-post-01.jpg`);
  ok(`${PAST}/2026/November/2026-11-26-post-01.mp4`);
  no(`${PAST}/2026/November/post-01.md`);
  no(`${PAST}/2026/December/2026-11-03-post.md`);
  no(`${PAST}/2026/11/2026-11-03-post.md`);
  no(`${PAST}/2026/november/2026-11-03-post.md`);
  no(`${PAST}/2026-11-03-post.md`);
  no(`${PAST}/2026/November/2026-11-03-reel.md`);
  no(`${PAST}/2026/November/2026-11-03-post.jpg`);
  no(`${PAST}/2026/November/2026-11-31-post.md`);
});

test("reports: 4-Reports/YYYY-MM-DD-report.md dated with the last day of the month", () => {
  ok(`${REPORTS}/2026-11-30-report.md`);
  ok(`${REPORTS}/2028-02-29-report.md`);
  no(`${REPORTS}/2026-11-15-report.md`);
  no(`${REPORTS}/2026-02-29-report.md`);
  no(`${REPORTS}/november-report.md`);
  no(`${REPORTS}/2026-11-30-review.md`);
});

test("ideas carry exactly 5 tags; creative, planning, analysis and the index are not ideas", () => {
  ok("VAULT/2-Ideas/example-app.md", idea("tags: [product, system, design, token, application]"));
  ok("VAULT/2-Ideas/example-app.md", idea("tags:\n  - product\n  - system\n  - design\n  - token\n  - application"));
  no("VAULT/2-Ideas/example-app.md", idea("tags: [product, system, design, token]"));
  no("VAULT/2-Ideas/example-app.md", idea("tags: [a, b, c, d, e, f]"));
  no("VAULT/2-Ideas/example-app.md", idea(""));
  no("VAULT/2-Ideas/example-app.md", idea("tags: [a, a, b, c, d]"));
  ok("VAULT/2-Ideas/example-app-creative.md", idea(""));
  ok("VAULT/2-Ideas/example-app-planning.md", idea(""));
  ok("VAULT/2-Ideas/analysis/2026-11-01-analysis.md", idea(""));
  ok("VAULT/2-Ideas/INDEX.md", "# Index");
  ok("VAULT/4-Architecture/Published/x.md", idea(""));
});

test("shell copies and moves into past posts and reports follow the naming", () => {
  const cmd = (c: string) => checkVaultCommand(c, root, root).allow;
  assert.equal(cmd(`cp /tmp/a.jpg "${at(`${PAST}/2026/November/2026-11-03-post-01.jpg`)}"`), true);
  assert.equal(cmd(`cp /tmp/a.jpg "${at(`${PAST}/2026/November/hero.jpg`)}"`), false);
  assert.equal(cmd(`mv draft.md "${at(`${REPORTS}/2026-11-10-report.md`)}"`), false);
  assert.equal(cmd(`cat "${at(`${PAST}/2026/11/whatever.md`)}"`), true);
  assert.equal(checkCommand("ls").allow, true);
});
