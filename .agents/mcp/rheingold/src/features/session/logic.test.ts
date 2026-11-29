/*
 * ---metadata---
 * type: test
 * @description: Session feature with fakes: start gate (protocol, open tools, bare persona answer, child marker, persona lock with the first prompt), end protocol and Stop gate over a fake Git, session_begin / persona_select payloads over fake sources, the session_end gate over fake note times, and session state ownership (ADR 0007).
 * @depends: features/session/index.ts, infra/fakes.ts, infra/paths.ts
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: state ownership and switchPersona (pilot S10b); earlier: create (pilot S7b, before Checkpoint 2)
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { memoryTempStore } from "../../infra/fakes.ts";
import { createPaths } from "../../infra/paths.ts";
import * as session from "./index.ts";

const gateDeps = (): session.GateDeps => ({
  session: session.createSessionStore(memoryTempStore()),
  marker: { parse: (p) => /\[child=([a-z]+)\]/.exec(p)?.[1] },
  personaExists: (id) => ["amy", "bo"].includes(id),
  userName: "the user"
});

test("start gate: protocol, first prompt, open tools, persona answer, child marker", () => {
  const deps = gateDeps();
  assert.equal(session.onPrompt(deps, "s", "fix the bug"), session.protocol("the user"));
  assert.match(session.protocol("the user"), /the user's preferences/);
  assert.equal(session.gateTool(deps, "s", "Bash").allow, false);
  assert.equal(session.gateTool(deps, "s", "mcp__rheingold__session_begin").allow, true);
  assert.equal(session.gateTool(deps, "s", "MCP:handoff_read").allow, true);
  const answer = session.onPrompt(deps, "s", "persona: Amy") ?? "";
  assert.match(answer, /Persona amy is locked/);
  assert.match(answer, /first message was: "fix the bug"/);
  assert.equal(session.gateTool(deps, "s", "Bash").allow, true);
  assert.equal(session.onPersonaSelected(deps, "s", "ghost"), undefined);
  session.markChild(deps, "c", "[child=bo] task");
  assert.equal(deps.session.read("c").child, true);
});

test("end protocol and Stop gate over a fake Git", () => {
  const answers: Record<string, string> = {
    "rev-parse --show-toplevel": "/r\n",
    "status --porcelain": " M a.ts\n",
    "rev-parse --abbrev-ref --symbolic-full-name @{u}": "origin/main\n",
    "rev-list --count origin/main..HEAD": "0\n"
  };
  const deps: session.EndDeps = {
    session: session.createSessionStore(memoryTempStore()),
    git: { run: (_cwd, args) => answers[args.join(" ")], installHook: () => undefined },
    paths: createPaths("/"),
    exists: () => false,
    userName: "the user"
  };
  session.trackWrite(deps, "e", "/r/src/a.ts");
  assert.deepEqual(deps.session.read("e").touched, ["/r"]);
  assert.equal(session.isEndRequest("ok session end"), true);
  assert.equal(session.isEndRequest("the session end protocol"), false);
  assert.match(session.onEndRequest(deps, "e"), /add or move items the user ordered/);
  for (let i = 0; i < session.MAX_STOP_BLOCKS; i++) assert.match(session.onStop(deps, "e") ?? "", /\/r: uncommitted changes/);
  assert.equal(session.onStop(deps, "e"), undefined, "at most MAX_STOP_BLOCKS blocks");
  session.onSessionEnd(deps, "e", '{"ok": true}');
  assert.equal(deps.session.read("e").ended, true);
});

test("session_begin / persona_select payloads and the session_end gate", () => {
  const sources: session.BeginSources = {
    personas: () => ["amy"], skills: () => ({}), workspaceTools: () => [], mcpServers: () => [], openHandoffs: () => [],
    memory: () => "MEM", preferences: () => null,
    identity: (id) => { if (id !== "amy") throw new Error(`Unknown persona: ${id}`); return "ID"; },
    personaSkills: () => ({ available: [], missing: [] }), plan: () => ({ text: "plan" }), calendar: () => ({ ok: true }), hookRules: () => [{ id: "r", description: "d" }]
  };
  const hooks: session.HooksText = { userName: "the user", profile: "knowledge/profile", knowledge: "knowledge", archive: "archive", reports: "reports", ideas: "knowledge/ideas", ideaTags: 5, spawnLog: "logs/spawn-log.md", modeNames: { agency: "Lea", creative: "Scout", pennybacker: "Banker" } };
  const run = session.createRunState();
  assert.throws(() => session.selectPersona(sources, run, "amy"), /Call session_begin before persona_select/);
  const begin = JSON.parse(session.beginSession(sources, run, hooks, "claude", "m1"));
  assert.equal(begin.memory, "MEM");
  assert.match(begin.preferences, /USER-PREFERENCES\.md is missing/);
  assert.ok(begin.hooks.some((h: string) => h.includes("nothing under knowledge/profile") && h.includes("the user's own prompt")));
  assert.ok(begin.hooks.some((h: string) => h.includes("ideas in ideas need exactly 5 tags")));
  assert.ok(begin.hooks.some((h: string) => h.includes("swaps the persona for Scout")));
  assert.equal(JSON.parse(session.selectPersona(sources, run, "amy")).identity, "ID");
  assert.deepEqual(run.current(), { model: "m1", persona: "amy" });
  const now = new Date(2026, 10, 29, 12);
  const times = (dirs: Record<string, Date[]>): session.NoteTimes => ({ mtimes: (rel) => dirs[rel] ?? [] });
  assert.equal(session.sessionEnd(times({}), now).ok, false);
  assert.equal(session.sessionEnd(times({ ".agents/experience": [new Date(2026, 10, 29, 9)] }), now).ok, true);
  assert.match(session.sessionEnd(times({ ".agents/experience": [new Date(2026, 10, 29, 9)] }), now, true).reason, /handoff_write/);
});

test("session state: each key only by its owner, flat JSON kept, switchPersona writes as session", () => {
  const temp = memoryTempStore();
  const store = session.createSessionStore(temp);
  store.patch("s", "profile-lock", "profileUnlocked", true);
  store.patch("s", "modes", "mode", "agency");
  session.switchPersona({ session: store }, "s", "elizabeth");
  assert.throws(() => store.patch("s", "modes", "persona", "x"), /modes may not write persona \(owner: session\)/);
  assert.throws(() => store.patch("s", "session", "pendingSpawns", []), /owner: spawn/);
  assert.deepEqual(JSON.parse(temp.read("session", "s") ?? "{}"), { profileUnlocked: true, mode: "agency", persona: "elizabeth" });
});
