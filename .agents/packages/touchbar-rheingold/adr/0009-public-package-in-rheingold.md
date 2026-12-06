---
type: adr
description: Plan item 15 / slice 1f - Touchbar Rheingold becomes the package .agents/packages/touchbar-rheingold of the rheingold MCP; the private repo moves there with its git history and private remote (one source, one path), the one-way sync ships it without the Warbler glyph, build output or personal files; bundle path, leak scan, licence, mascots and verification settled.
status: approved
date: 2026-12-06
owner: example-architect
last-updated: 2026-12-06
last-model: claude-opus-5-5 (example-architect, borrowed by example-engineer)
last-change: approved by the user 2026-12-06 (M1 logos kept, L1, D1)
depends: [../ARCHITECTURE.md, 0002-state-contract-v1.md, 0004-build-tool-swiftpm.md, 0005-r-glyph-embedded-vector.md, 0007-no-install-started-by-rheingold.md, 0008-level-2-host-readers.md, ../../../../.agents/mcp/rheingold/adr/0001-source-of-truth-and-one-way-sync.md, ../../../../.agents/mcp/rheingold/adr/0006-personal-values-only-in-config.md, ../../../../.agents/mcp/rheingold/adr/0015-touchbar-state-writer.md, ../../../../.agents/mcp/rheingold/scripts/sync-public.py, ../../../../.agents/packages/warhammer-40k-pings/AGENTS.md]
---

# 0009. Public package in the rheingold MCP

## Context

the user's decisions (ARCHITECTURE.md section 16, 2026-12-05): when the app is finished it moves as a package into the public rheingold MCP, with its own ADR; the private `TouchbarRheingold` repo stays private; `Resources/r-glyph.json` (Warbler outline, Testing licence) never ships publicly, the system-serif R fallback does.

Facts checked on 2026-12-06:

