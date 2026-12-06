// ---metadata---
// @file Sources/TouchbarUI/Bar/BarView.swift
// @description The full bar: one slot per host in the snapshot (mascot, count badge, folder and state text, turn time, ctx % when one host is known) sharing the width; tap a slot to jump to its session, long-press for Level 2 details (DetailsChips, every host), "No agent sessions" when empty.
// @layer frontend
// @depends AppKit, TouchbarCore (Snapshot, HostSummary), GenericMascot.swift, MascotDrawing.swift, DetailsChips.swift, ARCHITECTURE.md section 10 (bar layout)
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: every host's details as upstream with its own mascot (slice L2b)
// ---metadata---

import AppKit
import TouchbarCore

public final class BarView: NSView {
    public static let width: CGFloat = 600

    public var snapshot: Snapshot = .empty { didSet { needsDisplay = true } }
    /// Seconds since launch, for animation; epoch ms for turn durations.
    public var clock: (t: Double, nowMs: Int64) = (0, 0)
    public var onTapHost: ((HostSummary) -> Void)?
    public var onLongPressHost: ((HostSummary) -> Void)?
    /// Details mode (Level 2): the host whose details cover the bar; a tap closes it.
    public var detailsHost: HostId? { didSet { needsDisplay = true } }
    public var onCloseDetails: (() -> Void)?
    /// Cached Level 2 details of a slot's focus session (nil = none).
    public var detailsFor: (HostSummary) -> HostDetails? = { _ in nil }
    /// Each host's own mark (Resources/mascots.json); a host without one gets the generic block.
    public var mascots: [HostId: MascotArt] = [:]
    /// When each host entered its current state (seconds on `clock.t`), so animations restart per state.
    private var stateSince: [HostId: (MascotState, Double)] = [:]

    public init() {
        super.init(frame: NSRect(x: 0, y: 0, width: Self.width, height: 30))
        let tap = NSClickGestureRecognizer(target: self, action: #selector(tapped(_:)))
        tap.allowedTouchTypes = .direct
        addGestureRecognizer(tap)
        let press = NSPressGestureRecognizer(target: self, action: #selector(pressed(_:)))
        press.allowedTouchTypes = .direct
        press.minimumPressDuration = 0.5
        addGestureRecognizer(press)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { nil }

    public override var intrinsicContentSize: NSSize { NSSize(width: Self.width, height: 30) }

    private func slotRect(_ i: Int, of n: Int) -> NSRect {
        let w = bounds.width / CGFloat(max(n, 1))
        return NSRect(x: CGFloat(i) * w, y: 0, width: w, height: bounds.height)
    }

    private func host(at p: NSPoint) -> HostSummary? {
        let hosts = snapshot.hosts
        return hosts.enumerated().first { slotRect($0.offset, of: hosts.count).contains(p) }?.element
    }

    /// The finger-up that ends a long-press also reads as a tap; ignore it (as upstream does).
    private var swallowTap = false

    @objc private func tapped(_ g: NSClickGestureRecognizer) {
        if swallowTap { swallowTap = false; return }
        if detailsHost != nil { onCloseDetails?(); return }
        if let h = host(at: g.location(in: self)) { onTapHost?(h) }
    }

    @objc private func pressed(_ g: NSPressGestureRecognizer) {
        guard g.state == .began, let h = host(at: g.location(in: self)) else { return }
        swallowTap = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { [weak self] in self?.swallowTap = false }
        if detailsHost != nil { onCloseDetails?() } else { onLongPressHost?(h) }
    }

    public override func draw(_ dirtyRect: NSRect) {
        guard !snapshot.isEmpty else {
            drawText("No agent sessions", at: NSPoint(x: 10, y: 8), color: .secondaryLabelColor, bold: false)
            return
        }
        if let id = detailsHost, let h = snapshot.hosts.first(where: { $0.host == id }) {
            // Same as upstream touchbar-claude for every host: its mascot on the left, chips to the right.
            drawMascot(h, in: NSRect(x: 0, y: 0, width: 46, height: bounds.height))
            DetailsChips.draw(h, details: detailsFor(h), nowMs: clock.nowMs, in: bounds)
            return
        }
        let n = snapshot.hosts.count
        for (i, h) in snapshot.hosts.enumerated() {
            drawSlot(h, in: slotRect(i, of: n).insetBy(dx: 4, dy: 0), wide: n == 1)
        }
    }

    /// The host's mascot in the left 40 pt of `r` (full bar height).
    private func drawMascot(_ h: HostSummary, in r: NSRect) {
        if stateSince[h.host]?.0 != h.state { stateSince[h.host] = (h.state, clock.t) }
        let elapsed = clock.t - (stateSince[h.host]?.1 ?? clock.t)
        // Every mark gets the full bar height (24 pt); wide marks may use up to 40 pt of width.
        let box = NSRect(x: r.minX, y: r.minY + 3, width: 40, height: 24)
        if h.host == .claude {
            // Claude: the animated mascot ported from upstream touchbar-claude (MIT).
            ClaudeMascot.draw(state: h.state, elapsed: elapsed, in: NSRect(x: r.minX, y: r.minY, width: 40, height: r.height))
        } else if let art = mascots[h.host] {
            MascotDrawing.draw(art, host: h.host, state: h.state, elapsed: elapsed, in: box)
        } else {
            GenericMascot.draw(state: h.state, t: clock.t, in: box)
        }
    }

    private func drawSlot(_ h: HostSummary, in r: NSRect, wide: Bool) {
        drawMascot(h, in: r)
        var x = r.minX + 44
        if h.count > 1 {
            x += drawText("x\(h.count)", at: NSPoint(x: x, y: 8), color: .secondaryLabelColor, bold: false) + 6
        }
        var line = "\(h.host.displayName) - \(h.state.label)"
        if !h.focus.folderName.isEmpty { line = "\(h.focus.folderName) - \(h.state.label)" }
        x += drawText(line, at: NSPoint(x: x, y: 8), color: GenericMascot.color(for: h.state), bold: true, maxX: r.maxX) + 8
        if wide, let pct = detailsFor(h)?.contextPercent {
            x += drawText("ctx \(pct)%", at: NSPoint(x: x, y: 8), color: .secondaryLabelColor, bold: false, maxX: r.maxX) + 8
        }
        if wide, h.state == .working, let start = h.focus.turnStartedAt {
            var extra = Self.duration(ms: clock.nowMs - start)
            if let tool = h.focus.tool { extra = "\(tool) - \(extra)" }
            drawText(extra, at: NSPoint(x: x, y: 8), color: .secondaryLabelColor, bold: false, maxX: r.maxX)
        }
    }

    @discardableResult
    private func drawText(_ s: String, at p: NSPoint, color: NSColor, bold: Bool, maxX: CGFloat? = nil) -> CGFloat {
        let font = NSFont.systemFont(ofSize: 13, weight: bold ? .semibold : .regular)
        let text = NSAttributedString(string: s, attributes: [.font: font, .foregroundColor: color])
        let limit = (maxX ?? bounds.maxX) - p.x
        guard limit > 12 else { return 0 }
        let width = min(text.size().width, limit)
        text.draw(with: NSRect(x: p.x, y: p.y, width: width, height: 18),
                  options: [.usesLineFragmentOrigin, .truncatesLastVisibleLine])
        return width
    }

    static func duration(ms: Int64) -> String {
        let s = max(ms, 0) / 1000
        return s < 60 ? "\(s)s" : "\(s / 60)m \(s % 60)s"
    }
}
