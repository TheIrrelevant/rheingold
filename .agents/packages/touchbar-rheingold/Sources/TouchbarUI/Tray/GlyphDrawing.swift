// ---metadata---
// @file Sources/TouchbarUI/Tray/GlyphDrawing.swift
// @description Turns the Core GlyphPath (font units) into an NSBezierPath scaled to a target height and centred in a rect.
// @layer frontend
// @depends AppKit, TouchbarCore (GlyphPath)
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1c)
// ---metadata---

import AppKit
import TouchbarCore

enum GlyphDrawing {
    /// The outline scaled so its bounds are `height` points tall, centred in `rect`.
    static func path(_ glyph: GlyphPath, height: CGFloat, in rect: NSRect) -> NSBezierPath {
        let b = glyph.bounds
        let scale = height / CGFloat(b.height)
        let width = CGFloat(b.width) * scale
        let ox = rect.midX - width / 2 - CGFloat(b.x) * scale
        let oy = rect.midY - height / 2 - CGFloat(b.y) * scale
        func pt(_ p: GlyphPoint) -> NSPoint {
            NSPoint(x: ox + CGFloat(p.x) * scale, y: oy + CGFloat(p.y) * scale)
        }
        let path = NSBezierPath()
        var current = NSPoint.zero
        for op in glyph.ops {
            switch op {
            case .move(let p):
                current = pt(p)
                path.move(to: current)
            case .line(let p):
                current = pt(p)
                path.line(to: current)
            case .quad(let c, let p):
                // Quadratic to cubic: control points at two thirds toward the quad control point.
                let q = pt(c), end = pt(p)
                let c1 = NSPoint(x: current.x + 2 / 3 * (q.x - current.x), y: current.y + 2 / 3 * (q.y - current.y))
                let c2 = NSPoint(x: end.x + 2 / 3 * (q.x - end.x), y: end.y + 2 / 3 * (q.y - end.y))
                path.curve(to: end, controlPoint1: c1, controlPoint2: c2)
                current = end
            case .cubic(let c1, let c2, let p):
                current = pt(p)
                path.curve(to: current, controlPoint1: pt(c1), controlPoint2: pt(c2))
            case .close:
                path.close()
            }
        }
        return path
    }
}
