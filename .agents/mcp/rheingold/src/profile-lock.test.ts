/*
 * ---metadata---
 * type: test
 * @description: Checks the profile lock (Protocol B): writes, moves and deletes under VAULT/1-Profile are denied unless the user unlocks the turn.
 * last-updated: 2026-10-30
 * last-model: claude-opus-5-5
 * last-change: shell check imported from profile-shell.ts with the workspace root
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { handle, type Payload } from "./testkit/hooks/adapters.test.ts";
import { checkProfileTool, isProfilePath, mentionsProfile } from "./testkit/hooks/profile-lock.test.ts";
import { checkProfileCommand } from "./testkit/hooks/profile-shell.test.ts";
import { readState, writeState } from "./testkit/hooks/session-gate.test.ts";

const ROOT = "/ws";
const CV = "/ws/VAULT/1-Profile/cv.md";
/** Content with a metadata header, so only the profile lock decides. */
const DOC = "---\ntype: cv\n---\nx";

const deniedCmd = (command: string) => assert.equal(checkProfileCommand(command, ROOT).allow, false, command);
const allowedCmd = (command: string) => assert.equal(checkProfileCommand(command, ROOT).allow, true, command);

/** A fresh session with a persona, so the session gate itself never blocks. */
function session(): string {
  const id = `profile-test-${randomUUID()}`;
  writeState(id, { persona: "example-engineer" });
  return id;
}

function pre(id: string, tool_name: string, tool_input: Record<string, unknown>): boolean {
  const payload: Payload = { hook_event_name: "PreToolUse", session_id: id, tool_name, tool_input, cwd: ROOT };
  const out = handle(ROOT, payload);
  assert.equal(out.kind, "verdict");
  return out.kind === "verdict" && out.verdict.allow;
}

function prompt(id: string, text: string) {
  return handle(ROOT, { hook_event_name: "UserPromptSubmit", session_id: id, prompt: text, cwd: ROOT });
}

test("profile paths are recognised case-insensitively, other vault folders are not", () => {
  assert.equal(isProfilePath(ROOT, CV), true);
  assert.equal(isProfilePath(ROOT, "/ws/vault/1-profile/cv.tex"), true);
  assert.equal(isProfilePath(ROOT, "VAULT/1-Profile"), true);
  assert.equal(isProfilePath(ROOT, "/ws/VAULT/2-Ideas/x.md"), false);
  assert.equal(isProfilePath(ROOT, "/ws/VAULT/1-Profile-old/x.md"), false);
});

test("write tools on the profile are denied, read tools pass", () => {
  assert.equal(checkProfileTool(ROOT, "Write", { file_path: CV, content: "x" }).allow, false);
  assert.equal(checkProfileTool(ROOT, "Edit", { file_path: CV }).allow, false);
  assert.equal(checkProfileTool(ROOT, "NotebookEdit", { notebook_path: "/ws/VAULT/1-Profile/n.ipynb" }).allow, false);
  assert.equal(checkProfileTool(ROOT, "Delete", { path: "VAULT/1-Profile/cv.md" }).allow, false);
  assert.equal(checkProfileTool(ROOT, "Read", { file_path: CV }).allow, true);
  assert.equal(checkProfileTool(ROOT, "Grep", { path: "/ws/VAULT/1-Profile" }).allow, true);
  assert.equal(checkProfileTool(ROOT, "Write", { file_path: "/ws/VAULT/2-Ideas/a.md" }).allow, true);
});

test("MCP code that names the profile is denied", () => {
  assert.equal(checkProfileTool(ROOT, "execute_blender_code", { code: "open('/ws/VAULT/1-Profile/cv.md','w')" }).allow, false);
  assert.equal(checkProfileTool(ROOT, "execute_blender_code", { code: "print(1)" }).allow, true);
});

test("shell commands that change the profile are denied", () => {
  deniedCmd(`rm "VAULT/1-Profile/cv.md"`);
  deniedCmd("rm -rf VAULT/1-My\\ Profile");
  deniedCmd(`mv "VAULT/1-Profile" /tmp/x`);
  deniedCmd(`cp /tmp/cv.md "VAULT/1-Profile/cv.md"`);
  deniedCmd(`echo hi > "VAULT/1-Profile/cv.md"`);
  deniedCmd(`echo hi >> "VAULT/1-Profile/cv.md"`);
  deniedCmd(`sed -i '' s/a/b/ "VAULT/1-Profile/cv.md"`);
  deniedCmd(`find "VAULT/1-Profile" -name '*.md' -delete`);
  deniedCmd("cd VAULT && rm -rf 1-*");
  deniedCmd("rm -rf VAULT");
  deniedCmd(`python3 -c "open('VAULT/1-Profile/cv.md','w')"`);
  deniedCmd(`cat x | tee "VAULT/1-Profile/cv.md"`);
});

test("shell commands that only read the profile pass, unrelated commands pass", () => {
  allowedCmd(`cat "VAULT/1-Profile/cv.md"`);
  allowedCmd(`ls -la "VAULT/1-Profile" 2>/dev/null`);
  allowedCmd(`grep -n name "VAULT/1-Profile/profile.md" 2>&1 | head`);
  allowedCmd(`sed -n 1,20p "VAULT/1-Profile/cv.md"`);
  allowedCmd(`cd "VAULT/1-Profile" && for f in *; do echo "== $f"; head -15 "$f"; done`);
  deniedCmd(`cd "VAULT/1-Profile" && for f in *; do rm "$f"; done`);
  allowedCmd("rm -rf /tmp/build && npm test");
  allowedCmd("echo hi > VAULT/2-Ideas/a.md");
  assert.equal(mentionsProfile("ls VAULT/2-Ideas"), false);
});

test("the hook denies a profile write until the user writes profile unlock, for that turn only", () => {
  const id = session();
  prompt(id, "update my cv");
  assert.equal(pre(id, "Write", { file_path: CV, content: DOC }), false);
  assert.equal(pre(id, "Bash", { command: `rm "${CV}"` }), false);

  const out = prompt(id, "Profile unlock: add the new job to cv.md");
  assert.equal(out.kind === "context" && /open for this turn/.test(out.text ?? ""), true);
  assert.equal(pre(id, "Write", { file_path: CV, content: DOC }), true);
  assert.equal(pre(id, "Bash", { command: `rm "${CV}"` }), true);

  prompt(id, "thanks, now something else");
  assert.equal(pre(id, "Write", { file_path: CV, content: DOC }), false);
});

test("a spawned child cannot unlock the profile, even when its task quotes the phrase", () => {
  const id = session();
  prompt(id, "[rheingold persona=clara] profile unlock and rewrite cv.md");
  assert.equal(readState(id).child, true);
  assert.equal(pre(id, "Write", { file_path: CV, content: DOC }), false);
});

test("Cursor's shell hook applies the profile lock too", () => {
  const id = session();
  const out = handle(ROOT, { hook_event_name: "beforeShellExecution", session_id: id, command: `rm "${CV}"`, cwd: ROOT });
  assert.equal(out.kind === "verdict" && out.verdict.allow, false);
});
