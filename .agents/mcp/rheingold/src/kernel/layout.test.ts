/*
 * ---metadata---
 * type: test
 * @description: Layout helpers: merge rules, template compilation with named date groups, content file (relative and absolute) and brand folder patterns on a neutral layout.
 * @depends: kernel/layout.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: contentPathPattern on absolute paths (pilot S9c); earlier: create (pilot S4)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { brandFolder, contentFilePattern, contentNamePattern, contentPathPattern, mergeLayout, templateBody, type Layout } from "./layout.ts";

const base: Layout = {
  knowledge: "kb",
  profile: "kb/profile",
  ideas: "kb/ideas",
  research: "kb/research",
  agency: "agency",
  brand: { guideline: "guideline", strategy: "strategy", content: "content", reports: "reports", archive: "archive" },
  contentFile: "<YYYY-MM>/<YYYY-MM>-content.md",
  archiveName: "<YYYY>/<Month>/<YYYY-MM-DD>-<kind>",
  reportName: "<YYYY-MM-DD>-report.md",
  ideaTags: 5,
  spawnLog: "logs/spawn-log.md",
  spawnStop: "logs/spawn-stop.md",
  index: { kb: "x" }
};

test("merge: brand folders per key, index replaced, paths cleaned", () => {
  const layout = mergeLayout(base, { agency: "./space\\agency/", brand: { content: "3-Content" } as Layout["brand"], index: {} });
  assert.equal(layout.agency, "space/agency");
  assert.equal(layout.brand.content, "3-Content");
  assert.equal(layout.brand.archive, "archive");
  assert.deepEqual(layout.index, {});
});

test("templates: the first date and month parts become named groups", () => {
  const archive = new RegExp(`^${templateBody(base.archiveName)}\\.md$`);
  const match = archive.exec("2026/November/2026-11-03-post.md");
  assert.equal(match?.groups?.y, "2026");
  assert.equal(match?.groups?.month, "November");
  assert.equal(match?.groups?.fd, "03");
  assert.equal(match?.groups?.kind, "post");
  assert.equal(archive.test("2026/11/2026-11-03-post.md"), false);
});

test("content file and brand folder patterns", () => {
  assert.equal(contentFilePattern(base).test("agency/LinkedIn/Brand/content/2026-12/2026-12-content.md"), true);
  assert.equal(contentFilePattern(base).test("agency/LinkedIn/Brand/content/2026-12/notes.md"), false);
  assert.equal(contentNamePattern(base).test('cat "x/2026-12-content.md"'), true);
  assert.equal(brandFolder(base, "reports").exec("agency/Instagram/Brand/reports/2026-11-30-report.md")?.[1], "2026-11-30-report.md");
});

test("content path pattern matches the end of an absolute path with either separator", () => {
  const path = contentPathPattern(base);
  assert.equal(path.test("/home/u/ws/agency/LinkedIn/Brand/content/2026-12/2026-12-content.md"), true);
  assert.equal(path.test("C:\\ws\\agency\\LinkedIn\\Brand\\content\\2026-12\\2026-12-content.md"), true);
  assert.equal(path.test("/ws/agency/LinkedIn/Brand/content/2026-12/2026-12-content.md.bak"), false);
  assert.equal(path.test("agency/LinkedIn/Brand/content/2026-12/2026-12-content.md"), false);
});
