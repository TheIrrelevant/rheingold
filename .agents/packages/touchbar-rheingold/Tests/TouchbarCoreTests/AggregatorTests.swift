// ---metadata---
// @file Tests/TouchbarCoreTests/AggregatorTests.swift
// @description Reader rules: per-record state and decay windows, staleness, per-host priority, focus choice, children, fixed host order.
// @layer business
// @depends TouchbarCore (Aggregator, StatusTiming)
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1b.1)
// ---metadata---

import Testing
@testable import TouchbarCore

struct AggregatorTests {
    private let now: Int64 = 100_000_000

    private func rec(_ host: HostId = .claude, _ id: String = "a", phase: Phase, since: Int64 = 0,
                     updated: Int64 = 0, child: Bool = false) -> SessionRecord {
        SessionRecord(host: host, session: id, cwd: "/w/\(id)", phase: phase, phaseSince: now - since,
                      turnStartedAt: nil, updatedAt: now - updated, child: child)
    }

    @Test func phaseToState() {
        #expect(Aggregator.state(of: rec(phase: .idle), now: now) == .ready)
        #expect(Aggregator.state(of: rec(phase: .working), now: now) == .working)
        #expect(Aggregator.state(of: rec(phase: .waiting), now: now) == .needsYou)
        #expect(Aggregator.state(of: rec(phase: .waiting, child: true), now: now) == .working)
    }

    @Test func stoppedDecays() {
        #expect(Aggregator.state(of: rec(phase: .stopped, since: 1_000), now: now) == .working)
        #expect(Aggregator.state(of: rec(phase: .stopped, since: 5_000), now: now) == .done)
        #expect(Aggregator.state(of: rec(phase: .stopped, since: 61_000), now: now) == .ready)
    }

    @Test func stuckAndStale() {
        #expect(Aggregator.state(of: rec(phase: .working, updated: 21 * 60_000), now: now) == .ready)
        #expect(Aggregator.state(of: rec(phase: .working, updated: 13 * 3_600_000), now: now) == nil)
    }

    @Test func mostUrgentWinsAndFocusIsNewest() throws {
        let s = Aggregator.summarize([
            rec(.claude, "old", phase: .waiting, updated: 50),
            rec(.claude, "new", phase: .waiting, updated: 10),
            rec(.claude, "busy", phase: .working, updated: 1),
        ], now: now)
        let h = try #require(s.hosts.first)
        #expect(h.state == .needsYou)
        #expect(h.count == 3)
        #expect(h.focus.session == "new")
    }

    @Test func childrenNeverFocusWhenAdultsExist() throws {
        let s = Aggregator.summarize([
            rec(.pi, "kid", phase: .working, updated: 1, child: true),
            rec(.pi, "me", phase: .idle, updated: 9),
        ], now: now)
        let h = try #require(s.hosts.first)
        #expect(h.state == .ready)
        #expect(h.focus.session == "me")
    }

    @Test func fixedHostOrderAndStaleHostsDropped() {
        let s = Aggregator.summarize([
            rec(.pi, "p", phase: .working),
            rec(.claude, "c", phase: .idle),
            rec(.codex, "x", phase: .working, updated: 13 * 3_600_000),
        ], now: now)
        #expect(s.hosts.map(\.host) == [.claude, .pi])
        #expect(s.mostUrgent == .working)
    }
}
