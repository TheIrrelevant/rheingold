/*
 * ---metadata---
 * type: test
 * @description: Vault feature on the in-memory Fs with names from the neutral layout: archive and report naming, idea tag count, shell copy destinations, INDEX.md build / write-once / rebuild on change, main folder lookup.
 * @depends: features/vault/index.ts, infra/fakes.ts, infra/paths.ts, infra/config.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7b, before Checkpoint 2)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_LAYOUT } from "../../infra/config.ts";
import { memoryFs } from "../../infra/fakes.ts";
import { createPaths } from "../../infra/paths.ts";
import * as vault from "./index.ts";

const names = vault.vaultNames(DEFAULT_LAYOUT);
const paths = createPaths("/ws");
const ok = (p: string, text = "") => vault.checkVaultWrite(paths, names, `/ws/${p}`, text).allow;

test("names from the layout", () => {
  assert.equal(names.knowledge, "knowledge");
  assert.deepEqual(Object.keys(names.folders), ["profile", "ideas", "research"]);
});

test("naming: archive, reports, idea tags, shell destinations", () => {
  assert.equal(ok("agency/shop/acme/archive/2026/November/2026-11-03-post.md"), true);
  assert.equal(ok("agency/shop/acme/archive/2026/October/2026-11-03-post.md"), false);
  assert.equal(ok("agency/shop/acme/archive/2026/February/2026-02-30-story.md"), false);
  assert.equal(ok("agency/shop/acme/reports/2026-11-30-report.md"), true);
  assert.equal(ok("agency/shop/acme/reports/2026-11-29-report.md"), false);
  assert.equal(ok("knowledge/ideas/x.md", "---\ntags: [a, b, c, d, e]\n---\n"), true);
  assert.equal(ok("knowledge/ideas/x.md", "---\ntags: [a, b, c, d, D]\n---\n"), false);
  assert.equal(ok("knowledge/ideas/x-planning.md"), true);
  assert.equal(vault.checkVaultCommand(paths, names, "cp a.md agency/shop/acme/archive/2026/Nov/x.md").allow, false);
  assert.equal(vault.checkVaultCommand(paths, names, "cp a.md docs/archive/x.md").allow, true);
  assert.deepEqual(vault.ideaTags("---\ntags:\n  - a\n  - b\n---\n"), ["a", "b"]);
});

test("INDEX.md: built, written once, rebuilt after a change", () => {
  const fs = memoryFs({ "/ws/knowledge/ideas/a.md": "---\ndescription: Idea A\ntags: [x]\n---\n", "/ws/knowledge/ideas/pic.png": "p" });
  const deps: vault.VaultDeps = { paths, tree: vault.createVaultTree(fs), names };
  const text = vault.buildIndex(deps, "/ws/knowledge", "ideas", "2026-11-29");
  assert.match(text, /Table of contents of knowledge\/ideas/);
  assert.match(text, /- `a\.md` - Idea A \. tags: x$/m);
  assert.match(text, /- files: 1 png/);
  assert.equal(vault.writeIndex(deps, "/ws/knowledge", "ideas", "2026-11-29"), true);
  assert.equal(vault.writeIndex(deps, "/ws/knowledge", "ideas", "2026-11-30"), false);
  fs.write("/ws/knowledge/ideas/b.md", "---\ndescription: B\n---\n");
  vault.onVaultChange(deps, () => "2026-11-30", "/ws/knowledge/ideas/b.md", undefined);
  assert.match(fs.read("/ws/knowledge/ideas/INDEX.md") ?? "", /`b\.md` - B/);
  assert.equal(vault.mainFolderOf(deps, "/ws/knowledge", "/ws/knowledge/Ideas/x"), "ideas");
  assert.equal(vault.mainFolderOf(deps, "/ws/knowledge", "/ws/other"), undefined);
});
