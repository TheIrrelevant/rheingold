/*
 * ---metadata---
 * type: test
 * @description: Rule engine on fake rules: list order, first deny / first text, prompt texts joined, once-per-prompt state, lazy after(), and per-rule fail-open (ADR 0005) for every handler kind.
 * @depends: hosts/engine.ts, infra/paths.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: create (pilot S10a)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createPaths } from "../infra/index.ts";
import type { HookRule, SessionView } from "../kernel/index.ts";
import { runHook, type EngineDeps } from "./engine.ts";

function setup(state: SessionView = {}) {
  const errors: string[] = [];
  let reads = 0;
  let edits = 0;
  const deps: EngineDeps = {
    paths: createPaths("/ws"),
    session: {
      read: () => {
        reads++;
        return state;
      },
      patch: () => undefined
    },
    applyEdit: (_path, _old, next) => {
      edits++;
      return `edited:${next}`;
    },
    log: { error: (message) => errors.push(message) }
  };
  return { deps, errors, reads: () => reads, edits: () => edits };
}

const boom = (): never => {
  throw new Error("boom");
};
const pre = (tool = "Bash", input: Record<string, unknown> = { command: "ls" }) => ({ hook_event_name: "PreToolUse", session_id: "s", tool_name: tool, tool_input: input });

test("pre-tool: a throwing rule is skipped and reported, a later deny still wins", () => {
  const { deps, errors } = setup();
  const rules: HookRule[] = [
    { id: "a", description: "", onPreTool: boom },
    { id: "b", description: "", onPreTool: () => ({ allow: false, reason: "b denies" }) }
  ];
  assert.deepEqual(runHook(rules, deps, pre()), { kind: "verdict", verdict: { allow: false, reason: "b denies" } });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /a\.onPreTool failed/);
});

test("pre-tool: the first deny stops later rules; onAllowed runs only after an allow, each guarded", () => {
  const { deps, errors } = setup();
  const seen: string[] = [];
  const rules: HookRule[] = [
    { id: "a", description: "", onPreTool: () => ({ allow: true }), onAllowed: boom },
    { id: "b", description: "", onAllowed: () => void seen.push("b") }
  ];
  assert.deepEqual(runHook(rules, deps, pre()), { kind: "verdict", verdict: { allow: true } });
  assert.deepEqual(seen, ["b"]);
  assert.match(errors[0], /a\.onAllowed failed/);
  const denying: HookRule[] = [
    { id: "x", description: "", onPreTool: () => ({ allow: false, reason: "no" }) },
    { id: "y", description: "", onPreTool: () => void seen.push("y-pre") as never, onAllowed: () => void seen.push("y-allowed") }
  ];
  runHook(denying, deps, pre());
  assert.deepEqual(seen, ["b"]);
});

test("prompt: texts join in list order, a throwing rule drops out, state is read once", () => {
  const { deps, errors, reads } = setup({ persona: "p" });
  const rules: HookRule[] = [
    { id: "a", description: "", onPrompt: (ev) => `a:${ev.state().persona}` },
    { id: "b", description: "", onPrompt: boom },
    { id: "c", description: "", onPrompt: (ev) => `c:${ev.state().persona}` },
    { id: "d", description: "", onPrompt: () => undefined }
  ];
  const out = runHook(rules, deps, { hook_event_name: "UserPromptSubmit", session_id: "s", prompt: "hi" });
  assert.deepEqual(out, { kind: "context", text: "a:p\nc:p" });
  assert.equal(reads(), 1);
  assert.equal(errors.length, 1);
});

test("shell, post-tool, stop, session start and subagent stop are guarded per rule", () => {
  const { deps, errors } = setup();
  const seen: string[] = [];
  const rules: HookRule[] = [
    { id: "a", description: "", onShell: boom, onPostTool: boom, onStop: boom, onSessionStart: boom, onSubagentStop: boom },
    {
      id: "b",
      description: "",
      onShell: () => ({ allow: false, reason: "shell no" }),
      onPostTool: () => "post",
      onStop: () => "stop",
      onSessionStart: () => "start",
      onSubagentStop: () => void seen.push("b")
    }
  ];
  assert.deepEqual(runHook(rules, deps, { hook_event_name: "beforeShellExecution", session_id: "s", command: "ls" }), {
    kind: "verdict",
    verdict: { allow: false, reason: "shell no" }
  });
  assert.deepEqual(runHook(rules, deps, { hook_event_name: "PostToolUse", session_id: "s", tool_name: "Bash" }), { kind: "context", text: "post" });
  assert.deepEqual(runHook(rules, deps, { hook_event_name: "Stop", session_id: "s" }), { kind: "stop", text: "stop" });
  assert.deepEqual(runHook(rules, deps, { hook_event_name: "SessionStart", session_id: "s" }), { kind: "context", text: "start" });
  assert.deepEqual(runHook(rules, deps, { hook_event_name: "SubagentStop", session_id: "s" }), { kind: "stop" });
  assert.deepEqual(seen, ["b"]);
  assert.equal(errors.length, 5);
});

test("after(): only Write and Edit, computed once, relative paths resolved against cwd", () => {
  const { deps, edits } = setup();
  const afters: Array<string | undefined> = [];
  const paths: Array<string | undefined> = [];
  const rule: HookRule = {
    id: "a",
    description: "",
    onPreTool: (ev) => {
      afters.push(ev.after(), ev.after());
      paths.push(ev.path);
      return { allow: true };
    }
  };
  runHook([rule, rule], deps, pre("Edit", { file_path: "a.md", old_string: "x", new_string: "y" }));
  assert.deepEqual(afters, ["edited:y", "edited:y", "edited:y", "edited:y"]);
  assert.equal(edits(), 1);
  assert.deepEqual(paths, ["/ws/a.md", "/ws/a.md"]);
  afters.length = 0;
  runHook([rule], deps, pre("Write", { file_path: "/x/b.md", content: "c" }));
  runHook([rule], deps, pre("Read", { file_path: "/x/b.md" }));
  runHook([rule], deps, pre("Edit", { file_path: "/x/b.md", old_string: "x" }));
  assert.deepEqual(afters, ["c", "c", undefined, undefined, undefined, undefined]);
});

test("a throw inside a shared after() skips each rule that asks, not the ones that do not", () => {
  const { deps, errors } = setup();
  deps.applyEdit = boom;
  const rules: HookRule[] = [
    { id: "file", description: "", onPreTool: (ev) => (ev.after() ? { allow: false, reason: "never" } : { allow: true }) },
    { id: "guard", description: "", onPreTool: () => ({ allow: false, reason: "guard denies" }) }
  ];
  const out = runHook(rules, deps, pre("Edit", { file_path: "a.md", old_string: "x", new_string: "y" }));
  assert.deepEqual(out, { kind: "verdict", verdict: { allow: false, reason: "guard denies" } });
  assert.equal(errors.length, 1);
});
