// ---metadata---
// @file Sources/TouchbarCore/Bar/IdleClock.swift
// @description Pure idle timer for the info bar (ADR 0007): true once the snapshot has had no live session for the limit (10 minutes).
// @layer business
// @depends Foundation, adr/0007-no-install-started-by-rheingold.md
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1b.3)
// ---metadata---

import Foundation

public struct IdleClock: Sendable {
    public static let defaultLimit: TimeInterval = 10 * 60

    private var emptySince: Date?

    public init() {}

    /// True when the snapshot has been empty for at least `limit`; any live session resets it.
    public mutating func update(isEmpty: Bool, now: Date = Date(), limit: TimeInterval = IdleClock.defaultLimit) -> Bool {
        guard isEmpty else {
            emptySince = nil
            return false
        }
        let since = emptySince ?? now
        emptySince = since
        return now.timeIntervalSince(since) >= limit
    }
}
