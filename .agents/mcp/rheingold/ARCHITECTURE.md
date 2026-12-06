---
type: architecture
description: Code-true architecture of the rheingold MCP server and hook runtime (Profile B) - layers, modules, ports, HookRule contract and order, key flows, state, errors, tests and the ADR index.
profile: B
last-updated: 2026-11-29
last-model: claude-opus-5-5 (example-engineer)
depends: [AGENTS.md, CHANGELOG.md, adr/]
---

# rheingold MCP Architecture

Status: pilot S0a-S11 done (release checkpoint). History lives in `CHANGELOG.md`; the step plan, risks and checkpoints stay in the workspace draft `docs/rheingold/ARCHITECTURE-draft.md`.

## 1. Purpose and profile

rheingold is the single workspace runtime for every agent host (Claude Code, Cursor, Codex, Pi): one stdio MCP server (`src/server.ts`) that starts sessions (persona gate, plan, calendar, handoffs) and serves the workspace tools, and one hook entry (`src/hook.ts`) that enforces the workspace rules on every host hook, on git `pre-commit` / `pre-push` in the GITHUB repos, and plays the global pings. One rule implementation for all hosts and models.

- Profile **B** (MCP server / CLI / hook runtime), one package, layers as folders (ADR 0003).
- Node with `--experimental-strip-types`, `.ts` imports, no build step. Entry paths `src/server.ts` and `src/hook.ts` are frozen; MCP tool names and the `session_begin` payload keys change only additively.
- A broken hook never blocks work. Files max 200 lines with a metadata header. Calendar bridge macOS only.
- Quality attributes, ranked: reliability of the gate, changeability (one line per plugin), exportability (personal values only in config), hook latency (each hook is a fresh process).

## 2. Layer model

```mermaid
flowchart TB
  entry[entry: server.ts, hook.ts, plugins.ts] --> backend & data & external & infra
  backend[backend: hosts engine/reply/codex/pi, feature tools / rules] --> business
  business[business: feature logic and feature ports] --> kernel
  data[data: feature io / store, hosts/snapshot.ts] -. implements ports .-> business
  data --> infra
  external[external: feature external.ts, features/example-app.ts] -. implements ports .-> business
  external --> infra
  infra[infra: one adapter per kernel system port] --> kernel
  kernel[shared: kernel types, contracts, ports, pure helpers]
```

The layer follows from the file name (arch-check `classifyB`). Import rules are the arch-check matrix:

| Layer | Files | May import (relative) | `node:` / vendor |
|---|---|---|---|
| entry | `src/server.ts`, `src/hook.ts`, `src/plugins.ts` | everything | yes / yes |
| surface | `index.ts` of every module | its own module only; re-exports, no logic | no |
| backend | `src/hosts/{engine,reply,codex,pi}.ts`, `features/*/tools.ts`, `features/*/rules.ts` (`handler.ts` reserved) | shared; own backend and business | no / `tools.ts` only: MCP SDK and zod |
| business | `features/*/logic.ts`, `features/*/logic/*` | shared; own business | no / no |
| data | `features/*/io.ts`, `features/*/io/*`, `features/*/store.ts`, `src/hosts/snapshot.ts` | shared, infra; own business and data | no / no |
| infra | `src/infra/*` | shared, infra | yes / no |
| external | `features/*/external.ts`, `features/example-app.ts` | shared, infra; own business | no / at most one vendor package |
| shared | `src/kernel/*` | shared only | no / no |

Further rules: no import between features; `Fs` and `TempStore` types only in data, external, infra and entry; reading the current time (`new Date()`, `Date.now()`) is banned in business and shared (use `Clock`); `index.ts` holds only re-exports; no value-edge cycles. In `src/hosts/` only `index.ts` (surface), `snapshot.ts` (data) and `engine.ts`, `reply.ts`, `codex.ts`, `pi.ts` (backend) are classified; any other file there is unclassified.

## 3. Modules and boundaries

