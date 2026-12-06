// ---metadata---
// @file Tests/TouchbarCoreTests/BarPolicyTests.swift
// @description Bar policy: keep on app switch, menu Hide survives switches and state changes until Show, screenshot step-aside and return, pop-up-only mode ignores a decay to ready.
// @layer business
// @depends TouchbarCore (BarPolicy)
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1b.2)
// ---metadata---

import Testing
@testable import TouchbarCore

struct BarPolicyTests {
    @Test func keepPresentsOnLaunchAndEveryAppSwitch() {
        var p = BarPolicy()
        #expect(p.handle(.launched) == .present)
        #expect(p.handle(.appActivated) == .present)
        #expect(p.handle(.stateChanged(mostUrgent: .ready)) == .present)
    }

    @Test func hideSurvivesSwitchesAndChangesUntilShow() {
        var p = BarPolicy()
        #expect(p.handle(.userHide) == .minimize)
        #expect(p.handle(.appActivated) == .none)
        #expect(p.handle(.stateChanged(mostUrgent: .needsYou)) == .none)
        #expect(p.handle(.userShow) == .present)
        #expect(p.handle(.appActivated) == .present)
    }

    @Test func screenshotStepsAsideAndReturns() {
        var p = BarPolicy()
        #expect(p.handle(.screenshotStarted) == .minimize)
        #expect(p.handle(.screenshotStarted) == .none)
        #expect(p.handle(.appActivated) == .none)
        #expect(p.handle(.stateChanged(mostUrgent: .working)) == .none)
        #expect(p.handle(.userShow) == .none)
        #expect(p.handle(.screenshotEnded) == .present)
        #expect(p.handle(.screenshotEnded) == .none)
    }

    @Test func screenshotWhileHiddenStaysHidden() {
        var p = BarPolicy()
        _ = p.handle(.userHide)
        #expect(p.handle(.screenshotStarted) == .none)
        #expect(p.handle(.screenshotEnded) == .none)
    }

    @Test func popUpOnlyMode() {
        var p = BarPolicy(settings: BarSettings(keepOnTouchBar: false, popUpOnChange: true))
        #expect(p.handle(.appActivated) == .none)
        #expect(p.handle(.stateChanged(mostUrgent: .working)) == .present)
        #expect(p.handle(.stateChanged(mostUrgent: .ready)) == .none)
        p.settings.popUpOnChange = false
        #expect(p.handle(.stateChanged(mostUrgent: .needsYou)) == .none)
    }

    @Test func turningKeepOnPresents() {
        var p = BarPolicy(settings: BarSettings(keepOnTouchBar: false, popUpOnChange: false))
        #expect(p.handle(.settingsChanged) == .none)
        p.settings.keepOnTouchBar = true
        #expect(p.handle(.settingsChanged) == .present)
    }
}
