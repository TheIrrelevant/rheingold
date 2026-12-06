// ---metadata---
// @file Sources/TouchbarRheingold/main.swift
// @description Entry point: `--quit` asks the running copy to quit; `--self-test [base]` prints a snapshot and exits without touching the Touch Bar; otherwise starts the menu bar app (no Dock icon).
// @layer entry
// @depends AppDelegate.swift, SelfTest.swift
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: --quit flag (slice 1b.3)
// ---metadata---

import AppKit

let arguments = CommandLine.arguments

if arguments.contains("--quit") {
    Lifecycle.postQuit()
    exit(0)
}

if arguments.contains("--self-test") {
    exit(SelfTest.run(arguments))
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.accessory)
app.run()
