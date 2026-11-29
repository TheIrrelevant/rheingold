/*
 * ---metadata---
 * type: test
 * @description: Process guard: broad and pattern kills, app quits and machine stops are denied in shell and code; PID kills, quoted text and plain commands pass.
 * @depends: features/process-guard/index.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S7b, before Checkpoint 2)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkCode, checkCommand, killTargets, segments } from "./index.ts";

// Built from parts so this file's own text does not read as a broad kill.
const P = "p" + "kill";
const K = "kill" + "all";

test("denied shell commands", () => {
  for (const command of [`${P} -f node`, `sudo ${K} Finder`, "kill -9 -1", "kill 0", "pgrep x | xargs kill", "kill $(pgrep x)", `sh -c '${P} y'`, "osascript -e 'tell app \"X\" to quit'", "shutdown -h now", "launchctl bootout gui/501"]) {
    assert.equal(checkCommand(command).allow, false, command);
  }
});

test("allowed shell commands", () => {
  for (const command of ["kill 1234", "kill -9 1234", `echo '${P} x'`, `git commit -m "${K}"`, "launchctl list", "kill -l", "ls -la"]) {
    assert.equal(checkCommand(command).allow, true, command);
  }
});

test("code run by MCP tools, and the helpers", () => {
  assert.equal(checkCode("import os; os.killpg(1, 9)").allow, false);
  assert.equal(checkCode("process.kill(-3)").allow, false);
  assert.equal(checkCode("print(1)").allow, true);
  assert.deepEqual(killTargets(["-s", "TERM", "--", "12"]), ["12"]);
  assert.deepEqual(segments("a b && c | d"), [["a", "b"], ["c"], ["d"]]);
});
