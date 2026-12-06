// ---metadata---
// @file Sources/TouchbarData/Readers/ClaudeUsageSnapshot.swift
// @description Reads Claude's account-wide usage limits from ~/.claude/usage-snapshot.json (written by the user's Claude status line; also read by the rheingold spawn budget): five_hour and seven_day used percentage and reset time, `at` for freshness. Read only (ADR 0008).
// @layer data
// @depends Foundation, TouchbarCore (UsageWindow), adr/0008-level-2-host-readers.md
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice L2a)
// ---metadata---

import Foundation
import TouchbarCore

enum ClaudeUsageSnapshot {
    static let windows: [(key: String, minutes: Int)] = [("five_hour", 300), ("seven_day", 10080)]

    static func defaultURL(home: URL) -> URL { home.appendingPathComponent(".claude/usage-snapshot.json") }

    /// Limit windows and the source time in epoch ms; nil when the file is missing or malformed.
    static func read(_ url: URL) -> (limits: [UsageWindow], at: Int64?)? {
        guard let data = try? Data(contentsOf: url) else { return nil }
        return parse(data)
    }

    static func parse(_ data: Data) -> (limits: [UsageWindow], at: Int64?)? {
        guard let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              let rl = root["rate_limits"] as? [String: Any] else { return nil }
        let limits = windows.compactMap { w -> UsageWindow? in
            guard let o = rl[w.key] as? [String: Any], let pct = (o["used_percentage"] as? NSNumber)?.doubleValue
            else { return nil }
            let reset = (o["resets_at"] as? NSNumber).map { $0.int64Value * 1000 }
            return UsageWindow(minutes: w.minutes, usedPercent: pct, resetsAt: reset)
        }
        let at = (root["at"] as? NSNumber).map { $0.int64Value * 1000 }
        return (limits, at)
    }
}
