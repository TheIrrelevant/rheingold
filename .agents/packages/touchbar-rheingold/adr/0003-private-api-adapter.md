---
type: adr
description: All private DFRFoundation / NSTouchBar calls live in one adapter file in the TouchbarPlatform target; the rest of the app sees plain closures and fails soft when the API is missing.
status: approved
date: 2026-12-05
owner: example-architect
last-updated: 2026-12-05
last-model: claude-opus-5-5 (example-architect)
last-change: approved by the user 2026-12-05 ("approve architecture"); moved to GITHUB/TouchbarRheingold
---

# 0003. Private DFRFoundation API in one adapter

## Context

A tray item in the Control Strip and a system-wide bar are only possible through private API (as Pock, MTMR and upstream do): `DFRElementSetControlStripPresenceForIdentifier`, `DFRSystemModalShowsCloseBoxWhenFrontMost` (C symbols via `dlopen` / `dlsym` from `/System/Library/PrivateFrameworks/DFRFoundation.framework`), and the class methods `+[NSTouchBarItem addSystemTrayItem:]`, `+[NSTouchBar presentSystemModalTouchBar:systemTrayItemIdentifier:]`, `+[NSTouchBar minimizeSystemModalTouchBar:]` (via selectors). Private API can change with any macOS update. RULE.md 4: each vendor surface lives in exactly one adapter.

## Options

1. **Call the private API where needed** (upstream style) - short; breakage spreads through UI code, untestable.
2. **One adapter file in its own target, closures to the rest** - one place to fix after a macOS update; UI and Core stay public-API only.
3. **A protocol port in Core with a fake** - testable policy, but the port would carry AppKit types (`NSTouchBar`) into Core, which must stay Foundation-only.

## Decision

Option 2. `Sources/TouchbarPlatform/PrivateTouchBar.swift` is the only file that may contain `dlopen`, `dlsym`, `NSSelectorFromString` or `DFR` (grep in `check.sh`). It exposes `isAvailable`, `addTrayItem`, `setControlStripPresence`, `present(bar, trayId)`, `minimize(bar)`, `showCloseBox(Bool)`. Every call checks the symbol and returns silently when it is missing; `isAvailable` false switches the app to menu-bar-only with a menu note. The decision of when to present or minimize is pure Core logic (`BarPolicy`) and fully tested; the entry executes its commands through the adapter.

## Consequences

- A macOS update that breaks the API touches one file; the app keeps running.
- The adapter itself is verified only by manual smoke (journeys 1 and 2).
- MIT watch: the call shapes are facts of the API, but the five functions are short and close to upstream; if any end up verbatim, the file header carries the upstream MIT notice and `THIRD-PARTY-NOTICES.md` lists it.

## Over-engineering check

One file, no protocol; the target exists because it is the only one allowed to touch the ObjC runtime and private frameworks.
