// ---metadata---
// @file Sources/TouchbarUI/Bar/MascotDrawing.swift
// @description Draws a host's own mark (MascotArt pixel grid) in its own colours, scaled to fit a rect; the state shows as motion (MascotMotion: idle, working loop, needs-you shake, done hop) and a small state dot, so the mark stays recognisable.
// @layer frontend
// @depends AppKit, TouchbarCore (HostId, MascotArt, MascotState), GenericMascot.swift (state colours), MascotMotion.swift
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: motion per host and state replaces the alpha pulse (slice 1e)
// ---metadata---

import AppKit
import TouchbarCore

enum MascotDrawing {
    /// `elapsed` = seconds since this host entered its current state (one-shot motions restart per state).
    static func draw(_ art: MascotArt, host: HostId, state: MascotState, elapsed: Double, in rect: NSRect) {
        guard let c = NSGraphicsContext.current?.cgContext else { return }
        // Cells snap to half points (whole device pixels at 2x) so the mark stays crisp; at least 1 pt.
        let fit = min(rect.width / CGFloat(art.width), rect.height / CGFloat(art.height))
        let cell = max(1, (fit * 2).rounded(.down) / 2)
        let w = cell * CGFloat(art.width), h = cell * CGFloat(art.height)
        let origin = NSPoint(x: (rect.midX - w / 2).rounded(), y: (rect.midY - h / 2).rounded())
        let pose = MascotMotion.pose(host: host, state: state, elapsed: elapsed)

        c.saveGState()
        // Offset, then scale around the bottom centre so squash keeps the mark on its floor.
        c.translateBy(x: origin.x + w / 2 + pose.dx, y: origin.y + pose.dy)
        c.scaleBy(x: pose.sx, y: pose.sy)
        for (row, cells) in art.cells.enumerated() {
            for (col, key) in cells.enumerated() {
                guard let key, let hex = art.palette[key] else { continue }
                color(hex).setFill()
                // Row 0 is the top row; AppKit's y grows upward.
                NSRect(x: -w / 2 + CGFloat(col) * cell, y: h - CGFloat(row + 1) * cell,
                       width: cell, height: cell).fill()
            }
        }
        c.restoreGState()
        guard state != .ready, pose.dotVisible else { return }
        // State dot at the lower right of the slot's mascot box.
        GenericMascot.color(for: state).setFill()
        NSBezierPath(ovalIn: NSRect(x: rect.maxX - 6, y: rect.minY, width: 6, height: 6)).fill()
    }

    static func color(_ hex: String) -> NSColor {
        var v: UInt64 = 0
        Scanner(string: hex.trimmingCharacters(in: CharacterSet(charactersIn: "#"))).scanHexInt64(&v)
        return NSColor(red: CGFloat((v >> 16) & 0xFF) / 255, green: CGFloat((v >> 8) & 0xFF) / 255,
                       blue: CGFloat(v & 0xFF) / 255, alpha: 1)
    }
}
