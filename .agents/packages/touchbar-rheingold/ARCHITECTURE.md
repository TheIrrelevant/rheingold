---
type: architecture
description: Touchbar Rheingold - macOS menu bar app (Profile A-small, SwiftPM) that shows live AI agent state per host (Claude Code, Codex, Cursor, Pi) on the MacBook Pro Touch Bar, fed by a versioned state contract written by the rheingold touchbar hook rule.
profile: A
status: approved
owner: example-architect
last-updated: 2026-12-06
last-model: claude-opus-5-5 (example-architect, borrowed by example-engineer)
last-change: moved to .agents/packages/touchbar-rheingold (slice 1f.2)
depends: [../../../MEMORY.md, ../../../.agents/architecture/RULE.md, ../../../docs/architecture/ARCHITECTURE-TEMPLATE.md, adr/, ../../../Tools/touchbar-claude/TOOL.md, ../../../.agents/mcp/rheingold/ARCHITECTURE.md]
---

# Touchbar Rheingold Architecture

Status: **approved** by the user 2026-12-05. The repo is private. ADR 0006 and the rheingold half of ADR 0002 also need a rheingold ADR (0015) inside `.agents/mcp/rheingold/adr/` at slice 1d.

Name (the user, 2026-12-05): app **Touchbar Rheingold**, repo `TheIrrelevant/TouchbarRheingold` (private), checked out at `.agents/packages/touchbar-rheingold` since 1f.2 (ADR 0009). Suggested bundle id `com.kraftreich.TouchbarRheingold`, tray item id `com.kraftreich.TouchbarRheingold.tray`, executable `TouchbarRheingold`.

## 1. Problem and value

the user runs several AI agent sessions at once across Claude Code, Codex, Cursor and Pi on a MacBook Pro (MacBookPro17,1). He wants to see at a glance, without switching windows, which host is ready, working, waiting for him or done, and to jump to the one that needs him. A white Warbler "R" in the Control Strip opens a bar with one mascot per host; it saves context switches and missed permission prompts.

## 2. Profile, constraints, quality attributes

- **Profile A-small** (UI app, one package). Layers are SwiftPM targets, not folders, because SwiftPM enforces target dependencies at compile time (Swift has no arch-check parser yet). Under ~5k lines expected: one-page rule applies, no `contracts/` folders, no manifests.
- **Hard constraints**
  - macOS 26 on Apple silicon, Touch Bar hardware; only Command Line Tools are installed (no Xcode): `swift build`, Swift Testing (`Testing.framework` is present in CLT; XCTest is not).
  - Third-party items cannot enter the system Control Strip palette; the tray item needs the private DFRFoundation API (ADR 0003).
  - No font file ships (Warbler Testing licence, ADR 0005).
  - Process guard: no `pkill`, `killall`, `launchctl bootout/kill/remove/stop`, no `osascript` quit. Uninstall must work without them (section 11).
  - 200-line limit for source, test and script files; metadata header in the first 20 lines of every file; no network access.
  - rheingold hooks run only inside the workspace (MEMORY Hooks); outside sessions need a global entry (ADR 0006).
- **Quality attributes, ranked:** 1. Correct state (never show "ready" while a session waits for the user). 2. Low overhead (hook writes cheap, app idle CPU near zero). 3. Robustness to private API breakage (fail soft: menu bar still works). 4. Simplicity (small targets, no frameworks).
- **Skipped on purpose:** no plugin list until two implementations exist (mascots at 1e, host readers at Level 2); no DI container, no event bus; no network; no Xcode project; no sandbox / notarisation (personal, ad-hoc signed).

## 3. Context diagram

```mermaid
flowchart LR
  master[the user] -- tap / hold --> tb[Touch Bar]
  subgraph hosts[Agent hosts]
    cc[Claude Code] --- cx[Codex] --- cu[Cursor] --- pi[Pi]
  end
  hosts -- hook events --> rh["rheingold hook.ts, feature touchbar"]
  rh -- writes JSON per session --> dir[("~/.rheingold/touchbar/v1/sessions")]
  app["Touchbar Rheingold.app"] -- reads / watches --> dir
  app -- Level 2: reads --> logs[("host transcripts, rollouts, statusline JSON")]
  app -- private DFRFoundation --> tb
  app -- activates --> hostapps[Terminal / Cursor / Codex app]
```

