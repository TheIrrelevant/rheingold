// ---metadata---
// @file Sources/TouchbarCore/Glyph/GlyphPath.swift
// @description The R outline as plain data (move / line / quad / cubic / close in font units) and its decoder for Resources/r-glyph.json; drawing happens in the UI layer.
// @layer business
// @depends Foundation, scripts/extract-glyph.swift (writer), adr/0005-r-glyph-embedded-vector.md
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1c)
// ---metadata---

import Foundation

public struct GlyphPoint: Equatable, Sendable {
    public var x: Double
    public var y: Double

    public init(x: Double, y: Double) {
        self.x = x
        self.y = y
    }
}

public enum GlyphOp: Equatable, Sendable {
    case move(GlyphPoint)
    case line(GlyphPoint)
    case quad(GlyphPoint, GlyphPoint)
    case cubic(GlyphPoint, GlyphPoint, GlyphPoint)
    case close
}

public struct GlyphPath: Equatable, Sendable {
    public var source: String
    /// Outline bounds in font units: x, y, width, height.
    public var bounds: (x: Double, y: Double, width: Double, height: Double)
    public var ops: [GlyphOp]

    public static func == (a: GlyphPath, b: GlyphPath) -> Bool {
        a.source == b.source && a.ops == b.ops
            && a.bounds.x == b.bounds.x && a.bounds.y == b.bounds.y
            && a.bounds.width == b.bounds.width && a.bounds.height == b.bounds.height
    }

    /// Nil for malformed data or an empty outline.
    public static func decode(_ data: Data) -> GlyphPath? {
        guard let dto = try? JSONDecoder().decode(DTO.self, from: data),
              dto.bounds.count == 4, dto.bounds[2] > 0, dto.bounds[3] > 0
        else { return nil }
        var ops: [GlyphOp] = []
        for raw in dto.ops {
            guard let op = Self.op(raw) else { return nil }
            ops.append(op)
        }
        guard !ops.isEmpty else { return nil }
        let b = dto.bounds
        return GlyphPath(source: dto.source, bounds: (b[0], b[1], b[2], b[3]), ops: ops)
    }

    private static func op(_ v: [Double]) -> GlyphOp? {
        guard let code = v.first else { return nil }
        func p(_ i: Int) -> GlyphPoint { GlyphPoint(x: v[i], y: v[i + 1]) }
        switch (code, v.count) {
        case (0, 3): return .move(p(1))
        case (1, 3): return .line(p(1))
        case (2, 5): return .quad(p(1), p(3))
        case (3, 7): return .cubic(p(1), p(3), p(5))
        case (4, 1): return .close
        default: return nil
        }
    }

    private struct DTO: Decodable {
        let source: String
        let bounds: [Double]
        let ops: [[Double]]
    }
}
