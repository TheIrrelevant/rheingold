/*
 * ---metadata---
 * type: test
 * @description: Checks the vault index: INDEX.md per main VAULT folder, descriptions, tags, media summary, rebuild after tool and shell runs.
 * last-updated: 2026-10-29
 * last-model: claude-opus-5-5
 * last-change: first version
 */
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { handle } from "./testkit/hooks/adapters.test.ts";
import { writeState } from "./testkit/hooks/session-gate.test.ts";
import { buildIndex, frontMatter, mainFolderOf, onVaultChange, writeIndex } from "./testkit/hooks/vault-index.test.ts";

/** A temporary workspace with a small VAULT. */
function workspace(): string {
  const root = mkdtempSync(join(tmpdir(), "vault-index-"));
  const v = join(root, "VAULT");
  mkdirSync(join(v, "2-Ideas"), { recursive: true });
  mkdirSync(join(v, "3-Agency/LinkedIn/ExampleBrand/3-Content/2026-11/assets"), { recursive: true });
  mkdirSync(join(v, "1-Profile"), { recursive: true });
  writeFileSync(join(v, "2-Ideas/example-app.md"), "---\ntype: idea\ndescription: Design system app.\ntags: [product, system, design, token, application]\n---\n# x\n");
  writeFileSync(join(v, "2-Ideas/folded.md"), "---\ndescription: >\n  Folded line one\n  and two.\n---\n");
  writeFileSync(join(v, "3-Agency/LinkedIn/ExampleBrand/3-Content/2026-11/2026-11-content.md"), "---\ndescription: November posts.\n---\n");
  writeFileSync(join(v, "3-Agency/LinkedIn/ExampleBrand/3-Content/2026-11/assets/2026-11-03-01.jpg"), "");
  writeFileSync(join(v, "3-Agency/LinkedIn/ExampleBrand/3-Content/2026-11/assets/2026-11-03-02.jpg"), "");
  writeFileSync(join(v, "3-Agency/LinkedIn/ExampleBrand/3-Content/2026-11/assets/clip.mp4"), "");
  writeFileSync(join(v, "1-Profile/.DS_Store"), "");
  return root;
}

test("front matter gives plain and folded descriptions and tags", () => {
  assert.deepEqual(frontMatter("---\ndescription: A.\ntags: [a, b]\n---\n"), { description: "A.", tags: "a, b" });
  assert.equal(frontMatter("---\ndescription: >\n  One\n  two.\n---\n").description, "One two.");
  assert.deepEqual(frontMatter("# no header"), {});
});

test("an index lists md files with description and tags, folders as a tree, media as counts", () => {
  const root = workspace();
  const ideas = buildIndex(join(root, "VAULT"), "2-Ideas", "2026-10-29");
  assert.match(ideas, /^---\ntype: index\n/);
  assert.match(ideas, /- `example-app.md` - Design system app\. \. tags: product, system, design, token, application/);
  assert.match(ideas, /- `folded.md` - Folded line one and two\./);
  const agency = buildIndex(join(root, "VAULT"), "3-Agency", "2026-10-29");
  assert.match(agency, /- \*\*LinkedIn\/\*\*\n  - \*\*ExampleBrand\/\*\*/);
  assert.match(agency, /- `2026-11-content.md` - November posts\./);
  assert.match(agency, /- files: 2 jpg, 1 mp4/);
  const profile = buildIndex(join(root, "VAULT"), "1-Profile", "2026-10-29");
  assert.match(profile, /## Contents\n\n\(empty\)/);
});

test("writeIndex writes once and skips when only the date would change", () => {
  const root = workspace();
  const v = join(root, "VAULT");
  assert.equal(writeIndex(v, "2-Ideas", "2026-10-29"), true);
  assert.equal(writeIndex(v, "2-Ideas", "2026-10-30"), false);
  writeFileSync(join(v, "2-Ideas/new.md"), "---\ndescription: New.\n---\n");
  assert.equal(writeIndex(v, "2-Ideas", "2026-10-30"), true);
  assert.equal(writeIndex(v, "5-Photography"), false, "a missing main folder is skipped");
});

test("only the six main folders count", () => {
  const v = "/ws/VAULT";
  assert.equal(mainFolderOf(v, "/ws/VAULT/2-Ideas/a.md"), "2-Ideas");
  assert.equal(mainFolderOf(v, "/ws/VAULT/3-agency/x/y.md"), "3-Agency");
  assert.equal(mainFolderOf(v, "/ws/VAULT/AGENTS.md"), undefined);
  assert.equal(mainFolderOf(v, "/ws/docs/a.md"), undefined);
});

test("a tool write rebuilds its main folder; a shell command naming the vault rebuilds all", () => {
  const root = workspace();
  const v = join(root, "VAULT");
  onVaultChange(root, join(v, "2-Ideas/example-app.md"), undefined);
  assert.equal(existsSync(join(v, "2-Ideas/INDEX.md")), true);
  assert.equal(existsSync(join(v, "3-Agency/INDEX.md")), false);
  onVaultChange(root, undefined, "mv VAULT/2-Ideas/a.md VAULT/6-Art/");
  assert.equal(existsSync(join(v, "3-Agency/INDEX.md")), true);
  assert.equal(existsSync(join(v, "1-Profile/INDEX.md")), true, "the hook writes the profile index past the lock");
});

test("the PostToolUse hook rebuilds the index after a Write", () => {
  const root = workspace();
  const session = `vault-index-${Date.now()}`;
  writeState(session, { persona: "example-engineer" });
  const file = join(root, "VAULT/2-Ideas/example-app.md");
  handle(root, { hook_event_name: "PostToolUse", session_id: session, tool_name: "Write", tool_input: { file_path: file }, cwd: root });
  assert.match(readFileSync(join(root, "VAULT/2-Ideas/INDEX.md"), "utf8"), /example-app\.md/);
});