## 4. Layer diagram

```mermaid
flowchart TB
  App[TouchbarRheingold - entry] --> UI[TouchbarUI - frontend]
  App --> Platform[TouchbarPlatform - external + infra]
  App --> Data[TouchbarData - data + infra]
  UI --> Core[TouchbarCore - business + shared]
  Data --> Core
  App --> Core
```

| Layer | SwiftPM target | May import |
|---|---|---|
| entry | `TouchbarRheingold` (executable) | all targets, AppKit; the only place that wires plugins and ports |
| frontend | `TouchbarUI` | `TouchbarCore`, AppKit, QuartzCore |
| business + shared | `TouchbarCore` | Foundation only (no AppKit, no IO besides `Data` decoding) |
| data + infra | `TouchbarData` | `TouchbarCore`, Foundation (file IO, dispatch sources) |
| external + infra | `TouchbarPlatform` | AppKit, ObjectiveC runtime, ServiceManagement; no other target |

Note: on macOS every target can `import AppKit` without declaring it, so `scripts/check.sh` greps imports per target (Core: Foundation only; Data: Foundation + Core). Target dependencies block cross-target imports at compile time.

## 5. Modules and boundaries

| Module | Target / folder | Responsibility | Public API (sketch) | Owns data |
|---|---|---|---|---|
| contract | Core `Contract/` | Decode a v1 session record, tolerant of unknown fields | `SessionRecord`, `HostId`, `Phase`, `ContractV1.decode(Data) -> SessionRecord?` | - |
| status | Core `Status/` | Derive per-host mascot state from records and time | `MascotState {ready, working, needsYou, done}`, `HostSummary`, `Snapshot`, `Aggregator.summarize(_ records:, now:, timing:) -> Snapshot` | - |
| bar policy | Core `Bar/` | Decide present / minimize from events | `BarEvent`, `BarCommand {present, minimize, none}`, `BarPolicy.decide(_:context:) -> BarCommand` | - |
| ports | Core `Ports/` | Consumer-owned interfaces | `SessionSource { load(); watch(onChange:) }`, `HostReader { host; details(for:) -> HostDetails? }` (Level 2, off-main, sync; ADR 0008), `Clock` | - |
| details | Core `Details/` | Level 2 value types and pure labels | `HostDetails`, `UsageWindow`, `ModelName.pretty` | - |
| glyph | Core `Glyph/` | R outline as data (move / line / curve list) and its decoder | `GlyphPath`, `GlyphPath.decode(Data) -> GlyphPath?` | - |
| session directory | Data `SessionDirectory.swift` | Read and watch `~/.rheingold/touchbar/v1/sessions` (DispatchSource on the folder + 2 s poll fallback) | implements `SessionSource` | reads only |
| host readers | Data `Readers/` (Level 2) | Model, context, usage per host: `TailFile`, `ClaudeReader`, `ClaudeUsageSnapshot` (L2a), `CodexReader`, `PiReader`, `CursorReader` (L2b; Cursor context from its state.vscdb by `json_extract`, read-only, ADR 0008 amendment 10) | implement `HostReader` | reads only, tail reads |
| private touch bar | Platform `PrivateTouchBar.swift` | The only file with `dlopen`, `dlsym`, `NSSelectorFromString` (ADR 0003) | `addTrayItem`, `setControlStripPresence`, `present(bar, trayId)`, `minimize(bar)`, `showCloseBox(Bool)`, `isAvailable` | - |
| system watchers | Platform `AppActivation.swift`, `ScreenshotWatcher.swift` | App switches (NSWorkspace), screenshot UI on screen (window owners only) | closures `onActivate`, `onScreenshot(Bool)` | - |
| bar UI | UI `Bar/` | Host slots, details panel (`DetailsView`), tap / long-press gestures | `BarController(snapshot:)`, `HostSlotView` | UI state only |
| tray | UI `Tray/` | White R view for the Control Strip: draws `Resources/r-glyph.json` when bundled, else a system-serif R (ADR 0005) | `RTrayView` | - |
| mascots | UI `Mascots/` | One pixel mascot per host, four states each | `Mascot { host; draw(state:t:in:rect:) }` | - |
| menu | UI `Menu/` | Menu bar item: Keep on Touch Bar, Pop up on change, Show, Hide, Quit | `StatusMenu` | UserDefaults keys |
| app | entry `main.swift`, `AppDelegate.swift`, `BarCoordinator.swift`, `Lifecycle.swift`, `Plugins.swift`, `DetailsLoader.swift` (serial queue, cache, debounce) | Composition root, redraw timer only while an animated state is visible, `--quit` flag, pid file, idle quit (ADR 0007), `--self-test` | - | - |

