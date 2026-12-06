/*
 * ---metadata---
 * type: app-source
 * @description: Single hook entry for every host: claude, cursor, codex, pi, pings (global Warhammer 40k Pings), and git stages.
 * last-updated: 2026-11-29
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: git stages get blocked characters from Config (2026-11-30); earlier: debug trace through hosts/reply.ts traceLine and infra/trace.ts (MCP close-out B1); earlier: hook infra from plugins.ts hookInfra (pilot S11c); earlier: root from infra, git and pings modes from their features (pilot S11a); earlier: hook events run through hosts/engine.ts over HOOK_RULES instead of handle() (pilot S9d); earlier: Pi rewrite from hosts, pi-skills from features/session (pilot S8c); earlier: Codex rewrite from hosts with HostDeps (pilot S8b); earlier: reply and isDuplicateRun from hosts (pilot S8a); earlier: git install takes the node path from Config (pilot S4); earlier: pings mode for the global Warhammer 40k Pings hooks
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createConfig } from "./infra/config.ts";
import { createCalendarBridge, createClock, createFs, createGit, createHasher, createLog, createPaths, createPinger, createTempStore, createTraceSink, workspaceRoot } from "./infra/index.ts";
import { createEditSnapshot, fromCodex, fromPi, isDuplicateRun, reply, traceLine } from "./hosts/index.ts";
import { blockedChars, type AgentHost, type Ctx, type Host, type HostDeps, type Outcome, type Payload } from "./kernel/index.ts";
import { createPiSkills, createSessionStore } from "./features/session/index.ts";
import { hookEngine, hookInfra } from "./plugins.ts";
import * as gitHooks from "./features/git-hooks/index.ts";
import { pingCategory, pingReply, pingScript, type PingHost } from "./features/pings/index.ts";
import { readFlags } from "./infra/config.ts";

const here = dirname(fileURLToPath(import.meta.url));
const root = workspaceRoot();
const [mode, ...args] = process.argv.slice(2);
const hostDeps = (): HostDeps => ({ paths: createPaths(root), snapshot: createEditSnapshot(createFs()) });

/** The ordered rule engine over HOOK_RULES, built once per hook run (inside the fail-open try). */
function engine(host?: AgentHost): (payload: Payload) => Outcome {
  const config = createConfig(root);
  const ctx: Ctx = { config, paths: createPaths(root), clock: createClock(), hash: createHasher(), log: createLog() };
  const io = hookInfra(ctx, { fs: createFs(), calendar: createCalendarBridge(), load: (file) => import(pathToFileURL(file).href) });

  return hookEngine(ctx, io, undefined, host);
}

/** Codex: payloads are rewritten into Claude-shaped ones (a patch can touch several files); the first denial wins. */
function handleCodex(handle: (payload: Payload) => Outcome, payload: Payload): Outcome {
  const outcomes = fromCodex(root, payload, hostDeps()).map((one) => handle(one));
  return outcomes.find((o) => o.kind === "verdict" && !o.verdict.allow) ?? outcomes[0] ?? { kind: "context" };
}

if (mode === "claude" || mode === "cursor" || mode === "codex" || mode === "pi") {
  let out = "";
  try {
    const payload = JSON.parse(readFileSync(0, "utf8") || "{}");
    if (mode === "codex") {
      // Codex shares the Claude wire format for replies.
      out = reply("claude", payload, handleCodex(engine("codex"), payload));
    } else if (mode === "pi") {
      out = reply("claude", payload, engine("pi")(fromPi(root, payload, hostDeps())));
    } else {
      out = isDuplicateRun(mode as Host, payload) ? "" : reply(mode as Host, payload, engine(mode as Host)(payload));
    }
    createTraceSink()?.(traceLine(mode, payload, out, new Date()));
  } catch (error) {
    // A broken hook must never block work: report and allow.
    console.error(`rheingold hook error: ${error instanceof Error ? error.message : String(error)}`);
    out = mode === "cursor" ? "{}" : "";
  }
  if (out) {
    process.stdout.write(out);
  }
  process.exit(0);
}

if (mode === "pings") {
  // Warhammer 40k Pings from the global host hooks: sound only, no workspace rule runs here.
  const host = (args[0] ?? "claude") as PingHost;
  let out = host === "cursor" ? "{}" : "";
  try {
    const payload = JSON.parse(readFileSync(0, "utf8") || "{}");
    out = pingReply(host, payload);
    const category = pingCategory(host, payload, readFlags(process.env).child);
    if (category) {
      createPinger(pingScript(createPaths(root))).play(category);
    }
  } catch (error) {
    console.error(`rheingold pings error: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (out) {
    process.stdout.write(out);
  }
  process.exit(0);
}

if (mode === "pi-skills") {
  // Query, not a check: the Pi extension asks which skill folder the session persona has.
  try {
    const payload = JSON.parse(readFileSync(0, "utf8") || "{}");
    process.stdout.write(JSON.stringify(createPiSkills(createSessionStore(createTempStore()), createFs(), createPaths(root))(String(payload.session_id ?? ""))));
  } catch (error) {
    console.error(`rheingold pi-skills error: ${error instanceof Error ? error.message : String(error)}`);
  }
  process.exit(0);
}

if (mode === "git") {
  const [stage, repo = process.cwd()] = args;
  if (stage === "install") {
    for (const target of args.slice(1)) {
      // Node path from RHEINGOLD_NODE or the workspace config (same symlink as .mcp.json, so a node upgrade keeps hooks working).
      gitHooks.installGitHooks(createGit(), target, createConfig(root).node, join(here, "hook.ts"));
      console.log(`installed: ${target}`);
    }
    process.exit(0);
  }
  const fs = createFs();
  const deps: gitHooks.GitHooksDeps = { git: createGit(), paths: createPaths(repo), exists: (path) => fs.exists(path), blocked: blockedChars(createConfig(root).blockedChars) };
  const errors = stage === "pre-commit" ? gitHooks.preCommit(deps, repo) : stage === "pre-push" ? gitHooks.prePush(deps, repo) : [`Unknown git stage: ${stage}`];
  if (errors.length > 0) {
    console.error(`[${stage}] blocked:\n${errors.map((e) => `  - ${e}`).join("\n")}`);
    process.exit(1);
  }
  process.exit(0);
}

console.error("Usage: hook.ts claude|cursor|codex|pi|pi-skills|pings <host> < payload  |  hook.ts git pre-commit|pre-push [repo]  |  hook.ts git install <repo...>");
process.exit(1);
