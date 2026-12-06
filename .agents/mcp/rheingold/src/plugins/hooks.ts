/*
 * ---metadata---
 * type: app-source
 * @description: Hook plugin list of the rheingold runtime (ADR 0004, split from plugins.ts in 12d): HOOK_RULES in execution order, one line per rule (// plugin:<id>), the shared hook wiring, hookInfra, the guarded rule builder and hookEngine.
 * @layer: entry
 * @depends: kernel/plugin.ts, kernel/hook-rule.ts, hosts/index.ts, infra/index.ts, features/<name>/index.ts
 * last-updated: 2026-12-06
 * last-model: claude-opus-5-5 (example-engineer)
 * last-change: touchbar bundle default in .agents/packages/touchbar-rheingold (ADR 0015 amendment 3); earlier: touchbar rule last, its wiring (ADR 0015); earlier: file-rules get blocked characters from Config (2026-11-30); earlier: content-band gets the user name for post approval (12f D2); earlier: generate-gate rule after arch (12f D1); earlier: arch rule gets the ArchChecker (12d-4); earlier: ArchTree gets paths for the commit check (12d-3); earlier: arch rule gets paths and the ArchTree (12d-2); earlier: arch rule after vault (12d-1); earlier: create (rheingold 12d, moved from plugins.ts for the 200-line limit)
 */
import { blockedChars, contentNamePattern, type AgentHost, contentPathPattern, modeNames, type Ctx, type HookInfra, type HookRule, type Infra, type Outcome, type Payload, type PluginFactory } from "../kernel/index.ts";
import { createEditSnapshot, runHook } from "../hosts/index.ts";
import { createAppStarter, createGit, createTempStore, createTouchbarStore, createTranscript, createUsageSnapshot, defaultUsagePath, touchbarBase, touchbarOrigin } from "../infra/index.ts";
import * as advisor from "../features/advisor-budget/index.ts";
import * as arch from "../features/arch/index.ts";
import * as generate from "../features/generate/index.ts";
import * as band from "../features/content-band/index.ts";
import * as fileRules from "../features/file-rules/index.ts";
import * as modes from "../features/modes/index.ts";
import * as processGuard from "../features/process-guard/index.ts";
import * as profileLock from "../features/profile-lock/index.ts";
import * as session from "../features/session/index.ts";
import * as spawn from "../features/spawn/index.ts";
import * as touchbar from "../features/touchbar/index.ts";
import * as vault from "../features/vault/index.ts";
import * as workspace from "../features/workspace/index.ts";

/** Hook rule wiring: one session store per process, persona check, file text and gate deps shared by several rules. */
const hook = (ctx: Ctx, io: HookInfra) => {
  const store = session.createSessionStore(io.temp);
  const personaExists = session.createPersonaExists(io.fs, ctx.paths);
  const files = fileRules.createFileText(io.fs);
  const applyEdit = (path: string, oldText: string, newText: string, all: boolean) => fileRules.applyEdit(files, path, oldText, newText, all);
  const gate: session.GateDeps = { session: store, marker: session.createChildMarker(), personaExists, userName: ctx.config.userName };
  const end: session.EndDeps = { session: store, git: io.git, paths: ctx.paths, exists: (path) => io.fs.exists(path), userName: ctx.config.userName };
  return { store, personaExists, files, applyEdit, gate, end, snapshot: createEditSnapshot(io.fs) };
};

