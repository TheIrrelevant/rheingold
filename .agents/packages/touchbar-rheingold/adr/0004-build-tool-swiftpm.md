---
type: adr
description: Build with SwiftPM (targets as layers, Swift Testing) plus a small bundle script for the .app, ad-hoc signing and SMAppService login item; no Xcode project, no bare swiftc script.
status: approved
date: 2026-12-05
owner: example-architect
last-updated: 2026-12-05
last-model: claude-opus-5-5 (example-architect)
last-change: install / login item part superseded by ADR 0007 (the user 2026-12-05)
---

# 0004. Build tool: SwiftPM plus bundle script

## Context

the user's Mac has Command Line Tools only (`/Library/Developer/CommandLineTools`, Swift 6.2.3), no Xcode. CLT ships `Testing.framework` (Swift Testing) but no XCTest. We need: layer enforcement for Swift (arch-check parses TS only), unit tests without AppKit, an `.app` bundle with `LSUIElement`, ad-hoc signing, a login item, and the 200-line limit.

## Options

1. **swiftc script** (upstream `build.sh`) - one command, no manifest; all files in one module, so no compile-time layer boundaries and no `swift test`.
2. **Xcode project** - native bundling and signing UI; needs Xcode (not installed), `.pbxproj` churn is hostile to agents and reviews.
3. **SwiftPM + `scripts/bundle.sh`** - targets enforce dependency direction at compile time, `swift test` with Swift Testing works on CLT, the bundle step is about 30 lines of shell.

## Decision

Superseded in part (2026-12-05) by ADR 0007: no `install.sh`, no `uninstall.sh`, no login item (SMAppService / LaunchAgent). The build part (SwiftPM, bundle script, ad-hoc signing) stands.

Option 3. `Package.swift` declares five targets (`TouchbarCore`, `TouchbarData`, `TouchbarPlatform`, `TouchbarUI`, executable `TouchbarRheingold`) and two test targets. `scripts/bundle.sh` runs `swift build -c release`, assembles `build/Touchbar Rheingold.app` with `Resources/Info.plist` and signs with `codesign --force --sign -`. `scripts/install.sh` copies to `~/Applications` and opens it; the app registers itself as login item through `SMAppService.mainApp` (menu toggle). `scripts/check.sh` guards line limit, metadata headers, per-target import allowlist (on macOS any target can import AppKit, so this is a grep), the private API grep and the contract fixture diff.

## Consequences

- Layer violations between our targets fail the build; framework imports are caught by `check.sh`.
- If `SMAppService` refuses the ad-hoc build, fall back to a LaunchAgent plist with `RunAtLoad` that uninstall removes by deleting the file (no `launchctl`, process guard).
- Swift Testing must be confirmed with a first `swift test` in 1b (CLT 26 includes it; low risk).

## Over-engineering check

Five targets for under ~5k lines is the minimum that gives compile-time boundaries for the private API and a pure, testable core; no further packages.
