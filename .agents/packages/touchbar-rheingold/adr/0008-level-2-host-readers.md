---
type: adr
description: Level 2 of Touchbar Rheingold - a HostReader port in Core and one tail-reading reader per host in Data Readers/ that show model, context use and usage limits on long-press; Claude first (L2a, no plugin list), then Codex and Pi (L2b, HOST_READERS); no new global writer, no contract v1 change.
status: approved
date: 2026-12-06
owner: example-architect
last-updated: 2026-12-06
last-model: claude-opus-5-5 (example-architect, borrowed by example-engineer)
last-change: amendment 10 (Cursor context from state.vscdb, approved by the user)
depends: [../ARCHITECTURE.md, 0002-state-contract-v1.md, 0006-global-vs-workspace-hooks.md, 0007-no-install-started-by-rheingold.md, ../../../../.agents/mcp/rheingold/adr/0015-touchbar-state-writer.md, ../../../../Tools/touchbar-claude/TOOL.md]
---

# 0008. Level 2: host readers for model, context and usage

## Context

ARCHITECTURE.md plans Level 2 as a `HostReader` port (Core) with readers in Data `Readers/`, shown on long-press of a host slot (section 10), in two slices: L2a (Claude reader, "statusline sink to `~/.rheingold/touchbar/v1/status/`", upstream statusline chain removed) and L2b (Codex, Pi, Cursor). Section 2 says: no plugin list until two implementations exist.

Facts found on 2026-12-06 (structure only: key names, event types, numeric fields; no message text was read):

- The rheingold writer (rheingold ADR 0015) fills the record field `transcript` from the hook payload `transcript_path`. Live Claude records carry it (`~/.claude/projects/...jsonl`). The Pi extension sends only `session_id` (`pi-<id>`) and `cwd`, so Pi records have no `transcript`. Codex and Cursor records did not exist at the time of the check: whether their payloads carry `transcript_path` is unverified.
- The user's own Claude status line script writes `~/.claude/usage-snapshot.json` (`{at, rate_limits.five_hour|seven_day.{used_percentage, resets_at}}`, epoch seconds); the rheingold spawn budget depends on it, so it stays. Another line pipes the statusline JSON to upstream `~/.claude/claudebar/claudebar-statusline.sh`, which stores it per session in `~/.claude/claudebar/status/<sid>.json` (this is where upstream gets `context_window.context_window_size` and `cost.total_cost_usd`).
- The Claude transcript carries model, effort and per-request usage, but **no context window size**: the model id has no `[1m]` marker while the statusline reported 1,000,000 for the same session. Upstream's fallback guess (200k unless usage is higher) would show `/200k` for a 1M session.
- Adding a writer to the global statusline or global settings runs outside the workspace; MEMORY.md reserves that for the pings package (same gate as ADR 0006).

## Decision

### 1. Port and value type (Core, pure)

```swift
// Core Ports/HostReader.swift (consumer-owned, as approved in section 5)
public protocol HostReader: AnyObject {
    var host: HostId { get }
    /// May do file IO; called only off the main queue by the entry's DetailsLoader. nil = nothing known.
    func details(for record: SessionRecord) -> HostDetails?
}

// Core Details/HostDetails.swift
public struct HostDetails: Equatable, Sendable {
    public var model: String?          // raw id, prettified in Core (e.g. "Opus 5.5")
    public var effort: String?         // "medium", "high", ... when the host records it
    public var contextUsed: Int?       // tokens in the window on the latest main-thread request
    public var contextWindow: Int?     // nil = unknown: UI shows tokens without a denominator
    public var limits: [UsageWindow]   // empty = host has none or none is known
    public var limitsAt: Int64?        // epoch ms of the limits source (freshness)
    public var readAt: Int64           // epoch ms
}
public struct UsageWindow: Equatable, Sendable {
    public var minutes: Int            // 300 -> "5h", 10080 -> "7d", 43200 -> "30d"; label is pure Core logic
    public var usedPercent: Double
    public var resetsAt: Int64?        // epoch ms (sources give seconds; readers convert at the edge)
}
```

