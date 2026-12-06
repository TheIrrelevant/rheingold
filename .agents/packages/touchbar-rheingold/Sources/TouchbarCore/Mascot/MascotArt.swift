// ---metadata---
// @file Sources/TouchbarCore/Mascot/MascotArt.swift
// @description One host's mascot as pixel data (grid rows, palette of hex colours) and the decoder for Resources/mascots.json (written by scripts/extract-mascots.swift).
// @layer business
// @depends Contract/SessionRecord.swift (HostId)
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1e)
// ---metadata---

import Foundation

public struct MascotArt: Equatable, Sendable {
    public var width: Int
    public var height: Int
    /// Row 0 is the top row; each cell is a palette key or nil (empty).
    public var cells: [[String?]]
    /// Palette key to "#rrggbb".
    public var palette: [String: String]

    /// Decodes every host found in the file; unknown hosts and malformed entries are skipped.
    public static func decodeAll(_ data: Data) -> [HostId: MascotArt] {
        guard let raw = try? JSONDecoder().decode([String: DTO].self, from: data) else { return [:] }
        var out: [HostId: MascotArt] = [:]
        for (key, dto) in raw {
            guard let host = HostId(rawValue: key), let art = dto.art else { continue }
            out[host] = art
        }
        return out
    }

    private struct DTO: Decodable {
        let width: Int
        let height: Int
        let palette: [String: String]
        let rows: [String]

        var art: MascotArt? {
            guard width > 0, height > 0, rows.count == height, rows.allSatisfy({ $0.count == width }) else { return nil }
            let cells = rows.map { row in row.map { ch -> String? in ch == "." ? nil : String(ch) } }
            guard cells.joined().allSatisfy({ $0 == nil || palette[$0!] != nil }) else { return nil }
            return MascotArt(width: width, height: height, cells: cells, palette: palette)
        }
    }
}