## 6. Dependency graph

```mermaid
flowchart LR
  TouchbarRheingold --> TouchbarUI
  TouchbarRheingold --> TouchbarData
  TouchbarRheingold --> TouchbarPlatform
  TouchbarRheingold --> TouchbarCore
  TouchbarUI --> TouchbarCore
  TouchbarData --> TouchbarCore
```

Acyclic. Platform depends on nothing of ours: the entry passes the `NSTouchBar` and tray item into it and hands the UI plain closures (`present`, `minimize`), so the UI never sees the private API.

## 7. Folder tree (future repo)

```
.agents/packages/touchbar-rheingold/   (nested private repo, ADR 0009)
  AGENTS.md                 profile: A, layer map, test command
  ARCHITECTURE.md           this file, approved
  CHANGELOG.md
  README.md
  THIRD-PARTY-NOTICES.md    only if upstream MIT code is copied (section 12)
  Package.swift             5 targets + 2 test targets, macOS 13+
  adr/0001-...md .. 0006-...md
  contract/v1/              vendored copy of the rheingold contract: README.md + fixtures/*.json
  Resources/Info.plist      LSUIElement, bundle id
  Resources/r-glyph.json    Warbler R outline, generated once by extract-glyph.swift, committed (ADR 0005)
  Sources/
    TouchbarCore/{Contract,Status,Bar,Ports,Glyph,Mascot,Details}/
    TouchbarData/{SessionDirectory.swift, DirectoryWatcher.swift, Readers/}
    TouchbarPlatform/{PrivateTouchBar.swift, AppActivation.swift, ScreenshotWatcher.swift, AppFocus.swift}
    TouchbarUI/{Bar,Tray,Mascots,Menu}/
    TouchbarRheingold/{main.swift, AppDelegate.swift, Plugins.swift, DetailsLoader.swift}
  Tests/
    TouchbarCoreTests/      Swift Testing: contract fixtures, Aggregator, BarPolicy
    TouchbarDataTests/      temp-dir SessionDirectory over the vendored fixtures, reader fixtures (Fixtures/{claude,codex,pi}/, hand-written)
  scripts/
    bundle.sh               swift build -c release -> build/Touchbar Rheingold.app, Info.plist, codesign -s -
    check.sh                200 lines, metadata header, per-target import allowlist, private API grep, contract diff
    extract-glyph.swift     dev only: Warbler R outline -> Resources/r-glyph.json (bundle.sh copies it when present)
```

File naming: one type per file, PascalCase Swift files, metadata header as a `//` comment block (`---metadata---`, `@description`, `@layer`, `@depends`, last-updated, last-model, last-change).

## 8. Contracts and plugin points