- Limits are a **list of windows**, not `fiveHour` / `weekly` fields: Codex reports `primary` / `secondary` with their own `window_minutes` (a free plan showed one 30-day window, `secondary` null), Pi reports none.
- Cumulative values (session output tokens, cost) are left out: tail reads cannot produce them correctly, and Claude writes several assistant lines per response with repeated usage.
- Core gets the pure helpers: `UsageWindow.label`, `HostDetails.contextPercent` (nil when the window is unknown), `ModelName.pretty(_:)`. Unit-tested without IO.

### 2. Per-host sources

| Host | Locate from `SessionRecord` | Model / effort | Context used | Window | Limits (5h, weekly) | Limited |
|---|---|---|---|---|---|---|
| Claude | `record.transcript` (live) | last `type=="assistant"` line with `isSidechain != true`: `.message.model`, top-level `.effort` | same line `.message.usage`: `input_tokens + cache_read_input_tokens + cache_creation_input_tokens` (disjoint; matched the statusline value) | not in the transcript (see 4) | `~/.claude/usage-snapshot.json`: `rate_limits.five_hour` / `seven_day` `.used_percentage`, `.resets_at` (s); `at` (s) for freshness; account-wide | window size, cost, model-scoped weekly limits (the statusline fetches those over the network; the app has no network) |
| Codex | `record.transcript` if the payload has `transcript_path` (unverified); else file name `rollout-*-<session>.jsonl` under `~/.codex/sessions/YYYY/MM/DD/`, scanning only the day folders of `turnStartedAt` / `updatedAt` and the day before (names only); path cached | last `type=="turn_context"`: `.payload.model`, `.payload.effort` | last `type=="event_msg"` with `payload.type=="token_count"`: `.payload.info.last_token_usage.total_tokens` (`cached_input_tokens` is a subset of `input_tokens`: never add it) | same event `.payload.info.model_context_window` | same event `.payload.rate_limits.primary` / `.secondary`: `used_percent`, `window_minutes`, `resets_at` (s); `secondary` may be null | nothing essential; plan type ignored |
| Pi | no `transcript`: folder `~/.pi/agent/sessions/--<cwd with "/" as "-">--/`, file `*_<id>.jsonl` where `id` = session without `pi-` (file suffix equals the `session` header id in every checked file); fallback: the same glob over all folders (3 today) | last `type=="message"` with `.message.role=="assistant"`: `.message.model`, `.message.provider`, `.message.thinkingLevel` | same line `.message.usage.totalTokens` (disjointness of `input` / `cacheRead` / `cacheWrite` to be confirmed with a hand-written fixture in L2b) | `~/.pi/agent/models-store.json`: `<provider>.models[]` with `id == model` -> `.contextWindow`; cached by mtime | none (OpenRouter free models) | limits |
| Cursor | `~/.cursor/projects/<cwd slug>/agent-transcripts/<conversation_id>/*.jsonl` holds only `role` and `message.content`: no model, no usage | not in transcripts; `~/.cursor/ai-tracking/ai-code-tracking.db` has a `model` column per conversation, but reading it needs `import SQLite3` (breaks the Data allowlist) and the same database holds conversation titles and summaries: rejected | none | none | none | **limited**: everything; long-press shows the Level 1 details (folder, phase, since) |

Read cost per refresh: Claude one tail read of the transcript (new bytes only after the first read) plus one small JSON file; Codex one tail read (token_count events are per turn, small); Pi one tail read plus `models-store.json` once per mtime; Cursor nothing.

### 3. Read rules

