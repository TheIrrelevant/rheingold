/*
 * ---metadata---
 * type: test
 * @description: Checks the shell process guard: broad kills are denied, PID kills and quoted text pass.
 * last-updated: 2026-10-26
 * last-model: claude-opus-5-5
 * last-change: cover pkill, killall, kill -1 / 0 / -pgid, pgrep-fed kill, sh -c, and the adapter wiring
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluate, handle, reply } from "./testkit/hooks/adapters.test.ts";
import { checkCommand, killTargets } from "./testkit/hooks/process-guard.test.ts";

const denied = (command: string) => assert.equal(checkCommand(command).allow, false, command);
const allowed = (command: string) => assert.equal(checkCommand(command).allow, true, command);

test("the 2026-10-26 incident command is denied", () => {
  denied(`pkill -f "cat" -U $(id -u) -x 2>/dev/null; rm -f /tmp/x; cd /a && pnpm vitest run`);
});

test("pkill and killall are denied in any position or wrapper", () => {
  denied("pkill node");
  denied("sudo pkill -9 Safari");
  denied("/usr/bin/pkill -f vite");
  denied("npm test; pkill -f probe.native.test.tsx");
  denied("cd x && killall Chrome");
  denied("FOO=1 killall -9 node");
  denied("echo $(pkill x)");
});

test("kill on every process, process group 0 or a negative pgid is denied", () => {
  denied("kill -9 -1");
  denied("kill -- -1");
  denied("kill -TERM -4242");
  denied("kill 0");
  denied("kill -s KILL -1");
});

test("kill fed straight by pgrep is denied", () => {
  denied("pgrep -f vite | xargs kill");
  denied("pgrep node | sudo xargs kill -9");
  denied("kill $(pgrep -f chrome)");
  denied("kill -9 `pgrep Safari`");
});

test("sh -c bodies are checked", () => {
  denied(`bash -c "pkill -f server"`);
  denied(`sh -c 'killall node'`);
});

test("kill by PID and read-only process commands pass", () => {
  allowed("kill 12345");
  allowed("kill -9 12345 12346");
  allowed("kill $!");
  allowed("kill %1");
  allowed("kill -l");
  allowed("pgrep -fl vite");
  allowed("pgrep -fl vite; kill 4242");
  allowed("lsof -ti :5173 | xargs kill");
  allowed("ps aux | grep node");
});

test("kill words inside quotes or other commands pass", () => {
  allowed(`git commit -m "block pkill; killall and kill -1"`);
  allowed("grep -rn pkill src");
  allowed("echo 'pkill -f x'");
  allowed("cat skill.md");
});

test("kill targets skip the signal and the double dash", () => {
  assert.deepEqual(killTargets(["-9", "1", "2"]), ["1", "2"]);
  assert.deepEqual(killTargets(["-s", "TERM", "--", "-5"]), ["-5"]);
  assert.deepEqual(killTargets(["-l"]), []);
});

test("app quits, logout, shutdown and launchctl kills are denied", () => {
  denied(`osascript -e 'quit app "Safari"'`);
  denied(`osascript -e 'tell application "Google Chrome" to quit'`);
  denied(`osascript -e 'tell application "System Events" to log out'`);
  denied(`osascript -e 'tell application "Finder" to close every window'`);
  denied("sudo shutdown -h now");
  denied("reboot");
  denied("launchctl kill TERM gui/501/com.apple.Safari");
  denied("launchctl bootout gui/501");
  allowed(`osascript -e 'display notification "done"'`);
  allowed("launchctl list | grep cursor");
  allowed(`perl -pi -e 's|old|osascript quit / close windows / log out|' MEMORY.md`);
  denied(`cd /tmp && osascript -e 'quit app "Safari"'`);
});

test("code run by MCP tools may not kill or quit", () => {
  const code = (text: string) => evaluate("/ws", { tool_name: "mcp__blender__execute_blender_code", tool_input: { code: text } }).allow;
  assert.equal(code(`import os\nos.system("pkill -f Blender")`), false);
  assert.equal(code("import os, signal\nos.killpg(0, signal.SIGTERM)"), false);
  assert.equal(code("import bpy\nbpy.ops.mesh.primitive_cube_add()"), true);
});

test("adapter routes shell tools, Monitor and Cursor beforeShellExecution", () => {
  const run = (tool_name: string) => evaluate("/ws", { tool_name, tool_input: { command: "pkill -f x" } }).allow;
  assert.equal(run("Bash"), false);
  assert.equal(run("Shell"), false);
  assert.equal(run("Monitor"), false);
  assert.equal(run("mcp__blender__execute_blender_code"), true);
  const shell = (command: string) => handle("/ws", { hook_event_name: "beforeShellExecution", command });
  const deniedShell = shell("killall Safari");
  assert.equal(deniedShell.kind === "verdict" && deniedShell.verdict.allow, false);
  const out = JSON.parse(reply("cursor", { hook_event_name: "beforeShellExecution" }, shell("ls")));
  assert.deepEqual(out, { permission: "allow" });
  assert.equal(JSON.parse(reply("cursor", { hook_event_name: "beforeShellExecution" }, deniedShell)).permission, "deny");
});
