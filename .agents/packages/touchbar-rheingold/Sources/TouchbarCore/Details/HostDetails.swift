// ---metadata---
// @file Sources/TouchbarCore/Details/HostDetails.swift
// @description Level 2 values for one session (model, effort, context, usage limit windows) and their pure labels: window "5h" / "7d", context "150k" or "150k / 1M (15%)", reset "2h10m", model "Opus 5.5" (ADR 0008).
// @layer business
// @depends adr/0008-level-2-host-readers.md
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: model names of other hosts lose provider prefix and :tag (slice L2b)
// ---metadata---

import Foundation

public struct UsageWindow: Equatable, Sendable {
    public var minutes: Int
    public var usedPercent: Double
    /// Epoch ms (sources give seconds; readers convert at the edge).
    public var resetsAt: Int64?

    public init(minutes: Int, usedPercent: Double, resetsAt: Int64?) {
        self.minutes = minutes
        self.usedPercent = usedPercent
        self.resetsAt = resetsAt
    }

    /// 300 -> "5h", 10080 -> "7d", 45 -> "45m".
    public var label: String {
        if minutes >= 1440, minutes % 1440 == 0 { return "\(minutes / 1440)d" }
        if minutes >= 60, minutes % 60 == 0 { return "\(minutes / 60)h" }
        return "\(minutes)m"
    }
}

public struct HostDetails: Equatable, Sendable {
    public var model: String?
    public var effort: String?
    public var contextUsed: Int?
    /// nil = unknown: the UI shows tokens without a denominator.
    public var contextWindow: Int?
    public var limits: [UsageWindow]
    /// Epoch ms of the limits source, for the stale marker.
    public var limitsAt: Int64?
    public var readAt: Int64
    /// Git branch of the session, when the host records it.
    public var branch: String?
    /// Epoch ms of the session's first log line.
    public var startedAt: Int64?

    public init(model: String? = nil, effort: String? = nil, contextUsed: Int? = nil, contextWindow: Int? = nil,
                limits: [UsageWindow] = [], limitsAt: Int64? = nil, readAt: Int64,
                branch: String? = nil, startedAt: Int64? = nil) {
        self.branch = branch
        self.startedAt = startedAt
        self.model = model
        self.effort = effort
        self.contextUsed = contextUsed
        self.contextWindow = contextWindow
        self.limits = limits
        self.limitsAt = limitsAt
        self.readAt = readAt
    }

    /// 0...100, nil when the window is unknown.
    public var contextPercent: Int? {
        guard let used = contextUsed, let window = contextWindow, window > 0 else { return nil }
        return Int((Double(used) / Double(window) * 100).rounded())
    }

    /// "150k", or "150k / 1M (15%)" when the window is known; nil without a value.
    public var contextLabel: String? {
        guard let used = contextUsed else { return nil }
        guard let window = contextWindow, let pct = contextPercent else { return "\(Self.tokens(used)) ctx" }
        return "\(Self.tokens(used)) / \(Self.tokens(window)) (\(pct)%)"
    }

    /// Limits older than 15 minutes are marked stale.
    public func limitsStale(now: Int64) -> Bool {
        guard let at = limitsAt else { return false }
        return now - at > 15 * 60_000
    }

    public static func tokens(_ n: Int) -> String {
        if n >= 1_000_000 {
            let m = Double(n) / 1_000_000
            return m == m.rounded() ? "\(Int(m))M" : String(format: "%.1fM", m)
        }
        if n >= 1000 { return "\(Int((Double(n) / 1000).rounded()))k" }
        return "\(n)"
    }

    /// Time until a reset: "2h10m", "45m", "3d"; "now" when past.
    public static func until(_ at: Int64, now: Int64) -> String {
        let min = max(0, (at - now) / 60_000)
        if min == 0 { return "now" }
        if min >= 2880 { return "\(min / 1440)d" }
        if min >= 60 { return "\(min / 60)h\(String(format: "%02d", min % 60))m" }
        return "\(min)m"
    }
}

public enum ModelName {
    /// "claude-opus-5-5" -> "Opus 5.5", "claude-sonnet-4-5-20250929" -> "Sonnet 4.5"; other ids lose their
    /// provider prefix and ":tag" ("nvidia/nemotron-3:free" -> "nemotron-3").
    public static func pretty(_ id: String) -> String {
        var raw = id.split(separator: "[").first.map(String.init) ?? id
        raw = raw.split(separator: "/").last.map(String.init) ?? raw
        raw = raw.split(separator: ":").first.map(String.init) ?? raw
        let parts = raw.split(separator: "-").map(String.init)
        guard parts.first == "claude", parts.count >= 2 else { return raw }
        let name = parts[1].prefix(1).uppercased() + parts[1].dropFirst()
        let version = parts.dropFirst(2).filter { $0.count <= 2 && Int($0) != nil }
        return version.isEmpty ? name : "\(name) \(version.joined(separator: "."))"
    }
}
