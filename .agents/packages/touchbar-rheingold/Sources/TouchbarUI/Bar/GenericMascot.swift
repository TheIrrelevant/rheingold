// ---metadata---
// @file Sources/TouchbarUI/Bar/GenericMascot.swift
// @description Placeholder mascot until slice 1e: a small pixel block whose colour and motion show the state (ready still, working pulse, needs you blink, done steady green).
// @layer frontend
// @depends AppKit, TouchbarCore (MascotState)
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1b.1)
// ---metadata---

import AppKit
import TouchbarCore

enum GenericMascot {
    static func color(for state: MascotState) -> NSColor {
        switch state {
        case .ready: return NSColor(white: 0.62, alpha: 1)
        case .working: return NSColor(red: 0.36, green: 0.62, blue: 1.0, alpha: 1)
        case .needsYou: return NSColor(red: 1.0, green: 0.58, blue: 0.16, alpha: 1)
        case .done: return NSColor(red: 0.30, green: 0.82, blue: 0.45, alpha: 1)
        }
    }

    /// Draws a 4 x 4 pixel block in `rect` (square, centred). `t` is seconds for the animation.
    static func draw(state: MascotState, t: Double, in rect: NSRect) {
        let side = min(rect.width, rect.height)
        let cell = (side / 4).rounded(.down)
        let origin = NSPoint(x: rect.midX - cell * 2, y: rect.midY - cell * 2)
        var alpha: CGFloat = 1
        switch state {
        case .working: alpha = 0.55 + 0.45 * CGFloat((sin(t * 4) + 1) / 2)
        case .needsYou: alpha = Int(t * 2.5) % 2 == 0 ? 1 : 0.25
        case .ready, .done: alpha = 1
        }
        color(for: state).withAlphaComponent(alpha).setFill()
        // A simple face: full block minus two eye cells.
        for row in 0..<4 {
            for col in 0..<4 {
                let isEye = row == 2 && (col == 1 || col == 2)
                if isEye { continue }
                NSRect(x: origin.x + CGFloat(col) * cell, y: origin.y + CGFloat(row) * cell,
                       width: cell - 1, height: cell - 1).fill()
            }
        }
    }
}
