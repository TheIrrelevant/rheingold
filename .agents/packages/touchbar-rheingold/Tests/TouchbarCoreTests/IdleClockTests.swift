// ---metadata---
// @file Tests/TouchbarCoreTests/IdleClockTests.swift
// @description Idle quit timer: fires only after the limit of continuous emptiness; a live session resets it.
// @layer business
// @depends TouchbarCore (IdleClock)
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1b.3)
// ---metadata---

import Foundation
import Testing
import TouchbarCore

struct IdleClockTests {
    @Test func firesAfterContinuousEmptiness() {
        var c = IdleClock()
        let t0 = Date(timeIntervalSince1970: 1_000)
        #expect(c.update(isEmpty: true, now: t0, limit: 600) == false)
        #expect(c.update(isEmpty: true, now: t0.addingTimeInterval(599), limit: 600) == false)
        #expect(c.update(isEmpty: true, now: t0.addingTimeInterval(600), limit: 600) == true)
    }

    @Test func liveSessionResets() {
        var c = IdleClock()
        let t0 = Date(timeIntervalSince1970: 1_000)
        _ = c.update(isEmpty: true, now: t0, limit: 600)
        #expect(c.update(isEmpty: false, now: t0.addingTimeInterval(500), limit: 600) == false)
        #expect(c.update(isEmpty: true, now: t0.addingTimeInterval(700), limit: 600) == false)
        #expect(c.update(isEmpty: true, now: t0.addingTimeInterval(1_300), limit: 600) == true)
    }
}