- **Sync model (rheingold ADR 0001).** `scripts/sync-public.py` copies each `CODE` entry from the workspace to the same relative path in a new staging folder, copies the public layer from `GITHUB/Rheingold` (`git ls-files`), rewrites personal values, scans every text file (Swift included: `is_text` is a null-byte test) and exits 1 on a hit. It never writes the public repo and never pushes. `SKIP_DIRS` has no `build`, `.build` or `.swiftpm`; it is global and also limits the scan.
- **Packages and git.** The workspace root is not a git repo; `.agents/packages/*` are plain folders that reach git only through the sync. `.agents/mcp/rheingold` is a nested private repo with the rheingold git hooks (`pre-commit`, `pre-push` call `hook.ts git <stage> "$(git rev-parse --show-toplevel)"`, absolute paths, so they survive a folder move). This repo has the same hooks, 19 commits and the only versioned copy of `r-glyph.json`.
- **Bundle path.** rheingold `src/plugins/hooks.ts` uses env `RHEINGOLD_TOUCHBAR_APP`, else the literal `GITHUB/TouchbarRheingold/build/Touchbar Rheingold.app` under the workspace root. rheingold ADR 0015 decision 3 says "from Config (`touchbar.bundle`)", but `infra/config.ts` has no such key. A missing bundle is a silent no-op (`infra/touchbar.ts`: `if (!existsSync(bundle)) return;`).
- **Fixture diff.** `scripts/check.sh` diffs `contract/v1/fixtures` against `$root/../../.agents/mcp/rheingold/src/features/touchbar/fixtures/v1` and silently skips when that folder is absent.
- **Glyph fallback.** `AppDelegate` loads `r-glyph.json` only when the bundle holds it; `bundle.sh` copies it only when present; `RTrayView.glyph == nil` draws a bold system-serif R in the Control Strip and in the menu bar image. No test reads `r-glyph.json` or `mascots.json`.
- **Mascots.** `Resources/mascots.json` holds pixel versions of the Claude, Codex (OpenAI), Cursor and Pi marks; `scripts/extract-mascots.swift` embeds the Claude block art. Independently, `BarView.drawMascot` always draws the animated Claude mascot from Swift code (`Mascots/Claude/*`, MIT port of nokzon/touchbar-claude). A host without art in `mascots.json` gets the generic block.
- **Claude limits.** `ClaudeUsageSnapshot` reads only `~/.claude/usage-snapshot.json` (not `RHEINGOLD_USAGE_FILE`); it is written by the user's personal statusline. The public layer ships no writer (its README: "written by a status line script you provide"). With no file, `limits` is empty and `DetailsChips` hides the PLAN USAGE chip.
- **Licence.** The public repo's root `LICENSE` is a Kraftreich proprietary, review-only licence (running or copying needs written permission) with a blanket ownership clause. MIT ports: `PrivateTouchBar.swift`, `Mascots/Claude/*`, `Bar/DetailsChips.swift` (header says MIT; `THIRD-PARTY-NOTICES.md` does not list it yet).
- **Leak scan dry run** (tracked files minus `CHANGELOG.md` and `r-glyph.json`, sanitized and scanned in a scratch folder with the script's own `REWRITES` and `HARD`, public repo untouched): 76 files rewritten, **2 hits**: a sample home path (not `/Users/you`) in `Sources/TouchbarData/Readers/PiReader.swift:59` and `Tests/TouchbarDataTests/CodexPiReaderTests.swift:99` (`HARD` allows only `/Users/you`). Not caught but personal: ADR 0005 names the VAULT path of the Warbler font and its licence file; ARCHITECTURE.md and ADRs 0001 / 0008 name `~/.claude/statusline.sh` line numbers, `Tools/touchbar-claude` and the hardware model. Rewrites stay consistent in code (`ExampleApp` becomes `ExampleApp` in the fixture and in `ContractV1Tests` alike), but tests should not depend on that.
- **Arch rule.** rheingold's per-write arch notes cover only `.ts` writes in Profile B / C packages; a Profile A Swift package under `.agents/packages` is not checked there (`check.sh` stays its gate). No blocker.

## Options (source of truth)

1. **(a) Private repo stays at `GITHUB/TouchbarRheingold`; the sync maps it to `.agents/packages/touchbar-rheingold`.** Keeps history and the remote untouched. But two paths forever: the `hooks.ts` default is wrong for public users (needs a config key and a workspace override), `check.sh`'s fixture origin does not exist in the staged copy (diff silently skipped), and the sync needs a new mapping form `(src, dst, excluded)`. "Moves as a package" is only true in the public copy.
2. **(b) Source copied to `.agents/packages/touchbar-rheingold` (plain folder), private repo archived.** One path, but the app loses version control: no history, no CHANGELOG hook, no private copy of `r-glyph.json` beyond the frozen archive; every later edit is unversioned until a sync. Worst for an app still under development.
3. **(c) Move the repo folder with its `.git` to `.agents/packages/touchbar-rheingold` (nested private repo, like `.agents/mcp/rheingold`).** The GitHub repo `TheIrrelevant/TouchbarRheingold` stays private and keeps its history and hooks; one path in the workspace and in the public copy; the sync needs only a plain `CODE` entry (`.git` is already skipped). Costs: one move, a `.build` wipe (absolute paths inside), relative `depends` paths and workspace references updated once.

## Decision

### 1. Source of truth: option (c)

The only editable copy is `.agents/packages/touchbar-rheingold/`, a nested git repo whose remote stays `TheIrrelevant/TouchbarRheingold` (private, name unchanged). `GITHUB/TouchbarRheingold` stops existing. The public copy is produced only by the one-way sync (rheingold ADR 0001); nobody edits it.

### 2. Package path, name and sync changes

- Path `.agents/packages/touchbar-rheingold`, app name Touchbar Rheingold, bundle id unchanged. `AGENTS.md` front matter gains `kind: app` (`profile: A`, `layer: entry` stay).
- `sync-public.py`: one new entry `(".agents/packages/touchbar-rheingold", {"build", ".build", ".swiftpm", "docs", "CHANGELOG.md", "Resources/r-glyph.json"})` plus the mascot exclusions chosen in Question 2. Exclusions live in the entry, not in the global `SKIP_DIRS`.
- A hard assert after the copy: any file named `r-glyph.json` in the staging folder fails the run (exit 1), independent of the scan.
- `HARD` gains the font folder and licence file name patterns (see `sync-public.py`), so the font source can never be named publicly.
- The leak scan already reads Swift; no other change.

### 3. What a public user does

- Prerequisites: macOS 14+, a Touch Bar Mac, Swift (Command Line Tools are enough), and a licence to run the Software (root `LICENSE`).
- Build once: `.agents/packages/touchbar-rheingold/scripts/bundle.sh` writes `.agents/packages/touchbar-rheingold/build/Touchbar Rheingold.app` (gitignored, ad-hoc signed). No install (ADR 0007).
- Start: the rheingold `touchbar` rule starts that bundle with `open -g` on a prompt. `hooks.ts` default becomes the package path under the workspace root (same literal for the user and the public; no config key, nothing to override: earn-it rule). `RHEINGOLD_TOUCHBAR_APP` still overrides; an empty value never starts the bar.
- Missing bundle (not built, no Touch Bar user): silent no-op, as built. The writer keeps writing small records; removing the `// plugin:touchbar` line stops that.
- The package README says all of this in five lines.

### 4. Mascot art: the user's decision (Question 2)

- **M1, ship as private:** `mascots.json`, `extract-mascots.swift`, the Claude Swift port. Every host shows its own mark. Third-party marks (Anthropic, OpenAI, Cursor, Pi) in a public repo, nominative use only, no permission asked.
- **M2, no mark files (recommended):** exclude `Resources/mascots.json` and `scripts/extract-mascots.swift`. Codex, Cursor and Pi show the generic block; Claude keeps its animated mascot from the MIT port (already public upstream, so no new exposure). No code change. `pixelate-image.swift` stays (users pixelate their own pictures).
- **M3, fully generic:** M2 plus the Claude mascot behind a plugin line that the sync drops (`DROP_LINE`), falling back to the generic block. Needs a small code seam in `BarView`; the MIT files could then be excluded too.

### 5. Claude limits

No writer ships (it would be a global statusline change outside the workspace, MEMORY gate). Without `~/.claude/usage-snapshot.json` the PLAN USAGE chip is hidden; model, context and session chips still work. The README documents the file the app reads (`~/.claude/usage-snapshot.json`, `{at, rate_limits.five_hour|seven_day.{used_percentage, resets_at}}`, epoch seconds, refreshed by the user's own statusline) and that the app ignores `RHEINGOLD_USAGE_FILE`.

### 6. Licence: the user's decision (Question 3)

- **L1 (recommended):** the package ships under the public repo's root `LICENSE` (Kraftreich proprietary); no package `LICENSE` file. The MIT ports keep their header notice and `THIRD-PARTY-NOTICES.md` ships in the package. Root `LICENSE` gains one carve-out sentence: third-party components listed in a `THIRD-PARTY-NOTICES.md` stay under their own licences. The README licence line is rewritten so it is true in both copies ("licensed under the LICENSE of the repository that ships it; third-party code in THIRD-PARTY-NOTICES.md").
- **L2:** the package alone under MIT (own `LICENSE`). Simpler for others to run, but splits the repo's licensing and gives away the app.

### 7. Glyph exclusion

Confirmed from code (Context): with no `r-glyph.json` the app draws the system-serif R in the tray and the menu bar; the build and tests do not need the file. `extract-glyph.swift` ships (it needs a font file the user supplies; no font, no outline ships). the user's private copy keeps the committed glyph.

### 8. Reference updates

| Where | Change |
|---|---|
| rheingold `src/plugins/hooks.ts` touchbarDeps | default `.agents/packages/touchbar-rheingold/build/Touchbar Rheingold.app` |
| rheingold `AGENTS.md`, `ARCHITECTURE.md` (touchbar row), ADR 0015 | amendment 3: new default path; "Config `touchbar.bundle`" corrected to "literal default + env" |
| rheingold `scripts/sync-public.py` | `CODE` entry, glyph assert, `HARD` font names |
| app `scripts/check.sh` | fixture origin found by walking up from `$root` to the first ancestor with `.agents/mcp/rheingold/src/features/touchbar/fixtures/v1`; when the workspace marker `.agents/mcp/rheingold` exists but the fixtures do not, fail instead of skipping |
| app `ARCHITECTURE.md` | header paths, folder tree root, sections 11 and 13, `depends` (`../../` becomes `../../../`) |
| app ADRs 0005, 0007, 0008 `depends` and path mentions | new relative paths |
| app `contract/v1/README.md`, `README.md`, `AGENTS.md`, `THIRD-PARTY-NOTICES.md` | workspace path, build steps, licence line, usage note, `DetailsChips.swift` listed, `kind: app` |
| app source | the sample home path becomes `/Users/you/Repo` (PiReader comment, CodexPiReader test) |
| rheingold fixtures + vendored copy | neutral folder name instead of `ExampleApp` (both copies, one commit each side) |
| workspace `MEMORY.md` Touchbar bullet, `plan.md` item 15, `.agents/handoff/touchbar-rheingold.md` | new path |

### 9. Verification plan

1. Sync into a new empty staging folder in the scratchpad (the public repo is read only through `git ls-files`; never written, never pushed): exit 0, **0 leak hits**, no `r-glyph.json`, no `build`, `.build`, `.swiftpm`, `docs`, `CHANGELOG.md` in the package.
2. From the staged copy alone: `swift build`, `scripts/check.sh` (the fixture diff must run against the staged rheingold fixtures, not skip), `scripts/bundle.sh`. `swift test` by the user or at slice end (USER-PREFERENCES). Note: the staged bundle shares the pid file, so `bundle.sh` asks the user's running bar to quit first.
3. Start the staged bundle (`open -g`): system-serif R in the Control Strip and the menu bar, bar opens on tap; `Contents/Resources` holds no `r-glyph.json` (and no `mascots.json` under M2).
4. Read the staged package docs once by eye for personal details the scan cannot know.
5. Unverified until step 2: whether `Package.swift`'s Command Line Tools `-F` flags only warn on a machine with Xcode and no CLT path.

## Slices (each one approved step, one commit per repo touched)

| Slice | Scope | Done when |
|---|---|---|
| 1f.0 | This ADR and rheingold ADR 0015 amendment 3 | the user approves both |
| 1f.1 | Hygiene in the private repo (still at `GITHUB/`): `/Users/you`, neutral fixture names (rheingold + vendored), NOTICES lists `DetailsChips.swift`, `kind: app`, README (build, start, usage note, licence line), docs hygiene per Question 4, `check.sh` upward fixture search | dry-run scan of the repo shows 0 hits; `check.sh` ok |
| 1f.2 | Move: `--quit` the bar, move the folder with `.git` to `.agents/packages/touchbar-rheingold`, wipe `.build` and `build`, rebuild with `bundle.sh`, update relative paths and workspace references (MEMORY, plan, handoff) | `git status` clean at the new path, push to the private remote works, bar runs from the new bundle |
| 1f.3 | rheingold: `hooks.ts` default path, AGENTS / ARCHITECTURE, ADR 0015 amendment 3 text, test for the default | a prompt starts the bar from the package path |
| 1f.4 | rheingold sync: `CODE` entry with exclusions (mascots per Question 2), glyph assert, `HARD` font names | staging run passes (verification 1) |
| 1f.5 | Verification 2-4 from the staged copy; release checkpoint (ARCHITECTURE.md matches, check clean) | system R visible from the staged bundle; the user's look check |
| 1f.6 | Public commit of the staged copy | only on the user's separate go (not part of this ADR's approval) |

## Consequences

- One editable copy with full private history; the public copy is derived and never edited.
- `GITHUB/TouchbarRheingold` disappears from the workspace; the private remote and its name stay.
- The first public sync that carries this package also publishes the rheingold `touchbar` feature and ADR 0015 (the public copy is behind today).
- Public users see a plain serif R and (under M2) generic blocks for Codex, Cursor and Pi; the PLAN USAGE chip needs their own statusline writer.
- Pre-existing, not caused here: rheingold suite failures and a `check:arch` error in `features/example-app.ts` (handoff); the release checkpoint for this package does not depend on them.

## Over-engineering check

No new mechanism: one folder move, one sync entry with exclusions, one assert, one default path literal (no config key, since both deployments use the same path). No package manager, no release pipeline, no mapping form in the sync.

## Questions for the user

1. **Source of truth:** approve option (c), moving the private repo with its history to `.agents/packages/touchbar-rheingold` (remote stays private), instead of (a) or (b)?
2. **Mascots:** M1 (ship all marks), M2 (no mark files, Claude port stays; recommended) or M3 (fully generic, small code seam)?
3. **Licence:** L1 (root proprietary `LICENSE` with a carve-out sentence for third-party notices; recommended) or L2 (package under MIT)?
4. **Docs:** D1 ship `ARCHITECTURE.md` and `adr/` after a hygiene edit that drops the VAULT font path, statusline line numbers, `Tools/` path and hardware model from their context text (recommended; the architecture rule wants an `ARCHITECTURE.md` per package), or D2 ship only `README.md`, `AGENTS.md`, `ARCHITECTURE.md` and `THIRD-PARTY-NOTICES.md` and keep `adr/` private?
5. **Public commit:** confirm that 1f ends at a verified staging folder and the commit to `GITHUB/Rheingold` waits for your separate go.

Confidence: MEDIUM - the source-of-truth move, exclusions, fallback and bundle path are checked against code (HIGH); the staged build on its own, the Xcode flag behaviour and the licence wording are unverified until 1f.5.

## the user's answers (2026-12-06)

- Mascots: **M1**, keep the logos (`mascots.json` and `extract-mascots.swift` ship in the public package).
- Licence: **L1**, the public repo's own licence plus one sentence that excludes the third-party (MIT) code.
- Docs: **D1**, `ARCHITECTURE.md` and `adr/` ship after the personal details are removed.
- Public commit: only on the user's separate go (slice 1f.6).
