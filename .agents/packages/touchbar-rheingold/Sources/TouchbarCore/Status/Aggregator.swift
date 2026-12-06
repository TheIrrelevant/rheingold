// ---metadata---
// @file Sources/TouchbarCore/Status/Aggregator.swift
// @description Pure reader logic: derives each record's mascot state from its phase and age, then one summary per host (most urgent state, focus session, count).
// @layer business
// @depends Status/Snapshot.swift, Contract/SessionRecord.swift, ARCHITECTURE.md section 9 and 10
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1b.1)
// ---metadata---

import Foundation

public enum Aggregator {
    /// Mascot state of one record at `now`; nil when the record is stale and must be ignored.
    public static func state(of r: SessionRecord, now: Int64, timing: StatusTiming = .standard) -> MascotState? {
        if now - r.updatedAt > timing.staleMs { return nil }
        switch r.phase {
        case .idle:
            return .ready
        case .working:
            return now - r.updatedAt > timing.stuckWorkingMs ? .ready : .working
        case .waiting:
            // A spawned child never asks the user directly.
            return r.child ? .working : .needsYou
        case .stopped:
            let age = now - r.phaseSince
            if age < timing.doneDelayMs { return .working }
            return age < timing.doneHoldMs ? .done : .ready
        }
    }

    public static func summarize(_ records: [SessionRecord], now: Int64, timing: StatusTiming = .standard) -> Snapshot {
        var byHost: [HostId: [(SessionRecord, MascotState)]] = [:]
        for r in records {
            guard let s = state(of: r, now: now, timing: timing) else { continue }
            byHost[r.host, default: []].append((r, s))
        }
        let hosts = HostId.allCases.compactMap { host -> HostSummary? in
            guard let live = byHost[host], !live.isEmpty else { return nil }
            let adults = live.filter { !$0.0.child }
            let pool = adults.isEmpty ? live : adults
            let top = pool.map(\.1).max() ?? .ready
            let focus = pool.filter { $0.1 == top }.max { $0.0.updatedAt < $1.0.updatedAt }!.0
            return HostSummary(host: host, state: top, count: live.count, focus: focus)
        }
        return Snapshot(hosts: hosts)
    }
}
