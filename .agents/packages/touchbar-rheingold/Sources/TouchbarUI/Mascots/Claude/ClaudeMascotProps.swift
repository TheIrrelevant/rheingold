// ---metadata---
// @file Sources/TouchbarUI/Mascots/Claude/ClaudeMascotProps.swift
// @description Claude mascot props and effects: hammer, flag, wall and sparks.
// @layer frontend
// @depends CoreGraphics; ported from nokzon/touchbar-claude Sources/Mascot.swift
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: port of the upstream Claude mascot (the user 2026-12-05), private made internal, names prefixed
// license: MIT License, Copyright (c) 2026 Janelle Tan (nokzon/touchbar-claude); full text in THIRD-PARTY-NOTICES.md
// ---metadata---

import AppKit
import QuartzCore

extension ClaudeRenderer {
    // MARK: Props (drawn in right-arm space; hand is around x 98...116, y 26...42)

    static func drawHammer(_ c: CGContext) {
        // Drawn for the long (reaching) arm: the hand end is at x 107...118.
        c.setFillColor(ClaudeInk.wood)
        c.fill(CGRect(x: 110, y: 4, width: 5, height: 30))
        c.setFillColor(ClaudeInk.steel)
        c.fill(CGRect(x: 101, y: -4, width: 23, height: 11))
        c.setFillColor(ClaudeInk.steelDark)
        c.fill(CGRect(x: 119, y: -4, width: 5, height: 11))
        // The whole arm is drawn again on top, from inside the body to the hand, so it stays
        // joined to the body however far it swings (no gap at the shoulder).
        c.setFillColor(ClaudeInk.clay)
        c.fill(CGRect(x: ClaudeGeo.rArm.minX, y: ClaudeGeo.rArm.minY, width: ClaudeGeo.rArm.width + 11, height: ClaudeGeo.rArm.height))
    }

    /// Drawn in body space: raised hand on the body's top-right corner, a vertical pole, and
    /// the flag as 5-unit checker cells (white and grey, since the Touch Bar is black).
    static func drawFlag(_ c: CGContext, _ tf: Double) {
        let k = flagKey(tf)
        let g: CGFloat = 6.5                     // big flag cells, fewer of them
        // Hand sticks out of the body's right side at arm height, gripping the pole.
        let handTop: CGFloat = ClaudeGeo.rArm.minY
        let hx = ClaudeGeo.rArm.minX + k.hand
        c.setFillColor(ClaudeInk.clay)
        c.fill(CGRect(x: hx, y: handTop, width: ClaudeGeo.rArm.width, height: ClaudeGeo.rArm.height))

        // When the flag whips up-left, the top of the pole kicks one cell out to the right of
        // the part in the hand, leaving a step in the pole (as in the reference).
        let poleX = hx + 15
        let topShift: CGFloat = k.shape == .leftHigh ? g : 0
        let poleTopY: CGFloat = handTop - 7 * g
        for (col, row) in flagCells(k.shape) {
            c.setFillColor((row + col) % 2 == 0 ? ClaudeInk.paper : ClaudeInk.flagDark)
            c.fill(CGRect(x: poleX + topShift + CGFloat(col) * g, y: poleTopY + CGFloat(row) * g,
                          width: g, height: g))
        }
        c.setFillColor(rgb(0xFFFFFF))   // white pole
        var y = poleTopY
        while y < handTop {
            let lower = y >= handTop - 3 * g
            c.fill(CGRect(x: lower ? poleX : poleX + topShift, y: y, width: g, height: g + 0.3))
            y += g
        }
    }

    // MARK: World effects

    static func drawWall(_ c: CGContext, _ t: Double) {
        // A brick lands every second hammer strike; the wall resets after 16 bricks.
        let strikes = t < hammerImpact ? 0 : Int((t - hammerImpact) / hammerPeriod) + 1
        let n = (strikes / 2) % 17
        for i in 0..<n {
            let row = i / 4, col = i % 4
            var y = ClaudeGeo.ground - CGFloat(row + 1) * 8 + 1
            let x = 135 + CGFloat(col) * 13 + (row % 2 == 1 ? 6 : 0)
            var color = ClaudeInk.brick
            if i == n - 1 {
                let landed = hammerImpact + Double(2 * n - 1) * hammerPeriod
                let k = clamp01((t - landed) / 0.16)
                y -= CGFloat(14 * (1 - k) * (1 - k))
                if t - landed < 0.5 { color = ClaudeInk.brickNew }
            }
            c.setFillColor(color)
            c.fill(CGRect(x: x, y: y, width: 12, height: 7))
        }
    }

    static func drawSparks(_ c: CGContext, _ t: Double) {
        guard t >= hammerImpact else { return }
        let k = Int((t - hammerImpact) / hammerPeriod)
        let age = t - (hammerImpact + Double(k) * hammerPeriod)
        guard age < 0.26 else { return }
        var rng = LCG(k)
        for i in 0..<6 {
            let ang = -Double.pi * (0.15 + 0.7 * rng.next())
            let v = 90 + 80 * rng.next()
            let x = 133 + cos(ang) * v * age
            let y = 52 + sin(ang) * v * age + 260 * age * age
            c.setFillColor(i % 2 == 0 ? ClaudeInk.gold : ClaudeInk.paper)
            let sz: CGFloat = age < 0.15 ? 4 : 3
            c.fill(CGRect(x: (x / 2).rounded() * 2, y: (y / 2).rounded() * 2, width: sz, height: sz))
        }
    }

}