| Module | Layers (files) | Responsibility | Plugin line |
|---|---|---|---|
| `kernel` | shared | types, ports, `HookRule`, plugin contracts, session owners, `userText`, layout patterns, shell tokenizer, front matter, file checks, exclusions, persona names | - |
| `infra` | infra | one adapter per system port, config, workspace root, in-memory fakes | - |
| `hosts` | backend, data | host payload rewrite (Codex, Pi), edit snapshot, ordered rule engine, reply formats | - |
| `session` | backend (`tools`, `rules`), business (`logic/{ports,begin,gate,end,close}`), data (`store`, `io`), external (`external`: `@rheingold/spawn` marker parser) | session_begin / persona_select / session_end, tool gate, end protocol, Stop gate, child marking, config warning, pi-skills query | tool group + 3 rules |
| `workspace` | backend, business, data (`io/{catalog,registry}`) | personas, skills, MEMORY, preferences, MCP list, `Tools/` registry, `tool_info` | tool group |
| `plan` | backend, business (`logic/{ports,constants,query,recurring,view,calendar-items,sync}`), data | plan parse, recurring, generated views, calendar items, `plan_calendar_sync`, `calendar_read` | tool group |
| `handoff`, `experience`, `agency`, `ideas` | backend, business, data | handoff_write / read; experience_add / search; agency_brands / open; ideas_catalog / money_catalog | tool group each |
| `spawn` | backend (`tools`, `rules`), business (`logic/{ports,budget,log-entry,run,watch}`), data, external (`@rheingold/spawn`) | spawn_* tools, Claude sub-agent budget, spawn log and stop file | tool group + rule |
| `chess` | backend, business (`ChessPort`), external (`@rheingold/chess`) | chess_* tools | tool group |
| `comfy` | backend (`tools`), business (`ComfyPort`, `insideRoot`), external (`@rheingold/comfy`) | comfy_* tools (ComfyUI on a separate GPU machine, address from env) (ADR 0014) | tool group |
| `generate` | backend (`rules`), business (`logic`) | generation gate over every asset-generating tool (ADR 0014) | rule |
| `touchbar` | backend (`rules`), business (`logic`), infra (`infra/touchbar.ts`) | Touchbar Rheingold state contract v1 writer and info bar starter; shared fixtures `fixtures/v1` (ADR 0015) | rule |
| `arch` | backend (`rules`), business (`logic`), data (`io`), external (`@rheingold/arch-check`) | per-write arch rule: approval turn, declared packages, new-repo design gate, arch-check notes (ADR 0013) | rule |
| `example-app.ts` | external, single file | mounts dw_* tools by dynamic import through `Infra.load` | tool group |
| `file-rules` | backend, business, data (seen list, file text) | metadata header, blocked characters, metadata-first read | rule |
| `profile-lock` | backend, business (`logic/{lock,shell}`) | Protocol B for write tools and shell, per-turn unlock | rule |
| `vault` | backend, business (`logic/{ports,naming,index-tree}`), data | Protocol C naming, idea tags, INDEX.md rebuild | rule |
| `content-band` | backend, business (`logic/{parse,band,shell}`) | section ownership, signatures, stage moves, shell read-only | rule |
| `modes` | backend, business (`logic/{engine,specs}`) | persona modes (agency, creative, pennybacker) on and off | rule |
| `process-guard`, `advisor-budget` | backend, business | broad kill / app quit guard; context size note | rule each |
| `git-hooks`, `pings` | business only | pre-commit / pre-push checks and hook install; sound category per host event. Called by `hook.ts` argv modes, no `handler.ts` | - |

No feature imports another. What two features need is a kernel helper or a port wired in `src/plugins.ts` (structural typing: the implementer does not import the consumer).

## 4. Folder tree (`src/`, as built)

