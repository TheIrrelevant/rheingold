// ---metadata---
// @file scripts/extract-mascots.swift
// @description Dev only: builds Resources/mascots.json, one pixel grid per host from its own mark: Claude Code's CLI mascot (Clawd, from its block-character art), Pi's logo (already a 4 x 4 pixel grid), Cursor's and OpenAI's (Codex) logos rasterised from their SVGs.
// @layer entry
// @depends AppKit (SVG rasterising), Sources/TouchbarCore/Mascot/MascotArt.swift (format)
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1e)
// ---metadata---
//
// Usage: swift scripts/extract-mascots.swift <svg-folder with cursor.svg, openai.svg> <out.json>
// Format: {"<host>": {"width", "height", "palette": {"<char>": "#rrggbb"}, "rows": ["..."]}}; "." is empty.

import AppKit

let args = CommandLine.arguments
guard args.count >= 3 else { print("usage: extract-mascots.swift <svg-folder> <out.json>"); exit(2) }
let svgDir = URL(fileURLWithPath: args[1])

/// Claude Code's welcome mascot as the CLI prints it; each glyph is 2 x 2 pixels (quadrant blocks).
func clawd() -> [String: Any] {
    let art = [" ▐▛███▜▌ ", "▝▜█████▛▘", "  ▘▘ ▝▝  "]
    // Quadrants per glyph: upper-left, upper-right, lower-left, lower-right.
    let quads: [Character: [Bool]] = [
        " ": [false, false, false, false], "█": [true, true, true, true],
        "▐": [false, true, false, true], "▌": [true, false, true, false],
        "▛": [true, true, true, false], "▜": [true, true, false, true],
        "▘": [true, false, false, false], "▝": [false, true, false, false],
    ]
    var rows: [String] = []
    for line in art {
        var top = "", bottom = ""
        for ch in line {
            let q = quads[ch] ?? [false, false, false, false]
            top += (q[0] ? "a" : ".") + (q[1] ? "a" : ".")
            bottom += (q[2] ? "a" : ".") + (q[3] ? "a" : ".")
        }
        // A terminal cell is about twice as tall as wide, so each quadrant pixel is 1 wide x 2 tall.
        rows += [top, top, bottom, bottom]
    }
    while let last = rows.last, !last.contains("a") { rows.removeLast() }
    return ["width": rows[0].count, "height": rows.count, "palette": ["a": "#DA7758"], "rows": rows]
}

/// Pi's logo is a 4 x 4 grid of squares (cells of 117.36 units from 165.29 in an 800 box).
func pi() -> [String: Any] {
    // From pi.dev/logo-auto.svg: pink top bar with a stub, blue left leg with a step, yellow right leg.
    let rows = ["aaa.", "b.a.", "bb.c", "b..c"]
    return ["width": 4, "height": 4, "palette": ["a": "#F09082", "b": "#4D9ABF", "c": "#F1BE58"], "rows": rows]
}

/// Rasterises a one-colour SVG mark to an n x n grid (alpha >= 0.45 counts as ink).
func raster(_ file: String, size n: Int, color: String) -> [String: Any] {
    guard let image = NSImage(contentsOf: svgDir.appendingPathComponent(file)) else {
        print("cannot read \(file)"); exit(1)
    }
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: n, pixelsHigh: n, bitsPerSample: 8,
                               samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
                               colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    image.draw(in: NSRect(x: 0, y: 0, width: n, height: n))
    NSGraphicsContext.restoreGraphicsState()
    var rows: [String] = []
    for y in 0..<n {
        var row = ""
        for x in 0..<n { row += (rep.colorAt(x: x, y: y)?.alphaComponent ?? 0) >= 0.45 ? "a" : "." }
        rows.append(row)
    }
    return ["width": n, "height": n, "palette": ["a": color], "rows": rows]
}

let out: [String: Any] = [
    "claude": clawd(),
    "codex": raster("openai.svg", size: 14, color: "#FFFFFF"),
    "cursor": raster("cursor.svg", size: 14, color: "#FFFFFF"),
    "pi": pi(),
]
let data = try JSONSerialization.data(withJSONObject: out, options: [.prettyPrinted, .sortedKeys])
try data.write(to: URL(fileURLWithPath: args[2]))
for (host, value) in out.sorted(by: { $0.key < $1.key }) {
    print("== \(host)")
    ((value as! [String: Any])["rows"] as! [String]).forEach { print($0) }
}
