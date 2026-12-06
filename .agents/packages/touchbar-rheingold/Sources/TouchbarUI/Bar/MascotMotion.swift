// ---metadata---
// @file Sources/TouchbarUI/Bar/MascotMotion.swift
// @description Motion for the pixel-art host marks (Codex, Cursor, Pi), mirroring the Claude mascot's four moods: quiet idle, a working loop, an attention shake and a one-shot done hop. Pure maths: host, state and seconds in the state give an offset and a squash; the mark itself is never redrawn as new poses.
// @layer frontend
// @depends TouchbarCore (HostId, MascotState)
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1e, the user: give the other mascots their own motion)
// ---metadata---

import Foundation
import TouchbarCore

/// How to place the mark this frame: offset in points (y up) and a scale anchored at the bottom centre.
struct MascotPose: Equatable {
    var dx: CGFloat = 0
    var dy: CGFloat = 0
    var sx: CGFloat = 1
    var sy: CGFloat = 1
    /// False hides the state dot this frame (needs-you blinks it).
    var dotVisible = true
}

enum MascotMotion {
    /// The bar leaves about 3 pt above and below a 24 pt mark; offsets stay inside that.
    static let headroom: CGFloat = 3

    static func pose(host: HostId, state: MascotState, elapsed e: Double) -> MascotPose {
        var p: MascotPose
        switch state {
        case .ready: p = idle(host, e)
        case .working: p = working(host, e)
        case .needsYou: p = attention(e)
        case .done: p = done(e)
        }
        p.dx = snap(p.dx)
        p.dy = snap(min(max(p.dy, -headroom), headroom))
        return p
    }

    /// Ready: slow and quiet. The ball breathes, the others bob one point now and then.
    private static func idle(_ host: HostId, _ e: Double) -> MascotPose {
        var p = MascotPose()
        if host == .cursor {
            let b = CGFloat(sin(e * 1.6)) * 0.04
            p.sx = 1 + b
            p.sy = 1 - b
        } else {
            p.dy = (e.truncatingRemainder(dividingBy: 2.4) < 0.4) ? 1 : 0
        }
        return p
    }

    /// Working: each host has its own loop.
    private static func working(_ host: HostId, _ e: Double) -> MascotPose {
        var p = MascotPose()
        switch host {
        case .cursor:
            // Bouncing ball: arc up, squash on contact.
            let phase = (e * 1.8).truncatingRemainder(dividingBy: 1)
            let h = CGFloat(sin(phase * .pi))
            p.dy = h * headroom
            if h < 0.2 {
                let squash = (0.2 - h) / 0.2 * 0.14
                p.sx = 1 + squash
                p.sy = 1 - squash
            } else {
                p.sx = 1 - 0.04 * h
                p.sy = 1 + 0.04 * h
            }
        case .pi:
            // Steps side to side with a small hop on each step.
            let step = Int(e * 3) % 4
            p.dx = [0, 2, 0, -2][step]
            p.dy = (e * 3).truncatingRemainder(dividingBy: 1) < 0.5 ? 1 : 0
        case .codex, .claude:
            // Busy typing: quick one-point bob with a slight lean back and forth.
            p.dy = Int(e * 8) % 2 == 0 ? 1 : 0
            p.dx = Int(e * 2) % 2 == 0 ? 0.5 : -0.5
        }
        return p
    }

    /// Needs you: a short side-to-side shake every 1.6 s, and the dot blinks.
    private static func attention(_ e: Double) -> MascotPose {
        var p = MascotPose()
        let local = e.truncatingRemainder(dividingBy: 1.6)
        if local < 0.6 { p.dx = CGFloat(sin(local * 40)) * 2 }
        p.dotVisible = Int(e * 2.5) % 2 == 0
        return p
    }

    /// Done: two happy hops (the second smaller), then still.
    private static func done(_ e: Double) -> MascotPose {
        var p = MascotPose()
        let hops: [(start: Double, height: CGFloat)] = [(0, headroom), (0.45, headroom * 0.5)]
        for hop in hops where e >= hop.start && e < hop.start + 0.4 {
            let t = (e - hop.start) / 0.4
            p.dy = CGFloat(sin(t * .pi)) * hop.height
            if t < 0.15 || t > 0.85 {
                p.sx = 1.08
                p.sy = 0.92
            }
        }
        return p
    }

    private static func snap(_ v: CGFloat) -> CGFloat { (v * 2).rounded() / 2 }
}
