// ---metadata---
// @file Sources/TouchbarRheingold/SelfTest.swift
// @description Composition smoke: builds a snapshot from the session source (optional base folder argument) and prints it with each focus session's Level 2 details (ids and numbers only); never touches the Touch Bar.
// @layer entry
// @depends TouchbarCore, TouchbarData, TouchbarPlatform (availability only), ARCHITECTURE.md section 14
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: prints Level 2 details per focus session (slice L2b)
// ---metadata---

import Foundation
import TouchbarCore
import TouchbarData
import TouchbarPlatform

enum SelfTest {
    /// `TouchbarRheingold --self-test [base-folder]` (default ~/.rheingold/touchbar); returns the exit code.
    static func run(_ args: [String]) -> Int32 {
        var source = SessionDirectory()
        if let i = args.firstIndex(of: "--self-test"), i + 1 < args.count {
            source = SessionDirectory(base: URL(fileURLWithPath: args[i + 1]))
        }
        let records = source.load()
        let readers = makeHostReaders()
        let snapshot = Aggregator.summarize(records, now: Clock.nowMs())
        print("touch bar api: \(PrivateTouchBar.isAvailable ? "available" : "missing")")
        print("records: \(records.count)")
        if snapshot.isEmpty { print("no agent sessions") }
        for h in snapshot.hosts {
            print("\(h.host.rawValue): \(h.state.label) x\(h.count) focus=\(h.focus.session) cwd=\(h.focus.folderName)")
            // Level 2: ids and numbers only, never message text.
            guard let r = readers.first(where: { $0.host == h.host }) else { print("  details: no reader"); continue }
            guard let d = r.details(for: h.focus) else { print("  details: none"); continue }
            let limits = d.limits.map { "\($0.label) \(Int($0.usedPercent))%" }.joined(separator: ", ")
            print("  details: model=\(d.model ?? "-") effort=\(d.effort ?? "-") ctx=\(d.contextUsed.map(String.init) ?? "-")"
                + "/\(d.contextWindow.map(String.init) ?? "-") limits=[\(limits)] started=\(d.startedAt.map(String.init) ?? "-")")
        }
        return 0
    }
}

enum Clock {
    static func nowMs() -> Int64 { Int64(Date().timeIntervalSince1970 * 1000) }
}
