// ---metadata---
// @file Sources/TouchbarUI/Mascots/Claude/ClaudeMascot.swift
// @description Bridge from the bar to the ported Claude mascot: maps a MascotState to its mood and draws the animated scene (idle walk, hammering, waiting bubble, celebration) into an unflipped rect.
// @layer frontend
// @depends AppKit, TouchbarCore (MascotState), ClaudeMascotRenderer.swift
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1e, the user: use the upstream Claude sprites)
// ---metadata---

import AppKit
import TouchbarCore

enum ClaudeMascot {
    /// `elapsed` = seconds since this host entered its current state (the animation restarts per state).
    static func draw(state: MascotState, elapsed: Double, in rect: NSRect) {
        guard let c = NSGraphicsContext.current?.cgContext else { return }
        let mood: ClaudeMood
        switch state {
        case .ready: mood = .idle
        case .working: mood = .working
        case .needsYou: mood = .waiting
        case .done: mood = .done
        }
        c.saveGState()
        // The renderer draws into a flipped view (y grows down).
        c.translateBy(x: 0, y: rect.minY + rect.maxY)
        c.scaleBy(x: 1, y: -1)
        ClaudeRenderer.draw(c, bounds: rect, scene: ClaudeScene(mood: mood, t: elapsed, title: "", subtitle: ""), compact: true)
        c.restoreGState()
    }
}