```
src/
  server.ts  hook.ts  plugins.ts                      entry
  kernel/    index.ts types.ts ports.ts plugin.ts hook-rule.ts session-owners.ts prompt-text.ts
             layout.ts names.ts tool-result.ts shell-words.ts shell-command.ts front-matter.ts
             exclusions.ts file-checks.ts checked-path.ts          (+ layout, prompt-text tests)
  infra/     index.ts root.ts config.ts paths.ts clock.ts hash.ts log.ts fs.ts temp-store.ts git.ts
             calendar-bridge.ts transcript.ts usage.ts pinger.ts fakes.ts   (+ config, storage, system tests)
  hosts/     index.ts engine.ts reply.ts codex.ts pi.ts snapshot.ts         (+ engine test)
  features/
    session/        index.ts tools.ts rules.ts store.ts io.ts external.ts logic/{ports,begin,gate,end,close}.ts
    workspace/      index.ts tools.ts logic.ts io/{catalog,registry}.ts
    plan/           index.ts tools.ts io.ts logic/{ports,constants,query,recurring,view,calendar-items,sync}.ts
    handoff/        index.ts tools.ts logic.ts io.ts
    experience/     index.ts tools.ts logic.ts io.ts
    agency/         index.ts tools.ts logic.ts io.ts
    ideas/          index.ts tools.ts logic.ts io.ts
    spawn/          index.ts tools.ts rules.ts io.ts external.ts logic/{ports,budget,log-entry,run,watch}.ts
    chess/          index.ts tools.ts logic.ts external.ts
    comfy/          index.ts tools.ts logic.ts external.ts
    arch/           index.ts rules.ts logic.ts io.ts external.ts
    generate/       index.ts rules.ts logic.ts
    file-rules/     index.ts rules.ts logic.ts io.ts
    profile-lock/   index.ts rules.ts logic/{lock,shell}.ts
    vault/          index.ts rules.ts io.ts logic/{ports,naming,index-tree}.ts
    content-band/   index.ts rules.ts logic/{parse,band,shell,approval}.ts
    modes/          index.ts rules.ts logic/{engine,specs}.ts
    process-guard/  index.ts rules.ts logic.ts
    advisor-budget/ index.ts rules.ts logic.ts
    git-hooks/      index.ts logic.ts
    pings/          index.ts logic.ts
    example-app.ts
    (every feature except chess has tests next to it; comfy has tools.test.ts)
  testkit/   config.test.ts and 39 more kits (22 in hooks/): legacy signatures for src/*.test.ts, no tests
  *.test.ts  integration and composition tests (31 files)
```

130 source files, 94 test files. Naming: kebab-case, max 200 lines, metadata header with `@layer` and `@depends`.

## 5. Dependency rules

- `kernel` imports nothing outside itself; no `node:`, no SDK, not even as a type.
- `infra` is the only layer with `node:` besides entry; one adapter per system port.
- Business never reads the time, paths or files itself: `Clock`, `Paths`, and feature ports.
- Vendor packages only in their one external file (`@rheingold/spawn` in `features/spawn/external.ts` and `features/session/external.ts`, `@rheingold/chess` in `features/chess/external.ts`, `@rheingold/arch-check` in `features/arch/external.ts`, `@rheingold/comfy` in `features/comfy/external.ts`); MCP SDK and zod only in `tools.ts` and entry.
- Adapters are constructed only in the entries and `src/plugins.ts`; tools and rules get ports from their factory.
- Personal values only in config (ADR 0006). The one deliberate exception: the content file format keys in `features/content-band` (role `lizzy`, stage `lizzy-gate`, section `Notes / Lizzy`) stay fixed in code (decided by the user 2026-11-29).
- Enforced by `npm run check:arch` (`.agents/packages/arch-check`, ADR 0012): layer matrix, `node:`, vendor, feature edges, storage types, clock reads, surface, cycles, 200-line limit. Legacy list is empty.

## 6. Ports and contracts

`src/kernel/ports.ts` (system ports, adapters in `src/infra/`):