export const HOOK_RULES: PluginFactory<HookRule, HookInfra>[] = [
  (ctx, io) => session.sessionGateRule(hook(ctx, io).gate), // plugin:session-gate
  (ctx, io) =>
    modes.modesRule(
      {
        session: hook(ctx, io).store,
        identity: (persona) => workspace.readPersonaIdentity(workspace.createWorkspaceReader(io.fs, ctx.paths), persona),
        switchPersona: (id, persona) => session.switchPersona({ session: hook(ctx, io).store }, id, persona)
      },
      modes.modes(modes.modeContextOf(ctx.config))
    ), // plugin:modes
  (ctx, io) => session.sessionFlowRule(hook(ctx, io).gate, hook(ctx, io).end), // plugin:session-flow
  () => processGuard.processGuardRule(), // plugin:process-guard
  (ctx, io) =>
    fileRules.fileRulesRule({ paths: ctx.paths, snapshot: hook(ctx, io).snapshot, files: hook(ctx, io).files, seen: fileRules.createSeenList(io.temp), blocked: blockedChars(ctx.config.blockedChars) }), // plugin:file-rules
  (ctx, io) =>
    vault.vaultRule({ paths: ctx.paths, tree: vault.createVaultTree(io.fs), names: vault.vaultNames(ctx.config.layout) }, () => ctx.clock.now().toISOString().slice(0, 10)), // plugin:vault
  (ctx, io) => arch.archRule({ session: hook(ctx, io).store, snapshot: hook(ctx, io).snapshot, paths: ctx.paths, tree: arch.createArchTree(io.fs, ctx.paths), checker: arch.createArchChecker(io.fs, ctx.paths), userName: ctx.config.userName }), // plugin:arch
  (ctx, io) => generate.generateGateRule({ session: hook(ctx, io).store, userName: ctx.config.userName }), // plugin:generate-gate
  (ctx, io) => profileLock.profileLockRule({ paths: ctx.paths, lock: { dir: ctx.config.layout.profile, userName: ctx.config.userName }, session: hook(ctx, io).store }), // plugin:profile-lock
  (ctx, io) =>
    advisor.advisorBudgetRule(io.transcript, {
      limit: ctx.config.flags.advisorMaxContext ?? advisor.DEFAULT_LIMIT,
      advisorName: ctx.config.advisorName,
      userName: ctx.config.userName
    }), // plugin:advisor-budget
  (ctx, io) => {
    const h = hook(ctx, io);
    return band.contentBandRule({
      paths: ctx.paths,
      snapshot: h.snapshot,
      session: h.store,
      roles: ctx.config.band,
      lead: modeNames(ctx.config).agency,
      userName: ctx.config.userName,
      contentFile: contentPathPattern(ctx.config.layout),
      contentName: contentNamePattern(ctx.config.layout),
      personaExists: h.personaExists,
      applyEdit: h.applyEdit
    });
  }, // plugin:content-band
  (ctx, io) => {
    const { userName, layout } = ctx.config;
    const log = spawn.createSpawnLog(io.fs, ctx.paths, layout.spawnLog, ctx.log);
    return spawn.spawnBudgetRule({ names: { userName, knowledge: layout.knowledge }, usage: io.usage, transcript: io.transcript, session: hook(ctx, io).store, log }, ctx.clock);
  }, // plugin:spawn-budget
  (ctx) => session.configWarningRule(ctx.config.warning), // plugin:config-warning
  (ctx) => touchbar.touchbarRule(touchbarDeps(ctx)) // plugin:touchbar
];

/**
 * Touchbar wiring (ADR 0015): records under ~/.rheingold/touchbar (env RHEINGOLD_TOUCHBAR_DIR for tests); the bar bundle from
 * env RHEINGOLD_TOUCHBAR_APP, else the repo build (an empty value starts nothing); no starter in spawned children.
 */
function touchbarDeps(ctx: Ctx): touchbar.TouchbarDeps {
  const base = touchbarBase();
  const raw = createTouchbarStore(base);
  const store: touchbar.TouchbarStore = { ...raw, read: (name) => raw.read(name) as touchbar.TouchbarRecord | undefined };
  const child = Boolean(process.env.RHEINGOLD_CHILD);
  const bundle = process.env.RHEINGOLD_TOUCHBAR_APP ?? ctx.paths.resolve(ctx.paths.root, ".agents/packages/touchbar-rheingold/build/Touchbar Rheingold.app");
  return {
    store,
    starter: child || bundle === "" ? undefined : createAppStarter(bundle, base),
    now: () => ctx.clock.now().getTime(),
    child,
    origin: () => touchbarOrigin()
  };
}

/** The hook-only ports on top of Infra: session temp store, git, transcripts, the usage snapshot (Config flag or default path). */
export function hookInfra(ctx: Ctx, io: Infra): HookInfra {
  const usage = createUsageSnapshot(ctx.config.flags.usageFile ?? defaultUsagePath());
  return { ...io, temp: createTempStore(), git: createGit(), transcript: createTranscript(), usage };
}

/** Id and description of every hook rule in execution order (session_begin hookRules). */
export const hookRules = (ctx: Ctx, io: HookInfra) => buildRules(ctx, io).map(({ id, description }) => ({ id, description }));

/** The ordered rule engine over HOOK_RULES (or only the rules named in `only`, in list order). */
function buildRules(ctx: Ctx, io: HookInfra): HookRule[] {
  const rules: HookRule[] = [];
  for (const factory of HOOK_RULES) {
    // A rule whose wiring throws is left out and reported; the others still run (ADR 0005).
    try {
      rules.push(factory(ctx, io));
    } catch (error) {
      ctx.log.error(`rheingold hook rule could not be built and was skipped: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return rules;
}

export function hookEngine(ctx: Ctx, io: HookInfra, only?: string[], host?: AgentHost): (payload: Payload) => Outcome {
  const active = buildRules(ctx, io).filter((rule) => !only || only.includes(rule.id));
  const { store, applyEdit } = hook(ctx, io);
  return (payload) => runHook(active, { paths: ctx.paths, session: store, applyEdit, log: ctx.log }, payload, host);
}