- **Tail only.** Each reader keeps a per-path cache `{offset, size, mtime, last parsed values, partial last line}` (upstream's incremental pattern). First read: the last 256 KB, the first partial line dropped; if no qualifying line is found, grow to 1 MB, then 4 MB, then give up (fields nil). Later reads: only bytes after `offset`. File shorter than `offset`: reset (rewritten). Single lines up to about 80 KB were seen, so 256 KB is the floor.
- **Triggers.** (a) Long-press on a slot: show the cached details at once, refresh in the background, update the view when done. (b) A change of the focus session's `updatedAt` (from the session directory snapshot) while the details view or the compact line is visible: refresh, debounced to at most once per 5 s per session. Before any read the loader compares the source file's size and mtime with the cache and skips the read when both are unchanged.
- **Never** from the 15 fps redraw, the 1 s tick or the 2 s directory poll by themselves; those only re-render cached `HostDetails`.
- **Threading.** `DetailsLoader` (entry) owns one serial utility queue; readers run on it, results are published on main. Readers are not thread-safe on their own; the queue is the guard.
- **Validation at the edge.** Readers parse with `JSONSerialization` on the specific numeric / string paths above, ignore unknown lines and types, and never keep or log message content. Fixtures are hand-written (`Tests/TouchbarDataTests/Fixtures/<host>/*.jsonl`), never copied from real files.

### 4. Claude context window: no new writer in L2a

L2a shows Claude context as tokens only (`150k ctx`); the percentage and `/1M` appear only when a window size is known. This needs no global writer, no rheingold change and no contract change. If the user wants the exact window (and cost) later, the preferred option is 4b below, as its own approved step.

Options for the window size (decision for the user, not blocking L2a):

- **4a. Tokens without a denominator (chosen for L2a).** Zero writers. Loss: no percent for Claude.
- **4b. Workspace statusLine sink.** The project `.claude/settings.json` gets a `statusLine` (today only the user settings have one) that runs a small rheingold-owned script: it writes a whitelisted per-session sink `~/.rheingold/touchbar/v1/status/claude.<session>.json` (`v`, `session`, `at`, `contextWindow`, `usedPercent`, `costUsd`; nothing else from the JSON), then pipes its stdin to `~/.claude/statusline.sh` and prints that output, so the user's status line and its usage snapshot keep working. Inside the workspace, so no MEMORY rule change. Costs: a new file family in contract v1 (additive folder) and a new rheingold writer, so **rheingold ADR 0015 needs an amendment**; one extra process per statusline refresh (a shell + one `jq` call is a few ms; `hook.ts` would add 60-100 ms, so not node); covers only workspace sessions (same as the records today). Unverified: that a project `statusLine` replaces the user one (Claude Code settings precedence); check in the slice before relying on it, because if it does not chain, line 8 would stop for workspace sessions.
- **4c. Widen the snapshot line** to also store `context_window_size`. A global file edit (the user's), and the snapshot is one account-wide file, so with two Claude sessions the last writer wins. Rejected.
- **4d. Model table in Core** (known 1M ids). The real window depends on plan and settings, not only the id; the table rots. Rejected.
- **4e. Global statusline sink** (the original L2a text). A new global writer: needs the user's go and the MEMORY rule change (same gate as ADR 0006). Only worth it together with the ADR 0006 global mode.

### 5. Where details show

- **Long-press a slot:** a details view replaces the bar content (tap or 8 s closes): model and effort; context `150k / 1M (15%)` or `150k`; one item per limit window `5h 12% 2h10m`, `7d 40% Thu`; a stale marker when `limitsAt` is older than 15 min. With no details (Cursor, nil): Level 1 details (folder, phase, since).
- **Compact line on the bar:** only in the one-active-host wide slot, append the context percent (`ctx 15%`) when known. With two or more hosts there is no room (section 10 overflow already drops the tool label), so no compact line. It is the first item dropped on overflow.

### 6. Slices

- **L2a (Claude only, no list):** Core `Ports/HostReader.swift`, `Details/HostDetails.swift` (+ `UsageWindow`, labels, `ModelName`); Data `Readers/TailFile.swift` (offset cache, growing tail), `Readers/ClaudeReader.swift`, `Readers/ClaudeUsageSnapshot.swift`; entry `DetailsLoader.swift` with one `ClaudeReader` wired directly (no `HOST_READERS`, earn-it rule); UI `Bar/DetailsView.swift` and the long-press on the slot. Done when Claude details show and the app no longer reads anything under `~/.claude/claudebar/`.
- **L2b:** `CodexReader`, `PiReader` (+ `PiModelStore`), then `HOST_READERS` in `Plugins.swift` (`// plugin:claude`, `// plugin:codex`, `// plugin:pi`) and the removal test. Cursor gets no reader until a local source exists without SQLite and without private text (for example a `model` field in its hook payload, see 7); its line is added then. Release checkpoint.

### 7. Contract v1 and rheingold

- **L2a and L2b need no contract field and no rheingold change**: `transcript` already exists, Pi is located from `session` and `cwd`, Codex falls back to the session id.
- **Optional, only if verified:** if Codex or Cursor hook payloads carry `transcript_path` or `model`, the writer already stores `transcript`; a new optional record field `model` (additive inside v1) would give Cursor a model. That is a rheingold writer change plus fixture update, so **rheingold ADR 0015 needs an amendment** before it is built. Option 4b needs the same amendment.

### 8. Upstream status line hook

After L2a the app reads nothing from `~/.claude/claudebar/`. The status line call into upstream's `claudebar-statusline.sh` and the folder `~/.claude/claudebar/` are then upstream leftovers the user may remove (a global file). The usage snapshot line stays. With option 4b, the workspace script calls the user's status line script, so the snapshot still runs in workspace sessions.

### 9. Amendment 2026-12-06 (the user)

the user asked for the details to be the same as upstream touchbar-claude. The Claude details view is a port of upstream `DetailsRenderer` (mascot left; MODEL, CONTEXT, PLAN USAGE, SESSION chips with gauges; 15 s, long-press toggles). The Claude window size follows the upstream rule (1M when the model id has `[1m]` or usage passed 200k, else 200k) instead of option 4a; `HostDetails` gains `branch` and `startedAt`. In L2b the same chip view (`Bar/DetailsChips.swift`) serves every host with its own mascot; the PLAN USAGE label comes from the windows (Claude keeps `5H · WEEK`, Codex free shows `30D`); a host without a reader (Cursor) shows only a SESSION chip (folder, state, since). `DetailsView.swift` is gone. Context means the input side of the latest request for every host (Claude input + cache read + cache creation, Codex `last_token_usage.input_tokens`, Pi input + cacheRead + cacheWrite); output tokens are not counted. `HOST_READERS` is `makeHostReaders()` in `Plugins.swift`. Cursor (the user 2026-12-06): `CursorReader` takes the model from the record's new optional `model` field, written from Cursor's hook payload (rheingold ADR 0015 amendment 1); context and limits stay unknown.

### 10. Amendment 2026-12-06 (approved by the user): Cursor context from its state database

the user wants Cursor's context like the other hosts. Cursor keeps it in `~/Library/Application Support/Cursor/User/globalStorage/state.vscdb` (SQLite), table `cursorDiskKV`, key `composerData:<conversation_id>` (= the record's `session`): `contextTokensUsed`, `contextTokenLimit`, `createdAt`, `modelConfig.modelName`; no plan limits there (`usageData` empty). This replaces the earlier rejection of SQLite for Cursor:

- `CursorReader` opens the file read-only (`SQLITE_OPEN_READONLY`, 200 ms busy timeout), one prepared query by primary key with `json_extract` on those four paths only, so no conversation text ever reaches the app; the record's `model` stays the fallback for the model. Runs on the DetailsLoader queue with the same triggers and 5 s debounce (a query takes about 10 ms).
- The Data target's import allowlist (`scripts/check.sh`) gains `SQLite3` (system library, no package).
- The `ai-tracking` database stays untouched.
- rheingold ADR 0015 amendment 2: Cursor payloads have no `cwd`; the writer takes the first `workspace_roots` entry instead, so the SESSION chip shows the folder.

## Alternatives considered

- **Readers in rheingold (TypeScript) writing details into the record:** reuses the hook process, but the hook does not see context or limits for Codex / Pi, and two writers (hook and statusline) on one record risk lost phase updates (quality attribute 1). Rejected.
- **A details daemon or an XPC service:** more moving parts for a 4-host info bar. Rejected.
- **Full-file reads (upstream from offset 0):** a 1.7 MB transcript on the first long-press is avoidable; tail-first with offset cache keeps the cost flat. Rejected.
- **`HOST_READERS` from L2a:** one implementation does not earn a list (section 2). Rejected.
- **Cursor through its SQLite database:** breaks the Data import allowlist and touches a table with conversation titles and summaries. Rejected.

## Consequences

- One small port, one value type, three readers by L2b; Cursor stays "limited" and shows Level 1 details.
- Claude shows no context percent until the user picks 4b (or 4e with the global mode).
- Reads are bounded (tail, offset cache, mtime / size gate, 5 s debounce, background queue); idle CPU stays near zero.
- Reader formats are host-internal and can change with a host update: a reader returns nil fields, never crashes, and its fixture test fails first.
- Privacy: readers keep only ids and numbers; no message text is stored, logged or copied into fixtures.

## Over-engineering check

No list in L2a, no SQLite, no new writer, no network. The shared `TailFile` helper is earned by three readers in L2b and by the 200-line limit in L2a.

## ARCHITECTURE.md delta (applied 2026-12-06)

- **Section 5, modules:** `ports` row: `HostReader { host; details(for:) -> HostDetails? }` (off-main, sync). New row `details` | Core `Details/` | value types and pure labels | `HostDetails`, `UsageWindow`, `ModelName.pretty` | -. `host readers` row: Data `Readers/` = `TailFile`, `ClaudeReader`, `ClaudeUsageSnapshot` (L2a), `CodexReader`, `PiReader`, `PiModelStore` (L2b); reads only, tail reads. `bar UI` row adds `DetailsView`. `app` row adds `DetailsLoader.swift` (serial queue, cache, debounce).
- **Section 7, tree:** `TouchbarCore/{Contract,Status,Bar,Ports,Glyph,Details}/`; `TouchbarRheingold/{..., DetailsLoader.swift}`; `Tests/TouchbarDataTests/Fixtures/{claude,codex,pi}/` (hand-written).
- **Section 8, contracts:** `HostReader` implemented by Claude (L2a), Codex, Pi (L2b); Cursor "limited, no reader". `HOST_READERS` entries: claude, codex, pi (from L2b); cursor only when a source exists.
- **Section 9:** no change to v1 fields. Note: `transcript` is filled for Claude; Pi is located from `session` and `cwd`.
- **Section 10, bar layout:** long-press opens `DetailsView` (model, effort, context, limit windows, stale marker); the one-host wide slot may append `ctx NN%`, dropped first on overflow.
- **Section 11, coexistence:** "its statusline chain stays until Level 2 replaces it" becomes "after L2a the app reads nothing under `~/.claude/claudebar/`; the user removes the upstream status line call; line 8 (usage snapshot, spawn budget) stays".
- **Section 12:** reads of host logs only on long-press or record change, never on the redraw timer; no message text kept.
- **Section 13:** add `0008 | Level 2 host readers | proposed | 2026-12-06`.
- **Section 15:** L2a = "`HostReader` + `HostDetails`, Claude reader (transcript tail + `usage-snapshot.json`), `DetailsLoader`, long-press details; done when Claude details show and nothing under `~/.claude/claudebar/` is read". L2b = "Codex reader (rollout `turn_context` + `token_count`), Pi reader (session file + `models-store.json`), `HOST_READERS`, removal test; Cursor limited; release checkpoint".
- **Section 16, risks:** host log formats change without notice (fixtures, nil fields); Claude window size needs a decision (4a now, 4b or 4e later); Codex / Cursor `transcript_path` and `model` in hook payloads unverified (check in L2b); project `statusLine` precedence unverified (only relevant for 4b).

Confidence: MEDIUM - the Claude, Codex and Pi field paths were checked on live files (structure only); the Codex locate path, Pi token semantics and the statusline precedence are unverified and named as checks in the slices.
