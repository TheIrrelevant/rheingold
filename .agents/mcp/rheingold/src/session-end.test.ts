/*
 * ---metadata---
 * type: test
 * @description: Checks the session-end protocol: end request detection, write tracking, Stop gate, and loop guard.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: checkouts under the workspace Tools/ are not tracked
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { workspaceRootFromModule } from "./testkit/catalog.test.ts";
import { handle, reply } from "./testkit/hooks/adapters.test.ts";
import { isEndRequest, isWorkspaceTool, MAX_STOP_BLOCKS, trackWrite } from "./testkit/hooks/session-end.test.ts";

const root = workspaceRootFromModule(dirname(fileURLToPath(import.meta.url)));
const fresh = () => `end-${process.pid}-${Math.random().toString(36).slice(2)}`;

function repoWithRemote(): string {
  const remote = mkdtempSync(join(tmpdir(), "rheingold-remote-"));
  const dir = mkdtempSync(join(tmpdir(), "rheingold-end-"));
  const run = (cwd: string, ...args: string[]) => execFileSync("git", ["-C", cwd, ...args], { stdio: "ignore" });
  run(remote, "init", "-q", "--bare");
  run(dir, "init", "-q", "-b", "main");
  run(dir, "config", "user.email", "t@t");
  run(dir, "config", "user.name", "t");
  writeFileSync(join(dir, "a.md"), "a\n");
  run(dir, "add", ".");
  run(dir, "commit", "-qm", "init");
  run(dir, "remote", "add", "origin", remote);
  run(dir, "push", "-q", "-u", "origin", "main");
  return dir;
}

function unlocked(): string {
  const session_id = fresh();
  handle(root, { hook_event_name: "UserPromptSubmit", prompt: "example-engineer", session_id });
  return session_id;
}

const stop = (session_id: string) => handle(root, { hook_event_name: "Stop", session_id });
const stopText = (session_id: string) => {
  const out = stop(session_id);
  return out.kind === "stop" ? out.text ?? "" : "";
};

test("the phrase session end triggers the protocol", () => {
  assert.equal(isEndRequest("session end"), true);
  assert.equal(isEndRequest("Session End"), true);
  assert.equal(isEndRequest("/end"), true);
  assert.equal(isEndRequest("session end yapalim context doldu, kalan isleri sonraki sessiona birakalim"), true);
  assert.equal(isEndRequest("tamam bugunluk bu kadar, hooklari yarin bitiririz, session end"), true);
  assert.equal(isEndRequest("session end protokolumuz su: commit, push, experience"), false);
  assert.equal(isEndRequest("session end hooku nasil calisiyor"), false);
  assert.equal(isEndRequest("oturumu kapat"), false);
  assert.equal(isEndRequest("fix the session store"), false);
});

test("Stop is free until the end protocol starts", () => {
  assert.equal(stopText(unlocked()), "");
});

test("end request returns the protocol with the touched repositories", () => {
  const session_id = unlocked();
  const repo = repoWithRemote();
  trackWrite(session_id, join(repo, "a.md"));
  const out = handle(root, { hook_event_name: "UserPromptSubmit", prompt: "session end", session_id });
  assert.match(out.kind === "context" ? out.text ?? "" : "", new RegExp(`SESSION END PROTOCOL[\\s\\S]*${repo}`));
});

test("Stop is blocked until the repo is pushed and session_end passed", () => {
  const session_id = unlocked();
  const repo = repoWithRemote();
  trackWrite(session_id, join(repo, "a.md"));
  writeFileSync(join(repo, "a.md"), "changed\n");
  handle(root, { hook_event_name: "UserPromptSubmit", prompt: "session end", session_id });
  assert.match(stopText(session_id), /uncommitted changes[\s\S]*session_end has not passed/);
  execFileSync("git", ["-C", repo, "commit", "-qam", "work"]);
  assert.match(stopText(session_id), /commits not pushed/);
  execFileSync("git", ["-C", repo, "push", "-q"], { stdio: "ignore" });
  handle(root, { hook_event_name: "PostToolUse", tool_name: "mcp__rheingold__session_end", tool_response: [{ type: "text", text: '{"ok": true}' }], session_id });
  assert.equal(stopText(session_id), "");
});

test("a failed session_end does not mark the session ended", () => {
  const session_id = unlocked();
  handle(root, { hook_event_name: "UserPromptSubmit", prompt: "session end yapalim", session_id });
  handle(root, { hook_event_name: "PostToolUse", tool_name: "mcp__rheingold__session_end", tool_response: '{"ok": false}', session_id });
  assert.match(stopText(session_id), /session_end has not passed/);
});

test("Stop blocks at most MAX_STOP_BLOCKS times", () => {
  const session_id = unlocked();
  handle(root, { hook_event_name: "UserPromptSubmit", prompt: "/end", session_id });
  for (let i = 0; i < MAX_STOP_BLOCKS; i += 1) {
    assert.notEqual(stopText(session_id), "");
  }
  assert.equal(stopText(session_id), "");
});

test("Stop replies per host", () => {
  const session_id = unlocked();
  handle(root, { hook_event_name: "UserPromptSubmit", prompt: "/end", session_id });
  const claude = JSON.parse(reply("claude", { hook_event_name: "Stop" }, stop(session_id)));
  assert.equal(claude.decision, "block");
  const cursor = JSON.parse(reply("cursor", { hook_event_name: "stop" }, stop(session_id)));
  assert.match(cursor.followup_message, /session_end/);
});

test("a spawned child never starts the end protocol, even when its task names it", () => {
  const session_id = fresh();
  const task = "[rheingold persona=example-engineer]\nRead only. Do not run session end.";
  handle(root, { hook_event_name: "beforeSubmitPrompt", prompt: task, session_id });
  const again = handle(root, { hook_event_name: "beforeSubmitPrompt", prompt: task, session_id });
  assert.doesNotMatch(again.kind === "context" ? again.text ?? "" : "", /SESSION END PROTOCOL/);
  handle(root, { hook_event_name: "beforeSubmitPrompt", prompt: "session end", session_id });
  assert.equal(stopText(session_id), "");
});

test("a third-party checkout under the workspace Tools/ is not tracked", () => {
  const tools = join(mkdtempSync(join(tmpdir(), "rheingold-ws-")), "Tools");
  mkdirSync(tools);
  writeFileSync(join(tools, "TOOLS.md"), "# Tools\n");
  const repo = join(tools, "tool");
  execFileSync("git", ["init", "-q", repo], { stdio: "ignore" });
  assert.equal(isWorkspaceTool(repo), true);
  const session_id = unlocked();
  trackWrite(session_id, join(repo, "a.md"));
  writeFileSync(join(repo, "a.md"), "changed\n");
  handle(root, { hook_event_name: "UserPromptSubmit", prompt: "session end", session_id });
  assert.doesNotMatch(stopText(session_id), /uncommitted changes/);
});
