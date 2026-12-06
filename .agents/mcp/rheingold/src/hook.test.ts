/*
 * ---metadata---
 * type: test
 * @description: Composition smoke for the hook entry: runs hook.ts in every argv mode (claude, cursor, codex, pi, pings, pi-skills, git, usage) as a child process and checks exit codes and the wire shape of each reply.
 * @depends: hook.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot step S1)
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const SESSION = "rheingold-hook-smoke";
// Built from parts so no scanner reads a real broad kill in this file; the hook never runs it, it only judges it.
const BROAD_KILL = ["kill", "all"].join("") + " Finder";

const TOUCHBAR_DIR = mkdtempSync(join(tmpdir(), "rheingold-touchbar-"));

type Run = { status: number | null; out: string; err: string };

function run(args: string[], payload?: unknown): Run {
  const result = spawnSync(process.execPath, ["--experimental-strip-types", join(here, "hook.ts"), ...args], {
    input: payload === undefined ? "" : JSON.stringify(payload),
    encoding: "utf8",
    // The touchbar rule writes into a temp folder and starts nothing (ADR 0015).
    env: { ...process.env, RHEINGOLD_CHILD: "", RHEINGOLD_NO_CALENDAR: "1", RHEINGOLD_TOUCHBAR_DIR: TOUCHBAR_DIR, RHEINGOLD_TOUCHBAR_APP: "" },
    timeout: 20_000
  });
  return { status: result.status, out: result.stdout, err: result.stderr };
}

/** A reply is either empty (allow / nothing to add) or one JSON object. */
function shape(out: string): Record<string, unknown> | undefined {
  if (out === "") return undefined;
  const parsed = JSON.parse(out) as unknown;
  assert.equal(typeof parsed, "object");
  return parsed as Record<string, unknown>;
}

function claudeDeny(out: string): void {
  const reply = shape(out) as { hookSpecificOutput?: Record<string, unknown> } | undefined;
  assert.equal(reply?.hookSpecificOutput?.hookEventName, "PreToolUse");
  assert.equal(reply?.hookSpecificOutput?.permissionDecision, "deny");
  assert.equal(typeof reply?.hookSpecificOutput?.permissionDecisionReason, "string");
}

test("claude: a denied Bash call answers in the Claude deny shape", () => {
  const r = run(["claude"], { hook_event_name: "PreToolUse", session_id: SESSION, tool_name: "Bash", tool_input: { command: BROAD_KILL } });
  assert.equal(r.status, 0);
  claudeDeny(r.out);
});

test("codex: a shell call is rewritten and answered in the Claude wire format", () => {
  const r = run(["codex"], {
    hook_event_name: "PreToolUse",
    session_id: SESSION,
    turn_id: "smoke",
    tool_name: "shell",
    tool_input: { command: BROAD_KILL }
  });
  assert.equal(r.status, 0);
  claudeDeny(r.out);
});

test("pi: a bash call is rewritten and answered in the Claude wire format", () => {
  const r = run(["pi"], { hook_event_name: "PreToolUse", session_id: SESSION, tool_name: "bash", tool_input: { command: BROAD_KILL } });
  assert.equal(r.status, 0);
  claudeDeny(r.out);
});

test("cursor: a denied shell command answers in the Cursor shape", () => {
  const r = run(["cursor"], { hook_event_name: "beforeShellExecution", session_id: SESSION, command: BROAD_KILL });
  assert.equal(r.status, 0);
  const reply = shape(r.out);
  assert.equal(reply?.permission, "deny");
  assert.equal(typeof reply?.user_message, "string");
});

test("every host mode exits 0 with an empty or JSON reply on an empty payload", () => {
  for (const mode of ["claude", "cursor", "codex", "pi"]) {
    const r = run([mode]);
    assert.equal(r.status, 0, `${mode}: ${r.err}`);
    shape(r.out);
  }
});

test("a broken payload never blocks: exit 0, error on stderr", () => {
  const result = spawnSync(process.execPath, ["--experimental-strip-types", join(here, "hook.ts"), "claude"], {
    input: "{not json",
    encoding: "utf8",
    timeout: 20_000
  });
  assert.equal(result.status, 0);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /rheingold hook error/);
});

test("pings: silent reply per host for an event without a sound", () => {
  const claude = run(["pings", "claude"], { hook_event_name: "PreToolUse" });
  assert.equal(claude.status, 0);
  assert.equal(claude.out, "");
  const cursor = run(["pings", "cursor"], { hook_event_name: "preToolUse" });
  assert.equal(cursor.status, 0);
  assert.equal(cursor.out, "{}");
});

test("pi-skills answers with JSON", () => {
  const r = run(["pi-skills"], { session_id: SESSION });
  assert.equal(r.status, 0);
  JSON.parse(r.out);
});

test("git: an unknown stage blocks with exit 1", () => {
  const r = run(["git", "no-such-stage"]);
  assert.equal(r.status, 1);
  assert.match(r.err, /Unknown git stage/);
});

test("no mode prints the usage and exits 1", () => {
  const r = run([]);
  assert.equal(r.status, 1);
  assert.match(r.err, /Usage: hook.ts/);
});