| Port | Shape | Adapter |
|---|---|---|
| `Paths` | `root`, `home`, `sep`, `join`, `resolve`, `relative`, `dirname`, `basename`, `extname`, `isAbsolute` | `infra/paths.ts` (root from `infra/root.ts`) |
| `Clock` | `now()` | `infra/clock.ts` (`fixedClock` for tests) |
| `Hash` | `sha1(text)` | `infra/hash.ts` |
| `Log` | `error(message)` | `infra/log.ts` (stderr) |
| `Fs` | `exists`, `read`, `write`, `append`, `mkdir`, `list`, `listDeep`, `stat` (sync) | `infra/fs.ts`, `memoryFs` |
| `TempStore` | `read` / `write` / `append` by area `session` or `read`, `debugOn`, `debugAppend` | `infra/temp-store.ts`, `memoryTempStore` |
| `Git` | `run(repo, args)`, `installHook(repo, name, body)` | `infra/git.ts` |
| `Calendar` | `read(days)`, `sync(calendar, itemsJson)`, never throw | `infra/calendar-bridge.ts` |
| `Transcript` | `tail(path, bytes)`, `text(path)` | `infra/transcript.ts` |
| `UsageSnapshot` | `read()` | `infra/usage.ts` |
| `Pinger` | `play(category)` | `infra/pinger.ts` |
| `Config` | `layout`, `userName`, `blockedChars`, `node`, `modes`, `band`, `exampleBrand`, `defaultGuideline`, `personaNames`, `advisorName`, `flags`, `warning` | `infra/config.ts` |
| `SessionPort` | `read(id)`, `patch(id, owner, key, value)` over `SessionView` | `features/session/store.ts` |
| `EditSnapshot` | `before(path)` | `hosts/snapshot.ts` |
| `HostDeps` | `{ paths: Paths; snapshot: EditSnapshot }` for `hosts/codex.ts` and `hosts/pi.ts` | built in `hook.ts` |

`src/kernel/plugin.ts` (plugin contracts):

```ts
interface Ctx { config: Config; paths: Paths; clock: Clock; hash: Hash; log: Log }   // business-safe, no Fs / TempStore
interface Infra { fs: Fs; calendar: Calendar; load(file: string): Promise<unknown> }  // only for plugins.ts factories
interface HookInfra extends Infra { temp: TempStore; git: Git; transcript: Transcript; usage: UsageSnapshot }
type PluginFactory<T, I extends Infra = Infra> = (ctx: Ctx, io: I) => T;
interface ToolServer { tool(name: string, ...rest: unknown[]): unknown }               // SDK stays out of the kernel
interface ToolGroup { id: string; register(server: ToolServer): void | Promise<unknown> }
```

`HookInfra` is built by `hookInfra(ctx, io)` in `src/plugins.ts` (temp store, git, transcript, usage snapshot from `Config.flags.usageFile` or the default path). `Pinger` is not on either bag: `hook.ts` builds it for the `pings` mode.

Feature ports live with their consumer: `session/logic/ports.ts` (`ChildMarker`, `GateDeps`, `EndDeps`), `session/logic/begin.ts` (`BeginSources`: personas, skills, workspace tools, MCP servers, open handoffs, memory, preferences, identity, persona skills, plan, calendar, hook rules), `plan/logic/ports.ts` (`PlanStore`), `vault/logic/ports.ts` (`VaultTree`), `spawn/logic/ports.ts` (`Spawner`, `SpawnLogStore`, `SpawnStopStore`), `file-rules/logic.ts` (`SeenList`, `FileText`), `chess/logic.ts` (`ChessPort`), and the store types in each feature's `logic.ts` (`HandoffStore`, `ExperienceStore`, `AgencyStore`, `IdeaStore`, `ToolRegistry`, `WorkspaceReader`).

Plugin lists (`TOOL_GROUPS` and `HOOK_RULES` in `src/plugins.ts`, one line each, `// plugin:<id>`):

| List | Contract | Entries (order) | Removal effect |
|---|---|---|---|
| `TOOL_GROUPS` | `PluginFactory<ToolGroup>` | session, experience, handoff, plan, agency, ideas, spawn, chess, comfy, workspace, example-app | those tools vanish |
| `HOOK_RULES` | `PluginFactory<HookRule, HookInfra>` | see section 7 | that rule stops |
| modes | `ModeSpec` | `modes(modeContextOf(config))` in `features/modes/logic/specs.ts`: agency, creative, pennybacker | that trigger stops |

## 7. HookRule contract and HOOK_RULES order

`src/kernel/hook-rule.ts` (ADR 0004). Every handler is optional and takes only the event; ports are closed over by each rule factory in `src/plugins.ts`.

