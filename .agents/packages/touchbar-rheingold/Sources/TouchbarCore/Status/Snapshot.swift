// ---metadata---
// @file Sources/TouchbarCore/Status/Snapshot.swift
// @description Derived view types: mascot state (ordered by urgency), per-host summary, the bar snapshot and the reader timing rules.
// @layer business
// @depends Contract/SessionRecord.swift, ARCHITECTURE.md section 9 (reader rules)
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1b.1)
// ---metadata---

import Foundation

/// What a mascot shows. Raw values order urgency: needsYou beats working beats done beats ready.
public enum MascotState: Int, Comparable, Sendable {
    case ready = 0, done = 1, working = 2, needsYou = 3

    public static func < (a: MascotState, b: MascotState) -> Bool { a.rawValue < b.rawValue }

    public var label: String {
        switch self {
        case .ready: return "ready"
        case .done: return "done"
        case .working: return "working"
        case .needsYou: return "needs you"
        }
    }

    /// States that move, so the redraw timer runs only for these.
    public var isAnimated: Bool { self == .working || self == .needsYou || self == .done }
}

/// One host slot on the bar.
public struct HostSummary: Equatable, Sendable {
    public var host: HostId
    public var state: MascotState
    /// Live (non-stale) sessions of this host.
    public var count: Int
    /// Most recent session in the most urgent group, children excluded unless only children exist.
    public var focus: SessionRecord

    public init(host: HostId, state: MascotState, count: Int, focus: SessionRecord) {
        self.host = host
        self.state = state
        self.count = count
        self.focus = focus
    }
}

/// Everything the bar draws, hosts in fixed order.
public struct Snapshot: Equatable, Sendable {
    public var hosts: [HostSummary]

    public init(hosts: [HostSummary]) { self.hosts = hosts }

    public static let empty = Snapshot(hosts: [])
    public var isEmpty: Bool { hosts.isEmpty }
    public var mostUrgent: MascotState { hosts.map(\.state).max() ?? .ready }
}

/// Reader time rules, in milliseconds.
public struct StatusTiming: Sendable {
    public var staleMs: Int64
    public var stuckWorkingMs: Int64
    public var doneDelayMs: Int64
    public var doneHoldMs: Int64

    public init(staleMs: Int64, stuckWorkingMs: Int64, doneDelayMs: Int64, doneHoldMs: Int64) {
        self.staleMs = staleMs
        self.stuckWorkingMs = stuckWorkingMs
        self.doneDelayMs = doneDelayMs
        self.doneHoldMs = doneHoldMs
    }

    public static let standard = StatusTiming(
        staleMs: 12 * 3_600_000, stuckWorkingMs: 20 * 60_000, doneDelayMs: 2_000, doneHoldMs: 60_000
    )
}
