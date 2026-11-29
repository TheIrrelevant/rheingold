/*
 * ---metadata---
 * type: test
 * @description: Checks the universal hook rules, write and read checks, and both host replies.
 * last-updated: 2026-10-24
 * last-model: claude-opus-5-5
 * last-change: cover metadata, Turkish, metadata-first, exclusions, and host replies
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { evaluate, reply } from "./testkit/hooks/adapters.test.ts";

const pre = { hook_event_name: "PreToolUse" };
import { isChecked } from "./testkit/hooks/rules.test.ts";

const TR = "\u00e7al\u0131\u015fma";
const MD_META = "---\ndescription: x\n---\n# Title\n";

function workspace(): string {
  const root = mkdtempSync(join(tmpdir(), "rheingold-hooks-"));
  mkdirSync(join(root, "docs"), { recursive: true });
  return root;
}

const write = (root: string, file: string, content: string, session = "s") =>
  evaluate(root, { tool_name: "Write", tool_input: { file_path: join(root, file), content }, session_id: session });

test("exclusions match whole path segments only", () => {
  const root = workspace();
  assert.equal(isChecked(root, join(root, "node_modules", "a.ts")), false);
  assert.equal(isChecked(root, join(root, "src", "rebuild.ts")), true);
  assert.equal(isChecked(root, join(root, ".github", "a.md")), true);
  assert.equal(isChecked(root, "/elsewhere/a.md"), false);
  assert.equal(isChecked(root, join(root, "package.json")), false);
  assert.equal(isChecked(root, join(root, "Tools", "career-ops", "modes", "oferta.md")), false);
  assert.equal(isChecked(root, join(root, "Tools", "career-ops-data", "cv.md")), false);
  assert.equal(isChecked(root, join(root, "Tools", "TOOLS.md")), true);
  assert.equal(isChecked(root, join(root, "Tools", "career-ops", "TOOL.md")), true);
});

test("new files need metadata, legacy files without it stay editable", () => {
  const root = workspace();
  assert.equal(write(root, "docs/new.md", "# No header\n").allow, false);
  assert.equal(write(root, "docs/new.md", MD_META).allow, true);
  writeFileSync(join(root, "docs", "legacy.md"), "# Legacy\n");
  assert.equal(write(root, "docs/legacy.md", "# Legacy\nmore\n").allow, true);
  writeFileSync(join(root, "docs", "meta.md"), MD_META);
  assert.equal(write(root, "docs/meta.md", "# header removed\n").allow, false);
});

test("Edit is checked against the resulting file", () => {
  const root = workspace();
  writeFileSync(join(root, "docs", "a.md"), MD_META);
  const edit = (oldText: string, newText: string) =>
    evaluate(root, { tool_name: "Edit", tool_input: { file_path: join(root, "docs", "a.md"), old_string: oldText, new_string: newText } });
  assert.equal(edit("# Title", "# Renamed").allow, true);
  assert.equal(edit("# Title", `# ${TR}`).allow, false);
  assert.equal(edit("---\ndescription: x\n---\n", "").allow, false);
});

test("Turkish blocks only added lines", () => {
  const root = workspace();
  assert.equal(write(root, "docs/t.md", `${MD_META}${TR}\n`).allow, false);
  writeFileSync(join(root, "docs", "old.md"), `${MD_META}${TR}\n`);
  assert.equal(write(root, "docs/old.md", `${MD_META}${TR}\nnew line\n`).allow, true);
});

test("metadata-first denies the first read once per session", () => {
  const root = workspace();
  const file = join(root, "docs", "r.md");
  writeFileSync(file, MD_META);
  const read = (session: string) => evaluate(root, { tool_name: "Read", tool_input: { file_path: file }, session_id: session });
  const first = read("one");
  assert.equal(first.allow, false);
  assert.match(first.allow ? "" : first.reason, /description: x/);
  assert.equal(read("one").allow, true);
  assert.equal(read("two").allow, false);
  writeFileSync(join(root, "docs", "plain.md"), "# none\n");
  assert.equal(evaluate(root, { tool_name: "Read", tool_input: { file_path: join(root, "docs", "plain.md") }, session_id: "one" }).allow, true);
});

test("Cursor relative paths resolve against cwd", () => {
  const root = workspace();
  const verdict = evaluate(root, { tool_name: "Write", tool_input: { file_path: "docs/c.md", content: "# x\n" }, cwd: root });
  assert.equal(verdict.allow, false);
});

test("host replies", () => {
  const deny = { allow: false as const, reason: "no" };
  const v = (verdict: typeof deny | { allow: true }) => ({ kind: "verdict" as const, verdict });
  assert.equal(reply("claude", pre, v({ allow: true })), "");
  assert.equal(reply("cursor", pre, v({ allow: true })), "{}");
  assert.equal(JSON.parse(reply("claude", pre, v(deny))).hookSpecificOutput.permissionDecision, "deny");
  assert.equal(JSON.parse(reply("cursor", pre, v(deny))).permission, "deny");
});