| Handler | Event | Combination |
|---|---|---|
| `onSessionStart(ev: HookEvent)` | SessionStart | first text wins |
| `onPrompt(ev: PromptEvent)` | UserPromptSubmit, beforeSubmitPrompt | texts joined in list order |
| `onPreTool(ev: ToolEvent)` | PreToolUse | first deny wins, later rules skipped |
| `onShell(ev: ShellEvent)` | Cursor beforeShellExecution | first deny wins |
| `onAllowed(ev: ToolEvent)` | after an allowed PreToolUse | all run |
| `onPostTool(ev: ToolEvent)` | PostToolUse, afterMCPExecution | all run, first text wins |
| `onStop(ev: HookEvent)` | Stop | all run, first block text wins |
| `onSubagentStop(ev: SubagentEvent)` | SubagentStop | all run |

Events: `HookEvent { session, payload }`. `PromptEvent.prompt` is the user's own text (`userText` in `kernel/prompt-text.ts` drops agent hand-backs, task notifications, system reminders, pasted and local-command blocks); `rawPrompt` holds the payload and no trigger may match it; `state()` reads the session state once per prompt. `ToolEvent { tool, input, cwd, path, after() }`: `after()` is lazy, computed once, Write / Edit only (Write content, or Edit applied to the current text). `ShellEvent { command, cwd }`, `SubagentEvent { agentType, transcript }`.

| # | Rule id | Feature | Handlers |
|---|---|---|---|
| 1 | `session-gate` | session | sessionStart: protocol; prompt: mark child (no text); preTool: tool gate; postTool: persona_select lock |
| 2 | `modes` | modes | prompt: first matching mode on / off; persona through the `switchPersona` port |
| 3 | `session-flow` | session | prompt: end protocol or protocol context; allowed: track written repo; postTool: session_end; stop: Stop gate |
| 4 | `process-guard` | process-guard | preTool (shell, code), shell |
| 5 | `file-rules` | file-rules | preTool (Read, Write, Edit) |
| 6 | `vault` | vault | preTool, shell; postTool: INDEX.md rebuild |
| 7 | `arch` | arch | prompt: architecture approval for this turn; preTool (Write, Edit): `status: approved` needs it (12d-1); Write of a new `package.json` under `GITHUB/` or `.agents/` needs `<dir>/AGENTS.md` with `profile:` (12d-2); Write / Edit of source in a `GITHUB/` repo without commits needs `<repo>/ARCHITECTURE.md` with `status: approved` (12d-3); a Write / Edit of `.ts` in a Profile B or C package is recorded and the next prompt gets that file's arch-check findings as a note (12d-4) (ADR 0013) |
| 8 | `generate-gate` | generate | prompt: "go generate" opens generation for this turn (never in a child); preTool: Krea, Blender, Adobe generative and ComfyUI generation tools denied outside it (ADR 0014) |
| 9 | `profile-lock` | profile-lock | prompt: unlock for this turn; preTool, shell: Protocol B |
| 10 | `advisor-budget` | advisor-budget | prompt: context size note |
| 11 | `content-band` | content-band | preTool, shell (content files by `contentPathPattern` in `kernel/layout.ts`: absolute path, either separator); prompt: "approve P03" opens master -> approved for those posts this turn (ADR 0014) |
| 12 | `spawn-budget` | spawn | preTool (Agent tools); subagentStop: spawn log |
| 13 | `config-warning` | session | prompt: note while `rheingold.config.json` is missing or broken (does not restore guards) |
| 14 | `touchbar` | touchbar | observe-only (ADR 0015): sessionStart / prompt / allowed tool / post-tool / notification / stop write the Touchbar Rheingold state record of the session (`~/.rheingold/touchbar/v1/sessions`), session end deletes it, stale records swept; a prompt starts the info bar when it is not running (never in a child); only runs with a host (hook.ts mode) |

The `arch` rule grows in slices (ADR 0013): 12d-1 to 12d-4 built. `session_begin` returns `hookRules` (id and description per rule, from `HOOK_RULES`) next to the older `hooks` text list.

