// ---metadata---
// @file Sources/TouchbarUI/Bar/DetailsChips.swift
// @description Details on long-press for every host, the same as upstream touchbar-claude: the caller draws the host's mascot on the left, then chips with a small caps label over a value: MODEL (and effort), CONTEXT (gauge + used/window), PLAN USAGE (first window gauge, reset, other windows; label from the windows, 5H / WEEK for Claude), SESSION (folder, branch, age); without details only SESSION with the state; Cursor shows MODEL and SESSION (no context or limits); green / amber / red gauges.
// @layer frontend
// @depends AppKit, TouchbarCore (HostSummary, HostDetails, ModelName); ported from nokzon/touchbar-claude Sources/Details.swift (DetailsRenderer)
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: one view for all hosts (the user 2026-12-06: the others the same), windows from data, model truncated, no-details SESSION chip (slice L2b)
// license: MIT License, Copyright (c) 2026 Janelle Tan (nokzon/touchbar-claude); full text in THIRD-PARTY-NOTICES.md
// ---metadata---

import AppKit
import TouchbarCore

enum DetailsChips {
    private static let labelFont = NSFont.systemFont(ofSize: 9, weight: .semibold)
    private static let valueFont = NSFont.monospacedDigitSystemFont(ofSize: 11.5, weight: .medium)

    /// `bounds` is the whole bar (unflipped, y up); the mascot is drawn by the caller in the first 46 pt.
    static func draw(_ h: HostSummary, details d: HostDetails?, nowMs: Int64, in bounds: NSRect) {
        guard let c = NSGraphicsContext.current?.cgContext else { return }
        var x = bounds.minX + 54
        // Upstream is a flipped view: label top at 1, value top at 13. Converted to y up.
        let labelY = bounds.maxY - 1 - labelFont.pointSize - 3
        let valueY = bounds.maxY - 13 - valueFont.pointSize - 4
        let gaugeY = bounds.maxY - 13 - 5 - 6
        func chip(_ label: String, width: CGFloat, value: (CGFloat) -> Void) {
            text(label, labelFont, NSColor(white: 1, alpha: 0.45), at: NSPoint(x: x, y: labelY))
            value(x)
            c.setFillColor(CGColor(gray: 1, alpha: 0.15))
            c.fill(CGRect(x: x + width - 8, y: bounds.minY + 5, width: 1, height: bounds.height - 10))
            x += width
        }

        guard let d else {
            // No reader for this host (Cursor): Level 1 facts in the same chip style.
            chip("SESSION", width: bounds.maxX - x) { x in
                let since = Self.age(nowMs - h.focus.phaseSince)
                text("\(h.focus.folderName) · \(h.state.label) \(since)", valueFont, .white,
                     at: NSPoint(x: x, y: valueY), maxWidth: bounds.maxX - x - 4)
            }
            return
        }

        let effort = d.effort ?? ""
        chip(effort.isEmpty ? "MODEL" : "MODEL · \(effort.uppercased())", width: 108) { x in
            text(d.model.map(ModelName.pretty) ?? "-", valueFont, .white, at: NSPoint(x: x, y: valueY), maxWidth: 100)
        }

        if let used = d.contextUsed {
            chip("CONTEXT", width: 116) { x in
                let limit = d.contextWindow ?? 200_000
                gauge(c, x: x, y: gaugeY, pct: Double(used) / Double(limit))
                text("\(HostDetails.tokens(used))/\(HostDetails.tokens(limit))", valueFont, .white,
                     at: NSPoint(x: x + 38, y: valueY))
            }
        }

        if let first = d.limits.first {
            let names = d.limits.map { w in w.minutes == 10080 ? "WEEK" : w.label.uppercased() }
            chip("PLAN USAGE (\(names.joined(separator: " · ")))", width: 172) { x in
                gauge(c, x: x, y: gaugeY, pct: first.usedPercent / 100)
                var s = "\(Int(first.usedPercent.rounded()))%"
                if let r = first.resetsAt { s += " ↻" + resetIn(r, now: nowMs) }
                for w in d.limits.dropFirst() { s += " · \(Int(w.usedPercent.rounded()))%" }
                text(s, valueFont, .white, at: NSPoint(x: x + 38, y: valueY))
            }
        }

        chip("SESSION", width: bounds.maxX - x) { x in
            var parts: [String] = []
            let project = h.focus.folderName
            if !project.isEmpty { parts.append(project + (d.branch.map { " (\($0))" } ?? "")) }
            if let s = d.startedAt { parts.append(Self.age(nowMs - s)) }
            text(parts.joined(separator: " · "), valueFont, .white, at: NSPoint(x: x, y: valueY),
                 maxWidth: bounds.maxX - x - 4)
        }
    }

    private static func age(_ ms: Int64) -> String {
        let m = Int(max(0, ms) / 60_000)
        return m >= 60 ? "\(m / 60)h\(m % 60)m" : "\(m)m"
    }

    private static func resetIn(_ ms: Int64, now: Int64) -> String {
        let s = Double(max(0, ms - now)) / 1000
        return s >= 3600 ? "\(Int(s / 3600))h\(Int(s.truncatingRemainder(dividingBy: 3600) / 60))m" : "\(Int(s / 60))m"
    }

    static func gauge(_ c: CGContext, x: CGFloat, y: CGFloat, pct: Double, width w: CGFloat = 32) {
        let h: CGFloat = 6
        c.setFillColor(CGColor(gray: 1, alpha: 0.18))
        c.fill(CGRect(x: x, y: y, width: w, height: h))
        let p = min(1, max(0, pct))
        let color: CGColor = p < 0.6 ? CGColor(srgbRed: 0.55, green: 0.82, blue: 0.49, alpha: 1)
            : p < 0.85 ? CGColor(srgbRed: 0.95, green: 0.76, blue: 0.31, alpha: 1)
            : CGColor(srgbRed: 0.91, green: 0.40, blue: 0.36, alpha: 1)
        c.setFillColor(color)
        c.fill(CGRect(x: x, y: y, width: max(1, w * CGFloat(p)), height: h))
    }

    private static func text(_ s: String, _ f: NSFont, _ col: NSColor, at p: NSPoint,
                             maxWidth: CGFloat = .greatestFiniteMagnitude) {
        let para = NSMutableParagraphStyle()
        para.lineBreakMode = .byTruncatingTail
        let a = NSAttributedString(string: s, attributes: [.font: f, .foregroundColor: col, .paragraphStyle: para])
        if maxWidth < .greatestFiniteMagnitude {
            a.draw(with: NSRect(x: p.x, y: p.y, width: maxWidth, height: f.pointSize + 5),
                   options: [.usesLineFragmentOrigin, .truncatesLastVisibleLine])
        } else {
            a.draw(at: p)
        }
    }
}
