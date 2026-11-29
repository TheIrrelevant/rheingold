/*
 * ---metadata---
 * type: test
 * @description: ArchTree hasCommits on real folders (12d-3): no .git, an empty repo (HEAD ref without a ref file), a loose ref, a packed ref, a detached HEAD and a .git link file.
 * @depends: features/arch/io.ts, infra/fs.ts, infra/paths.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (12d-3)
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createFs } from "../../infra/fs.ts";
import { createPaths } from "../../infra/paths.ts";
import { createArchTree } from "./io.ts";

test("hasCommits reads HEAD, the ref file and packed-refs", () => {
  const root = mkdtempSync(join(tmpdir(), "arch-io-"));
  const repo = (name: string, head?: string, extra: Record<string, string> = {}) => {
    const dir = join(root, name);
    mkdirSync(join(dir, ".git", "refs", "heads"), { recursive: true });
    if (head !== undefined) writeFileSync(join(dir, ".git", "HEAD"), head);
    for (const [file, text] of Object.entries(extra)) writeFileSync(join(dir, ".git", file), text);
    return dir;
  };
  try {
    const tree = createArchTree(createFs(), createPaths(root, "/home/u"));
    mkdirSync(join(root, "plain"));
    assert.equal(tree.hasCommits(join(root, "plain")), false, "no .git");
    assert.equal(tree.hasCommits(repo("empty", "ref: refs/heads/main\n")), false, "empty repo");
    assert.equal(tree.hasCommits(repo("loose", "ref: refs/heads/main\n", { "refs/heads/main": "a".repeat(40) })), true);
    assert.equal(tree.hasCommits(repo("packed", "ref: refs/heads/live\n", { "packed-refs": `# pack-refs\n${"b".repeat(40)} refs/heads/live\n` })), true);
    assert.equal(tree.hasCommits(repo("detached", "c".repeat(40) + "\n")), true);
    mkdirSync(join(root, "linked"));
    writeFileSync(join(root, "linked", ".git"), "gitdir: /elsewhere\n");
    assert.equal(tree.hasCommits(join(root, "linked")), true, ".git link file");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
