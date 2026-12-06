// ---metadata---
// @file scripts/pixelate-image.swift
// @description Dev only: turns a mascot picture (PNG / JPEG on a light background) into one host entry of Resources/mascots.json: crops to the figure, downsamples to a target height, drops the background, quantises to a small palette.
// @layer entry
// @depends AppKit, Sources/TouchbarCore/Mascot/MascotArt.swift (format)
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1e, the user's pictures)
// ---metadata---
//
// Usage: swift scripts/pixelate-image.swift <image> <host> <height> <mascots.json>

import AppKit

let a = CommandLine.arguments
guard a.count >= 5, let target = Int(a[3]), let image = NSImage(contentsOfFile: a[1]),
      let tiff = image.tiffRepresentation, let src = NSBitmapImageRep(data: tiff) else {
    print("usage: pixelate-image.swift <image> <host> <height> <mascots.json>"); exit(2)
}
let W = src.pixelsWide, H = src.pixelsHigh

/// Background = near white and low saturation, or transparent.
func isBackground(_ c: NSColor) -> Bool {
    let c = c.usingColorSpace(.deviceRGB) ?? c
    if c.alphaComponent < 0.5 { return true }
    return c.redComponent > 0.9 && c.greenComponent > 0.9 && c.blueComponent > 0.9
}

var minX = W, minY = H, maxX = -1, maxY = -1
for y in 0..<H { for x in 0..<W where !isBackground(src.colorAt(x: x, y: y) ?? .white) {
    minX = min(minX, x); maxX = max(maxX, x); minY = min(minY, y); maxY = max(maxY, y)
} }
guard maxX >= 0 else { print("no figure found"); exit(1) }
let boxW = maxX - minX + 1, boxH = maxY - minY + 1
let step = Double(boxH) / Double(target)
let outW = max(1, Int((Double(boxW) / step).rounded()))

// Each output cell: the most common non-background colour in its source block (majority keeps edges crisp).
var cells: [[String?]] = []
var palette: [String: String] = [:]
var keyOf: [String: String] = [:]
let keys = Array("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789")
for row in 0..<target {
    var line: [String?] = []
    for col in 0..<outW {
        var counts: [String: Int] = [:], bg = 0
        let x0 = minX + Int(Double(col) * step), x1 = min(maxX, minX + Int(Double(col + 1) * step) - 1)
        let y0 = minY + Int(Double(row) * step), y1 = min(maxY, minY + Int(Double(row + 1) * step) - 1)
        for y in y0...max(y0, y1) { for x in x0...max(x0, x1) {
            let c = (src.colorAt(x: x, y: y) ?? .white).usingColorSpace(.deviceRGB) ?? .white
            if isBackground(c) { bg += 1; continue }
            // Quantise to 4 levels per channel so similar shades share one palette entry.
            let q = { (v: CGFloat) in Int((v * 3).rounded()) * 85 }
            counts[String(format: "#%02X%02X%02X", q(c.redComponent), q(c.greenComponent), q(c.blueComponent)), default: 0] += 1
        } }
        let ink = counts.values.reduce(0, +)
        guard ink > bg, let hex = counts.max(by: { $0.value < $1.value })?.key else { line.append(nil); continue }
        if keyOf[hex] == nil {
            guard keyOf.count < keys.count else { line.append(nil); continue }
            let k = String(keys[keyOf.count]); keyOf[hex] = k; palette[k] = hex
        }
        line.append(keyOf[hex])
    }
    cells.append(line)
}

let rows = cells.map { $0.map { $0 ?? "." }.joined() }
let url = URL(fileURLWithPath: a[4])
var all = (try? JSONSerialization.jsonObject(with: Data(contentsOf: url))) as? [String: Any] ?? [:]
all[a[2]] = ["width": outW, "height": target, "palette": palette, "rows": rows]
try JSONSerialization.data(withJSONObject: all, options: [.prettyPrinted, .sortedKeys]).write(to: url)
print("\(a[2]): \(outW)x\(target), \(palette.count) colours")
rows.forEach { print($0) }
