// ---metadata---
// @file Sources/TouchbarUI/Tray/RTrayView.swift
// @description The Control Strip tray item and the menu bar image: the white Warbler R from the glyph data, a system serif R as fallback; tap and long-press call closures.
// @layer frontend
// @depends AppKit, TouchbarCore (GlyphPath), GlyphDrawing.swift, adr/0005-r-glyph-embedded-vector.md
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: Warbler Banner Regular R from the glyph data, serif fallback (slice 1c)
// ---metadata---

import AppKit
import TouchbarCore

public final class RTrayView: NSView {
    public var onTap: (() -> Void)?
    public var onLongPress: (() -> Void)?

    public static let width: CGFloat = 40
    /// The Warbler R outline (Resources/r-glyph.json), set by the entry at launch; nil draws the serif fallback.
    public static var glyph: GlyphPath?

    public init() {
        super.init(frame: NSRect(x: 0, y: 0, width: Self.width, height: 30))
        let tap = NSClickGestureRecognizer(target: self, action: #selector(tapped))
        tap.allowedTouchTypes = .direct
        addGestureRecognizer(tap)
        let hold = NSPressGestureRecognizer(target: self, action: #selector(held(_:)))
        hold.allowedTouchTypes = .direct
        hold.minimumPressDuration = 0.5
        addGestureRecognizer(hold)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { nil }

    public override var intrinsicContentSize: NSSize { NSSize(width: Self.width, height: 30) }

    @objc private func tapped() { onTap?() }

    @objc private func held(_ g: NSPressGestureRecognizer) {
        if g.state == .began { onLongPress?() }
    }

    public override func draw(_ dirtyRect: NSRect) {
        if let glyph = Self.glyph {
            NSColor.white.setFill()
            GlyphDrawing.path(glyph, height: 16, in: bounds).fill()
            return
        }
        let text = NSAttributedString(string: "R", attributes: [
            .font: Self.serifFont(size: 20),
            .foregroundColor: NSColor.white,
        ])
        let size = text.size()
        text.draw(at: NSPoint(x: (bounds.width - size.width) / 2, y: (bounds.height - size.height) / 2))
    }

    /// Bold system serif: the R placeholder until the Warbler glyph (slice 1c).
    static func serifFont(size: CGFloat) -> NSFont {
        let base = NSFont.systemFont(ofSize: size, weight: .bold)
        guard let serif = base.fontDescriptor.withDesign(.serif) else { return base }
        return NSFont(descriptor: serif, size: size) ?? base
    }

    /// Menu bar R as a template image, sized like the system icons (18 pt box, cap height about 12 pt,
    /// medium weight) so macOS tints it for light and dark menu bars.
    public static func menuBarImage() -> NSImage {
        let box = NSSize(width: 16, height: 18)
        let glyph = Self.glyph
        let image = NSImage(size: box, flipped: false) { rect in
            if let glyph {
                NSColor.black.setFill()
                GlyphDrawing.path(glyph, height: 13, in: rect).fill()
                return true
            }
            let base = NSFont.systemFont(ofSize: 16, weight: .medium)
            let desc = base.fontDescriptor.withDesign(.serif)
            let font = desc.flatMap { NSFont(descriptor: $0, size: 16) } ?? base
            let text = NSAttributedString(string: "R", attributes: [.font: font, .foregroundColor: NSColor.black])
            let w = text.size().width
            // Centre the cap height, not the line box: the baseline sits at (height - capHeight) / 2,
            // and draw(at:) places the line box bottom, which is `descender` below the baseline.
            let baseline = (rect.height - font.capHeight) / 2
            text.draw(at: NSPoint(x: (rect.width - w) / 2, y: baseline + font.descender))
            return true
        }
        image.isTemplate = true
        return image
    }
}