| Contract / port | Defined in (consumer) | Implemented by | Contract test |
|---|---|---|---|
| State contract v1 (files) | rheingold `features/touchbar` (writer owns, ADR 0002) | rheingold writer; read by `ContractV1` | shared fixtures `contract/v1/fixtures/*.json`: rheingold test writes and compares, Swift test decodes; `check.sh` diffs the vendored copy against the rheingold one when the workspace is present |
| `SessionSource` | Core | `SessionDirectory`, fake in tests | fixture suite |
| `HostReader` (Level 2) | Core | Claude (L2a), Codex, Pi (L2b); Cursor limited, no reader | hand-written fixture logs per host |
| system modal bar | entry closures | `PrivateTouchBar` | manual smoke (private API, not unit-testable) |

| Plugin list | File | Contract | Entries | Removal effect |
|---|---|---|---|---|
| `MASCOTS` (from 1e) | `Plugins.swift` | `Mascot` | claude, codex, cursor, pi `// plugin:<id>` | that host falls back to the generic mascot |
| `HOST_READERS` (Level 2) | `Plugins.swift` | `HostReader` | claude, codex, pi (from L2b); cursor only when a local source exists | long-press shows the Level 1 details for that host |

Before 1e there is one mascot and no list (earn-it rule).

## 9. State and data: the state contract v1

Single writer: the rheingold `touchbar` feature (workspace rule and global mode run the same code, one per session, ADR 0006). Single reader family: this app (and later anything else, read-only).

- **Location:** `~/.rheingold/touchbar/v1/sessions/<host>.<session>.json` (Config / env `RHEINGOLD_TOUCHBAR_DIR` overrides the base; precedent `~/.rheingold/pings`). Host-neutral, outside `~/.claude`, outside the workspace and every repo.
- **File name:** `<host>` in `claude|codex|cursor|pi`; `<session>` = session id reduced to `[A-Za-z0-9_-]`, max 96 chars (Pi ids already carry `pi-`). One file per session.
- **Write:** whole file, JSON, UTF-8, atomic (`<name>.tmp` + rename). Read previous record first to keep `turnStartedAt` and `phaseSince`.
- **Versioning:** folder `v1` plus field `"v": 1`. Inside v1 only additive optional fields; readers ignore unknown fields and unknown `phase` values (treated as `idle`). A breaking change writes `v2/` beside `v1/` for one release, then `v1/` is removed.
- **Timestamps:** integer epoch milliseconds. The writer stores facts (phase and times), never derived mascot states; done / ready decay is computed by the reader.

| Field | Type | Req. | Meaning |
|---|---|---|---|
| `v` | int | yes | contract version, `1` |
| `host` | string | yes | `claude`, `codex`, `cursor`, `pi` (from the hook mode, not guessed from the payload) |
| `session` | string | yes | raw session id from the payload |
| `cwd` | string | yes | absolute working directory of the last event |
| `phase` | string | yes | `idle` (session start), `working`, `waiting` (permission asked), `stopped` (turn ended) |
| `phaseSince` | int ms | yes | when the current phase began (unchanged on repeated same-phase events) |
| `turnStartedAt` | int ms or null | yes | start of the current / last turn (prompt submit) |
| `updatedAt` | int ms | yes | last event of any kind (heartbeat for staleness) |
| `tool` | string or null | no | last allowed tool name while working |
| `child` | bool | no | spawned child (`RHEINGOLD_CHILD`): never drives "needs you", never focus |
| `inWorkspace` | bool | no | written by the workspace rule (true) or the global mode (false) |
| `origin` | object | no | `{ "bundleId": string?, "pids": int[] }`, first event only, for tap-to-jump |
| `transcript` | string | no | transcript / rollout path when the payload has one (Level 2 seam) |

Writer transitions:

