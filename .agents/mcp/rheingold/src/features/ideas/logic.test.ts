/*
 * ---metadata---
 * type: test
 * @description: Ideas and money catalogs on the in-memory Fs with the neutral layout: idea files only, outputs and latest analysis, tag-count warnings, front matter parsing.
 * @depends: features/ideas/index.ts, infra/fakes.ts, infra/paths.ts, infra/config.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: block-list tags; earlier: create (pilot S7b, before Checkpoint 2)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_LAYOUT } from "../../infra/config.ts";
import { memoryFs } from "../../infra/fakes.ts";
import { createPaths } from "../../infra/paths.ts";
import * as ideas from "./index.ts";

const five = "---\ndescription: An idea\ntags: [a, b, c, d, e]\n---\nBody text here.\n";
const fs = memoryFs({
  "/ws/knowledge/ideas/alpha.md": five,
  "/ws/knowledge/ideas/alpha-creative.md": "x",
  "/ws/knowledge/ideas/beta.md": "---\ntags:\n  - one\n  - two\n---\nB\n",
  "/ws/knowledge/ideas/INDEX.md": "index",
  "/ws/knowledge/ideas/analysis/2026-11-01-analysis.md": "a",
  "/ws/knowledge/ideas/analysis/2026-11-02-analysis-2.md": "b",
  "/ws/knowledge/research/claim.md": five,
  "/ws/knowledge/research/claim-business.md": "x"
});
const store = ideas.createIdeaStore(fs, createPaths("/ws"));

test("ideas catalog: idea files only, outputs, newest analysis, tag warnings", () => {
  const out = ideas.ideasCatalog(store, DEFAULT_LAYOUT);
  assert.deepEqual(out.ideas.map((i) => i.slug), ["alpha", "beta"]);
  assert.equal(out.ideas[0].creative, "knowledge/ideas/alpha-creative.md");
  assert.equal(out.ideas[0].summary, "Body text here.");
  assert.deepEqual(out.ideas[1].tags, ["one", "two"]);
  assert.deepEqual(out.tagWarnings, ["beta: 2 tags (rule: exactly 5)"]);
  assert.equal(out.latestAnalysis, "knowledge/ideas/analysis/2026-11-02-analysis-2.md");
  assert.match(out.next, /knowledge\/ideas\/analysis/);
});

test("money catalog uses the research folder and business outputs", () => {
  const out = ideas.moneyCatalog(store, DEFAULT_LAYOUT);
  assert.deepEqual(out.ideas.map((i) => [i.slug, i.outputs]), [["claim", { business: "knowledge/research/claim-business.md" }]]);
  assert.equal(out.latestAnalysis, undefined);
});

test("front matter: inline and block tags", () => {
  assert.deepEqual(ideas.tagsOf(ideas.metadataOf(five)), ["a", "b", "c", "d", "e"]);
  assert.deepEqual(ideas.metadataOf("no front matter"), {});
  assert.deepEqual(ideas.tagsOf(ideas.metadataOf("---\ntags:\n  - machine-learning\n  - \"ai agents\"\n---\n")), ["machine-learning", "ai agents"]);
});
