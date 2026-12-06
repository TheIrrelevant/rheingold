// ---metadata---
// @file scripts/extract-glyph.swift
// @description Dev only: reads one glyph outline from a local font file with CoreText and writes it as JSON path data (Resources/r-glyph.json); the font file itself never ships (ADR 0005).
// @layer entry
// @depends CoreText, adr/0005-r-glyph-embedded-vector.md, Sources/TouchbarCore/Glyph/GlyphPath.swift (format)
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1c)
// ---metadata---
//
// Usage: swift scripts/extract-glyph.swift <font.otf> <out.json> [character]
// Format: {"source", "unitsPerEm", "bounds": [x, y, w, h], "ops": [[code, ...points]]}
// codes: 0 move x y, 1 line x y, 2 quad cx cy x y, 3 cubic c1x c1y c2x c2y x y, 4 close.

import CoreText
import Foundation

let args = CommandLine.arguments
guard args.count >= 3 else {
    FileHandle.standardError.write("usage: extract-glyph.swift <font> <out.json> [character]\n".data(using: .utf8)!)
    exit(2)
}
let fontURL = URL(fileURLWithPath: args[1])
let outURL = URL(fileURLWithPath: args[2])
let character = args.count > 3 ? args[3] : "R"

guard let descs = CTFontManagerCreateFontDescriptorsFromURL(fontURL as CFURL) as? [CTFontDescriptor],
      let desc = descs.first else {
    FileHandle.standardError.write("cannot read font \(fontURL.path)\n".data(using: .utf8)!)
    exit(1)
}
// Size = units per em, so coordinates are font units.
let probe = CTFontCreateWithFontDescriptor(desc, 1000, nil)
let upm = CGFloat(CTFontGetUnitsPerEm(probe))
let font = CTFontCreateWithFontDescriptor(desc, upm, nil)

var chars = Array(character.utf16)
var glyphs = [CGGlyph](repeating: 0, count: chars.count)
guard CTFontGetGlyphsForCharacters(font, &chars, &glyphs, chars.count),
      let path = CTFontCreatePathForGlyph(font, glyphs[0], nil) else {
    FileHandle.standardError.write("no outline for \(character)\n".data(using: .utf8)!)
    exit(1)
}

func r(_ v: CGFloat) -> Double { (Double(v) * 100).rounded() / 100 }

var ops: [[Double]] = []
path.applyWithBlock { el in
    let p = el.pointee.points
    switch el.pointee.type {
    case .moveToPoint: ops.append([0, r(p[0].x), r(p[0].y)])
    case .addLineToPoint: ops.append([1, r(p[0].x), r(p[0].y)])
    case .addQuadCurveToPoint: ops.append([2, r(p[0].x), r(p[0].y), r(p[1].x), r(p[1].y)])
    case .addCurveToPoint: ops.append([3, r(p[0].x), r(p[0].y), r(p[1].x), r(p[1].y), r(p[2].x), r(p[2].y)])
    case .closeSubpath: ops.append([4])
    @unknown default: break
    }
}

let b = path.boundingBoxOfPath
let name = CTFontCopyPostScriptName(font) as String
let json: [String: Any] = [
    "source": "\(name) \(character)",
    "unitsPerEm": Double(upm),
    "bounds": [r(b.minX), r(b.minY), r(b.width), r(b.height)],
    "ops": ops,
]
let data = try JSONSerialization.data(withJSONObject: json, options: [.sortedKeys])
try data.write(to: outURL, options: .atomic)
print("wrote \(outURL.path): \(name) \(character), \(ops.count) ops")
