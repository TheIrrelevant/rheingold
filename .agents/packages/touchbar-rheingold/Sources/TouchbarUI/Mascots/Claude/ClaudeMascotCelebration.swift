// ---metadata---
// @file Sources/TouchbarUI/Mascots/Claude/ClaudeMascotCelebration.swift
// @description Claude mascot celebration and waiting effects: stomp sprite, confetti and the speech bubble.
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
    // MARK: Celebration (sprite frames measured from the reference clip)

    /// One stomp frame. Drawn on the reference's pixel grid: P = one leg width, x in pixels
    /// from the body's left edge, y in pixels up from the ground. Frames: 0 squat, 1-3 reach
    /// up-right (the tilt is drawn as half-pixel steps, not a rotation), 4 squat, 5-7 mirrored.
    static func drawStompSprite(_ c: CGContext, _ frame: Int) {
        let P: CGFloat = ClaudeGeo.legW
        let mirrored = frame >= 5
        let f = frame >= 4 ? frame - 4 : frame
        func px(_ x: CGFloat) -> CGFloat { mirrored ? 8 - x : x }
        // Pieces are collected and filled as one shape, so touching columns have no seams.
        var rects: [CGRect] = []
        func cell(_ x0: CGFloat, _ y0: CGFloat, _ x1: CGFloat, _ y1: CGFloat) {
            let a = px(x0), b = px(x1)
            rects.append(CGRect(x: ClaudeGeo.body.minX + min(a, b) * P, y: ClaudeGeo.ground - y1 * P,
                                width: abs(b - a) * P, height: (y1 - y0) * P))
        }
        var eyes: [(CGFloat, CGFloat)] = []
        if f == 0 {
            // Squat: low body, both hands straight out as full squares, stubby legs.
            for lx in [0, 2, 5, 7] as [CGFloat] { cell(lx, 0, lx + 1, 1.5) }
            cell(0, 1, 8, 6.75)
            cell(-2, 1.75, 0, 3.75)
            cell(8, 1.75, 10, 3.75)
            eyes = [(0.9, 3.75), (5.9, 3.75)]
        } else {
            let reachHigh = f == 2
            let lift: CGFloat = f == 3 ? 0.3 : (f == 2 ? 0.3 : 0)   // stomp: far legs leave the ground
            let drop: CGFloat = reachHigh ? -0.25 : 0
            // Legs: near pair planted, far pair (under the raised hand) a little shorter.
            cell(0, 0, 1, 2.6); cell(2, 0, 3, 2.6)
            cell(5, lift, 6, 3.1); cell(7, lift, 8, 3.1)
            // Body columns step up towards the raised hand.
            cell(0, 2.33 + drop, 2, 8.5 + drop)
            cell(2, 2.33 + drop, 4, 9.0 + drop)
            cell(4, 2.8 + drop, 8, 9.5 + drop)
            // Raised hand: a tall block on the top corner; angled further out when reaching high.
            if reachHigh {
                cell(7.5, 8.2, 8, 9.6)
                cell(7.9, 8.25, 9.5, 10.45)
                cell(8, 7.9, 9.0, 8.3)
                cell(8, 7.6, 8.5, 7.95)
            } else {
                cell(7.75, 7.5, 9.75, 10.4)
            }
            // Other hand sticks straight out (lower on the high reach).
            if reachHigh { cell(-2, 2.9, 0, 4.9) } else { cell(-2, 4.25, 0, 6.3) }
            eyes = [(0.9, 6.45 + drop), (6.0, 7.5 + drop)]
        }
        c.setFillColor(ClaudeInk.clay)
        c.beginPath(); c.addRects(rects); c.fillPath()
        rects.removeAll()
        for (ex, ey) in eyes { cell(ex, ey, ex + 1, ey + 1) }
        c.setFillColor(ClaudeInk.eye)
        c.beginPath(); c.addRects(rects); c.fillPath()
    }

    /// Confetti burst sprite, transcribed from the reference's 8 frames. Each frame is a fixed
    /// scatter of 12 px squares (pairs make the bars and diagonals) in a 235 px cell: a tight
    /// cluster that spreads, drifts down and thins out to one dot. The whole cell moves through
    /// the air with the article's particleYOffsets. 0 = orange, 1 = pink, 2 = blue.
    static let burstY: [CGFloat] = [-65, -72, -76, -70, -58, -42, -22, 0]
    static let burstFrames: [[(CGFloat, CGFloat, Int)]] = [
        [(43, 39, 0), (55, 39, 0), (103, 44, 1), (91, 56, 1), (18, 72, 2), (18, 84, 2),
         (56, 72, 1), (56, 84, 1), (103, 86, 0), (91, 98, 0), (30, 109, 2), (42, 121, 2),
         (113, 119, 2), (101, 131, 2)],
        [(67, 20, 0), (79, 20, 0), (135, 20, 1), (147, 20, 1), (67, 46, 1), (79, 58, 1),
         (19, 51, 2), (31, 63, 2), (114, 85, 0), (126, 85, 0), (54, 109, 2), (66, 109, 2),
         (149, 121, 2), (161, 133, 2)],
        [(81, 21, 0), (69, 33, 0), (149, 32, 1), (161, 44, 1), (69, 65, 1), (81, 65, 1),
         (12, 78, 2), (24, 78, 2), (116, 86, 0), (128, 98, 0), (55, 109, 2), (43, 121, 2),
         (163, 127, 2), (163, 139, 2)],
        [(73, 26, 0), (73, 38, 0), (204, 34, 1), (204, 46, 1), (67, 66, 1), (55, 78, 1),
         (17, 92, 2), (140, 92, 0), (152, 92, 0), (37, 119, 2), (37, 131, 2),
         (198, 136, 2), (186, 148, 2)],
        [(70, 56, 0), (82, 68, 0), (204, 88, 1), (70, 109, 1), (17, 120, 2), (157, 127, 0),
         (32, 154, 2), (198, 172, 2), (186, 184, 2)],
        [(59, 99, 0), (189, 127, 1), (17, 193, 2), (177, 222, 2)],
        [(17, 149, 0), (147, 176, 1)],
        [(17, 203, 1)],
    ]
    static let confettiColors: [CGColor] = [rgb(0xD97757), rgb(0xC46686), rgb(0x6A9BCC)]

    static func drawConfetti(_ c: CGContext, _ t: Double) {
        // Burst 1 fires one frame in, when the right hand is up; burst 2 (mirrored, from the
        // left) fires six frames in, at the opposite stomp. Each repeats every 8 frames.
        let cycle = 8 * stompFrame
        let k: CGFloat = 0.42                      // reference px -> mascot units (square ~ half a leg)
        let cellW = 235 * k
        let sq = 12 * k
        for (delay, mirrored) in [(stompFrame, false), (6 * stompFrame, true)] {
            guard t >= delay else { continue }
            let n = floor((t - delay) / cycle)
            let start = delay + n * cycle
            guard start < celebrateDuration else { continue }
            let frame = Int((t - start) / stompFrame)
            guard frame < 8 else { continue }
            let cellX = mirrored ? ClaudeGeo.body.midX + 15 - cellW : ClaudeGeo.body.midX - 15
            let cellY: CGFloat = -40 + burstY[frame] * 0.6
            for (x, y, col) in burstFrames[frame] {
                let lx = mirrored ? cellW - x * k - sq : x * k      // scale(-1, 1) for burst 2
                c.setFillColor(confettiColors[col])
                c.fill(CGRect(x: cellX + lx, y: cellY + y * k, width: sq, height: sq))
            }
        }
    }

    /// Pixel "?" in the mascot's orange, synced to the shrug: it pops up and tips over as the
    /// hands go up, wobbles while the shrug is held, and lands with a little bounce.
    static let questionGlyph = [
        ".###.",
        "#...#",
        "....#",
        "..##.",
        "..#..",
        ".....",
        "..#..",
    ]
    static func drawBubble(_ c: CGContext, _ t: Double) {
        let u = fmod(t, 1.6)
        var hop = 0.0, tilt = 0.0
        if u < 0.16 { hop = sin(u / 0.16 * .pi / 2) }                                  // pop up
        else if u < 0.55 { hop = 1; tilt = 12 * sin((u - 0.16) / 0.39 * 2 * .pi) }    // wobble
        else if u < 0.7 { hop = 1 - power3In(seg(u, 0.55, 0.7)) * 1.25 }               // drop
        else if u < 0.86 { hop = lerp(-0.25, 0, power2Out(seg(u, 0.7, 0.86))) }       // bounce
        let px: CGFloat = 4
        let w = px * 5, h = px * 7
        let origin = CGPoint(x: 114, y: -12 - CGFloat(hop) * 5)
        c.saveGState()
        c.translateBy(x: origin.x + w / 2, y: origin.y + h)          // tip from the bottom dot
        c.rotate(by: rad(CGFloat(tilt)))
        c.translateBy(x: -w / 2, y: -h)
        c.setFillColor(ClaudeInk.clay)
        var rects: [CGRect] = []
        for (r, row) in questionGlyph.enumerated() {
            for (col, ch) in row.enumerated() where ch == "#" {
                rects.append(CGRect(x: CGFloat(col) * px, y: CGFloat(r) * px, width: px, height: px))
            }
        }
        c.beginPath(); c.addRects(rects); c.fillPath()
        c.restoreGState()
    }

}