## 8. Key flows

1. **MCP tool call.** `server.ts` builds `Ctx` and `Infra` once, calls each `TOOL_GROUPS` factory and `register(server)` in list order, then connects stdio. A call reaches the feature's `tools.ts` (zod schema), which runs business logic over the ports its factory received and returns `jsonResult`; failures come back as `isError` text results.
2. **Pre-tool hook.** Host -> `hook.ts <host>` reads the payload. Codex payloads go through `hosts/codex.ts` `fromCodex` (one payload per patched file), Pi through `hosts/pi.ts` `fromPi`, both with `HostDeps`; Claude and Cursor skip duplicate runs (`isDuplicateRun`). `hookEngine` (plugins.ts) builds the rules, `runHook` (`hosts/engine.ts`) builds one `ToolEvent`, runs `onPreTool` in order until the first deny, then `onAllowed` on allow; `hosts/reply.ts` writes the host format. For Codex the first deny across files wins.
3. **Prompt hook.** `runHook` computes `userText` once, then `onPrompt` in list order: session-gate (mark child), modes, session-flow, arch, generate-gate, profile-lock, advisor-budget, content-band (post approval), config-warning, touchbar (writes, no text); texts join in that order. Every event carries `host` from the hook.ts mode (ADR 0015); Notification / PermissionRequest go to `onNotification`, SessionEnd to `onSessionEnd`.
4. **Git stage.** `hook.ts git pre-commit|pre-push [repo]` calls `features/git-hooks` `preCommit` / `prePush` over `Git` and `Paths`; errors exit 1. `git install <repo...>` writes hooks with the node path from `Config`.
5. **Pings and pi-skills.** `hook.ts pings <host>` maps the event to a sound category (`features/pings`) and plays it through `Pinger`, silent for a spawned child. `hook.ts pi-skills` returns the session persona's skill folder (`createPiSkills`).

## 9. State and data

| Data | Owner (writer) | Storage | Readers |
|---|---|---|---|
| Session state | `features/session/store.ts` over `TempStore`; keys by `SESSION_OWNERS` (ADR 0007) | `<tmpdir>/rheingold-session/<id>.json`, flat JSON | rules through `SessionPort` |
| Metadata-first seen list | `file-rules` (`createSeenList`) | `<tmpdir>/rheingold-read/<session>.txt` | file-rules |
| Hook debug trace | `hook.ts` -> `hosts/reply.ts` `traceLine` (line) + `infra/trace.ts` (sink) | `<tmpdir>/rheingold-hook-debug` (flag), `rheingold-hook-debug.log` | - |
| plan.md generated blocks, calendar events | `plan` (`PlanStore`, `Calendar`) | `plan.md`, EventKit (`rheingold:<id>`) | session (`BeginSources.plan`) |
| Handoffs | `handoff/io.ts` | `.agents/handoff/<project>.md` | session (open handoffs) |
| Experience | `experience/io.ts` | `.agents/experience/entries/` | session_end gate (`NoteTimes`) |
| VAULT INDEX.md | `vault` (`VaultTree`) | `INDEX.md` per main folder | agents |
| Spawn log, spawn stop | `spawn/io.ts` | `Config.layout.spawnLog` / `spawnStop` | spawn |
| Git hook files | `infra/git.ts` for `git-hooks` | `<repo>/.git/hooks/pre-*` | git |
| Usage snapshot (read only) | Claude Code statusline | `~/.claude/usage-snapshot.json` or `RHEINGOLD_USAGE_FILE` | spawn-budget |
| Transcripts (read only) | the host | host JSONL files | advisor-budget, spawn-budget |
| Calendar bridge binary | `infra/calendar-bridge.ts` | `~/Library/Caches/rheingold/` | - |
| Config (read only) | `infra/config.ts` | workspace `rheingold.config.json` (outside the nested repo), neutral defaults otherwise | all through `Ctx.config` |