| Event (Claude name; Cursor / Codex / Pi via host rewrite) | Phase written | Other fields |
|---|---|---|
| SessionStart (only where already wired: Cursor) | `idle` | sweep stale files (below) |
| UserPromptSubmit | `working` | `turnStartedAt = now`, `tool = null`; creates the record if absent (and sweeps) |
| PreToolUse, allowed (`onAllowed`) | `working` | `tool`; also clears `waiting` |
| PostToolUse | `working` | clears `waiting` after an approval (only for tools the host's PostToolUse matcher covers, see matrix) |
| Notification `permission_prompt` / Codex PermissionRequest | `waiting` | - |
| Stop | `stopped` | - |
| SessionEnd | file deleted | - |

- **Writer guard:** no write when the session id is missing (engine fallback `unknown`) or the run is a duplicate Claude-format run from Cursor / Codex (`isDuplicateRun`).
- **Stale cleanup owner: the writer.** When it creates a record (and at most once per hour otherwise, marker file `v1/.swept`) it deletes records with `updatedAt` older than 12 h. The app never deletes; it only ignores what is stale.
- **Reader rules (Core, pure, tested):** record older than 12 h is ignored; `working` without update for 20 min counts as `ready`; `stopped` shows `done` from 2 s after `phaseSince` until 60 s, then `ready` (the 2 s only reduces the flash when rheingold's session-flow rule blocks a Stop; a blocked Stop can still show a short `done` until the next tool event); `idle` is `ready`; `waiting` stays `needsYou` until the next record change.

### Host coverage matrix (Level 1)

| State | Claude Code | Codex | Cursor | Pi |
|---|---|---|---|---|
| first seen | first prompt creates the record | first prompt | sessionStart (exists) | first prompt (no start event forwarded) |
| working | UserPromptSubmit, PreToolUse | UserPromptSubmit, PreToolUse | beforeSubmitPrompt, preToolUse | before_agent_start, tool_call |
| needs you | Notification `permission_prompt` (add) | PermissionRequest (add) | **open**: no permission hook known | assumed n/a (Pi shows no permission prompts today; unverified) |
| leave needs you | next PreToolUse; PostToolUse only for `Write, Edit, NotebookEdit, Bash` and two MCP tools (current matcher) | PostToolUse (all tools) | next preToolUse | n/a |
| done | Stop | Stop | stop | agent_before_settle |
| end | SessionEnd (add) | SessionEnd (add) | sessionEnd (add) | **open**: stale sweep only unless the extension forwards shutdown |

- **No SessionStart for Claude and Codex project configs:** the session-gate rule answers `onSessionStart` with the protocol text (first text wins), so wiring SessionStart would change rheingold behaviour. The record starts at the first prompt instead (a fresh, never-prompted session is simply not shown).
- **Leaving needs you after an approval:** with the current Claude / Cursor PostToolUse matchers, an approved Read, WebFetch, MCP or Agent call keeps the slot on `needsYou` until the next tool call or Stop (seconds in practice). Recommended: accept the lag in 1d; widen the matcher to `*` only if it shows in use (then every rule's `onPostTool` runs per tool, a cost for the whole engine).
- **Engine additions (slice 1d, additive, rheingold ADR 0015):** `host` on `HookEvent` (from the `hook.ts` mode; Codex and Pi payloads are rewritten to Claude shape, so the host cannot be guessed from the payload), handlers `onNotification` and `onSessionEnd`, and the missing events in the four host configs. The rule sits last in `HOOK_RULES` and is observe-only (returns no text, no verdict); it uses `onAllowed` rather than `onPreTool` because a denied tool skips later `onPreTool` handlers.

## 10. Key flows

1. **Tap R.** Touch on `RTrayView` -> entry calls `PrivateTouchBar.present(bar, trayId)` -> bar shows host slots for the current `Snapshot`.
2. **App switch (1b).** `AppActivation.onActivate(bundleId)` -> `BarPolicy.decide(.appActivated, ctx)` -> `present` when Keep on Touch Bar is on and no screenshot UI is up; executed after a short delay (about 150 ms, tuned in 1b) so the newly frontmost app has installed its own bar first.
3. **State change.** Hook writes `claude.<sid>.json` -> DispatchSource fires -> `SessionDirectory.load()` -> `Aggregator.summarize` -> snapshot differs -> UI redraws; `BarPolicy` returns `present` if Keep or Pop-up-on-change is on.
4. **Needs you.** Notification `permission_prompt` -> `phase: waiting` -> host slot shows the needs-you mascot and the session's folder name; tap the slot -> activate the app of the focus session (`origin.bundleId`, else the first live pid's GUI ancestor).
5. **Screenshot.** `ScreenshotWatcher` sees screencapture windows -> `minimize`; when gone -> `present` again if Keep is on. fn still shows the F-keys (system behaviour of the system modal bar; verified in 1b).

### Bar layout with several sessions

- One slot per host that has at least one non-stale record, in fixed order Claude Code, Codex, Cursor, Pi (no reordering, so muscle memory works). Hosts without records are not drawn.
- Slot state = most urgent of that host's sessions: needsYou > working > done > ready. Focus session of a slot = the most recent record in that most urgent group (children excluded).
- Slot content: mascot (30 pt), count badge when the host has more than one live session (`x3`), and one line: folder name of the focus session's `cwd` plus state text (`ExampleApp - needs you`).
- One active host: the slot widens and adds the tool label and turn duration (`Editing files - 2m 10s`).
- Overflow: slots share the width equally; when text does not fit, drop in this order: tool label, folder name (state text stays); at four hosts a slot is mascot + badge + state word only.
- Tap slot: jump to the focus session's app. Long-press slot: `DetailsView` of the focus session (model, effort, context, limit windows, stale marker; Level 1 details when a host has none); the one-host wide slot may append `ctx NN%`, dropped first on overflow (ADR 0008). Tap R again or the menu: hide.
- No record at all: the bar shows the R and "No agent sessions".

## 11. Build, start, quit (ADR 0004, ADR 0007)

- **Build:** SwiftPM (`swift build -c release`). `scripts/bundle.sh` first asks a running copy to quit (`--quit`), then assembles `build/Touchbar Rheingold.app` (binary, `Resources/Info.plist` with `LSUIElement`) and ad-hoc signs it.
- **No install (ADR 0007, the user 2026-12-05):** not an application install, no `~/Applications`, no login item. It is an info bar that shows while agents work. The bundle stays in `build/` until slice 1f moves it into the rheingold package.
- **Start:** the rheingold `touchbar` feature (slice 1d) runs `open -g <bundle>` on UserPromptSubmit when `~/.rheingold/touchbar/app.pid` names no live process; never in spawned children. Until 1d the user starts it by hand.
- **Idle quit:** with no live session for 10 minutes the app removes its tray item, deletes its pid file and terminates itself.
- **Quit on request:** `TouchbarRheingold --quit` posts the distributed notification `com.kraftreich.TouchbarRheingold.quit`; the running instance terminates itself. No kill of any PID, no launchctl.
- **Remove:** delete the bundle and `~/.rheingold/touchbar`. Hooks are removed on the rheingold side (delete the `// plugin:touchbar` line).
- **Coexistence with upstream:** both apps claim the system modal bar and the Control Strip. the user quits upstream from its menu and deletes its LaunchAgent plist (`~/Library/LaunchAgents/com.touchbarclaude.app.plist`) so it does not start at login; since 1d its global hooks are no longer read (the legacy source is gone) and the user may remove them; after L2a the app reads nothing under `~/.claude/claudebar/`; the user removes the upstream status line call; the usage snapshot line (spawn budget) stays.

## 12. Cross-cutting

- **Errors:** no throws across targets; adapters return nil / empty and log. If `PrivateTouchBar.isAvailable` is false, the app runs menu-bar-only and says so in the menu.
- **Logging:** `os.Logger` subsystem `com.kraftreich.TouchbarRheingold`, used only in entry, Data, Platform; Core is pure.
- **Security / privacy:** no network, no window titles or contents (screenshot check reads window owner names only, no Screen Recording permission), records hold paths and ids only, never prompt text; host logs are read only on long-press or a record change (never on the redraw timer), tail reads, and only ids and numbers are kept (ADR 0008).
- **Energy:** redraw timer runs only while an animated mascot is on the bar; otherwise redraw on snapshot change.
- **MIT watch list (upstream nokzon/touchbar-claude, Janelle Tan):** the private API call shapes (dlsym + `unsafeBitCast` signatures of the five DFR calls), screenshot window detection, the parent-pid walk to find the GUI app, and the hook state transition logic. We write our own; a file that ends up with verbatim upstream code keeps the MIT notice in its header and is listed in `THIRD-PARTY-NOTICES.md`. Mascot art and spinner words are not reused.

## 13. Decisions (ADR index)

| # | Title | Status | Date |
|---|---|---|---|
| 0001 | New app from scratch, not a fork | approved | 2026-12-05 |
| 0002 | State contract v1 and its location | approved | 2026-12-05 |
| 0003 | Private DFRFoundation API in one adapter | approved | 2026-12-05 |
| 0004 | Build tool: SwiftPM plus bundle script | approved | 2026-12-05 |
| 0005 | Warbler R as an embedded vector path | approved | 2026-12-05 |
| 0006 | Global vs workspace hooks | approved | 2026-12-05 |
| 0007 | No install: rheingold starts the info bar | approved | 2026-12-05 |
| 0008 | Level 2 host readers | approved | 2026-12-06 |
| 0009 | Public package in rheingold (move to `.agents/packages/touchbar-rheingold`) | approved | 2026-12-06 |

## 14. Enforcement and tests

- `scripts/check.sh` (run at the 30 / 60 / 90 % checkpoints and before release): line limit 200 in `Sources`, `Tests`, `scripts`; metadata header in the first 20 lines; import allowlist per target; `dlopen|dlsym|NSSelectorFromString|DFR` only in `PrivateTouchBar.swift`; contract fixture diff.
- **Unit (Swift Testing, no AppKit):** contract decoding of every fixture (incl. unknown fields and phases), Aggregator (priority, focus, children, decay windows, staleness, multi-host), BarPolicy (keep on/off, screenshot, user hide, app activation).
- **Contract:** the same fixtures in rheingold `features/touchbar` (writer output equals fixture).
- **Data:** `SessionDirectory` against a temp dir (atomic rename, partial files ignored).
- **Composition smoke:** `TouchbarRheingold --self-test` builds the snapshot from a fixture dir and exits 0 without touching the Touch Bar.
- **Manual journeys (E2E, Profile A):** (1) tap R opens the bar, (2) app switch keeps the bar, (3) Claude permission prompt turns its slot to needs you and tap jumps to the terminal.
- Tests are written with each slice; running them follows USER-PREFERENCES (the user or the end of a slice).

## 15. Delivery plan (slices, each one approved step and one commit)

| Slice | Scope | Done when |
|---|---|---|
| 1a | This design | the user approves; files move to the repo with `status: approved` |
| 1b.1 | Repo skeleton (Package.swift, 5 targets, `bundle.sh`, `check.sh`, AGENTS.md, CHANGELOG) + `PrivateTouchBar` + system modal bar with Show / Hide / Quit menu; state from `LegacyClaudebarSource` (Claude only, one generic mascot); tray item = a plain system-font "R" placeholder in `RTrayView` (the tray id is needed for `present`) | our bar shows Claude state; upstream stopped by the user |
| 1b.2 | Keep on Touch Bar + re-present on every app activation (`AppActivation`, `BarPolicy`) + screenshot step-aside | journey 2 passes; checkpoint 30 % |
| 1b.3 | No install (ADR 0007): `--quit` by distributed notification, pid file, idle quit after 10 min | `--quit` and idle quit end the app cleanly; rebuild replaces a running copy |
| 1c | White Warbler R: `extract-glyph.swift` once, `Resources/r-glyph.json`, `GlyphPath` decoder, `RTrayView` draws it (placeholder R stays as fallback) | Warbler R visible in the Control Strip, tap opens the bar |
| 1d | rheingold side: feature `touchbar` (writer, sweep, fixtures, start the bundle with `open -g` per ADR 0007), engine additions (`host`, `onNotification`, `onSessionEnd`), host config events, rheingold ADR 0015; app: `SessionDirectory` replaces the legacy source (legacy file deleted); global mode deferred (ADR 0006), discussed with the user after 1d works | all four hosts appear per matrix; journey 3 passes; checkpoint 60 % |
| 1e | One mascot per host (`MASCOTS` list, art direction by Lion), multi-session slots, count badge, tap-to-jump | four hosts side by side; checkpoint 90 % |
| L2a | `HostReader` + `HostDetails`, Claude reader (transcript tail + `usage-snapshot.json`, tokens without a window: ADR 0008 option 4a), `DetailsLoader`, long-press details | Claude details show and nothing under `~/.claude/claudebar/` is read |
| L2b | Codex reader (rollout `turn_context` + `token_count`), Pi reader (session file + `models-store.json`), `HOST_READERS`, removal test; Cursor limited | details per host; release checkpoint |

## 16. Risks and open questions

| Item | Owner | Decide by |
|---|---|---|
| Global hooks outside the workspace (ADR 0006): changes the MEMORY rule "pings is the only path outside the workspace" | the user | before 1d |
| Warbler R licence: Testing licence allows outlines but "0 apps, for testing purposes only"; repo visibility (private vs public) and whether the glyph file is committed (ADR 0005) | the user | before 1c |
| Cursor "needs you" and Pi session end have no known hook event | Example Engineer (research in 1d) | 1d |
| Re-present delay after app activation; flicker if too short, visible gap if too long | Example Engineer | 1b |
| Private API can break with a macOS update | the architect (fail-soft design) | ongoing |
| Global mode spawns node on every tool event outside the workspace (about 60-100 ms each) | the user | before 1d |
| Blocked Stop (session-flow rule) can flash `done` briefly; the 2 s reader window only reduces it | Example Engineer (tune in 1d) | 1d |
| Approved Read / WebFetch / MCP / Agent calls keep `needsYou` until the next tool event (narrow PostToolUse matcher) | the user (accept or widen) | 1d |
| Host log formats change without notice (fixtures fail first, readers return nil fields) | Example Engineer | ongoing |
| Claude window size: tokens only now (4a); 4b workspace statusLine sink or 4e global sink later, each needs a rheingold ADR 0015 amendment | the user | when wanted |
| Codex / Cursor `transcript_path` and `model` in hook payloads, project `statusLine` precedence: unverified | Example Engineer | L2b (4b) |

Growth path (not built now): a fifth host is one writer host id, one mascot line and one reader line; a second consumer of the contract (widget, status line) reads the same folder without changes.

### the user's answers (2026-12-05)

- Global hooks: workspace rule only in 1d; the global mode is discussed after 1d works (needs a MEMORY rule change then).
- Warbler R: the repo is private and Kraftreich-licensed (no modification or commercial licence granted), so `Resources/r-glyph.json` is committed.
- Removing the upstream install needs a broad kill: the user runs it with `!`.
- Cursor "needs you" and Pi session end: not shown until an event exists.
- The brief "needs you" lag after an approval is accepted; PostToolUse matchers stay narrow.
- Plan item 15 updated to contract v1.
- After the app is finished it moves as a package into the public rheingold MCP (own ADR then; the glyph file does not ship in the public package, the system-R fallback does).

## 17. Change log of this document

- 2026-12-05: draft created by the architect (plan item 15 / 1a).
- 2026-12-05: approved by the user; answers to section 16 recorded.
- 2026-12-05: ADR 0007 approved (no install, rheingold starts the info bar, idle quit); section 11 rewritten.
- 2026-12-06: ADR 0008 approved by the user (Level 2 host readers, option 4a); sections 5, 7, 8, 10-13, 15, 16 updated.
- 2026-12-06: ADR 0009 approved (public package, slices 1f.0-1f.6).
- 2026-12-06: moved to `.agents/packages/touchbar-rheingold` (1f.2); relative paths updated.
- 2026-12-06: ADR 0008 amendment 10 approved (Cursor context from state.vscdb, SQLite3 allowed in Data); section 5.

Confidence: MEDIUM - the app structure, contract and slices are solid; the private API behaviour on macOS 26 (re-present on app switch, fn keys; both passed in 1b.2) and the missing Cursor / Pi events are only verifiable in 1b and 1d.