Session keys and owners: `persona`, `firstPrompt`, `touched`, `ending`, `stopBlocks`, `ended`, `child` -> session; `profileUnlocked` -> profile-lock; `archApproved`, `archTouched` -> arch; `generateApproved` -> generate; `approvedPosts` -> content-band; `mode`, `previousPersona` -> modes; `pendingSpawns` -> spawn. `patch` throws for a wrong owner; modes set the persona only through `switchPersona`, owned by session.

## 10. Error handling

- Rules return `Verdict` for a deny; a throw is a fault (for example `SessionPort.patch` with a wrong owner).
- Per-rule fail-open (ADR 0005): `runHook` guards every handler; a throw is reported through `Log` and counts as allow / no text, the other rules still run. `hookEngine` also skips a rule whose factory throws.
- `hook.ts` keeps an outer catch: any error before or around the engine is printed to stderr and the hook allows (`{}` for Cursor, empty otherwise), exit 0. Git stages are the exception: a check error exits 1 and blocks the commit or push.
- Config never throws: missing (in a workspace with `.agents/personas`) or broken config yields neutral defaults plus `Config.warning`, surfaced by the `config-warning` rule.
- MCP tools return errors as `isError` text results; `Calendar` methods never throw.

## 11. Testing

- Unit tests next to the code (`features/*/logic.test.ts`, `kernel/*.test.ts`, `infra/*.test.ts`, `hosts/engine.test.ts`), most of them on the in-memory fakes in `infra/fakes.ts`.
- `src/*.test.ts`: integration tests, including the composition smoke `src/server.test.ts` (tool list snapshot over stdio) and `src/hook.test.ts` (every argv mode). They call legacy signatures through the test kits in `src/testkit/` (test files without tests, not run on their own); the hook tests run on the workspace config fixture `src/testkit/config.test.ts`, not the live config (the server smoke starts `server.ts` on the real workspace root).
- `npm test` runs `src/*.test.ts` and `src/{features,kernel,infra,hosts}/**/*.test.ts` with `RHEINGOLD_NO_CALENDAR=1`.
- `npm run check:arch` runs arch-check on the package (must report 0 errors).
- Both run only at checkpoints with the user's go.

## 12. ADR index

| # | Title | Status |
|---|---|---|
| [0001](adr/0001-source-of-truth-and-one-way-sync.md) | Source of truth and one-way sync | accepted (the user 2026-11-29) |
| [0002](adr/0002-rollback-and-backup-for-the-pilot.md) | Rollback and backup for the pilot | accepted (the user 2026-11-29) |
| [0003](adr/0003-profile-b-layout.md) | Profile B layout | accepted (the user 2026-11-29) |
| [0004](adr/0004-ordered-hookrule-contract.md) | Ordered HookRule contract | accepted (the user 2026-11-29) |
| [0005](adr/0005-per-rule-fail-open.md) | Per-rule fail-open | accepted (the user 2026-11-29), behaviour change |
| [0006](adr/0006-personal-values-only-in-config.md) | Personal values only in config | accepted (the user 2026-11-29), content file format keys excepted |
| [0007](adr/0007-session-state-ownership.md) | Session state ownership | accepted (the user 2026-11-29) |
| [0008](adr/0008-profile-b-layer-allowances.md) | Profile B layer allowances | rejected |
| [0009](adr/0009-optional-integrations-as-plugins.md) | Optional integrations as plugins | accepted (the user 2026-11-29) |
| [0010](adr/0010-test-layout-and-safety-net.md) | Test layout and safety net | accepted (the user 2026-11-29) |
| [0011](adr/0011-strict-layering-through-ports.md) | Strict layering through ports | accepted (the user 2026-11-29) |
| [0012](adr/0012-arch-check-package.md) | arch-check package | accepted (the user 2026-11-29) |
| [0013](adr/0013-per-write-arch-rule.md) | Per-write arch rule | accepted (the user 2026-11-29) |
| [0014](adr/0014-generation-gate-band-approval-comfy.md) | Generation gate, band approval, ComfyUI plugin | accepted (the user 2026-11-29) |
| [0015](adr/0015-touchbar-state-writer.md) | Touchbar state writer (host on events, onNotification, onSessionEnd, touchbar rule) | approved (the user 2026-12-05) |
