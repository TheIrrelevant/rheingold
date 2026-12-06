// ---metadata---
// @file Tests/TouchbarCoreTests/MascotArtTests.swift
// @description Mascot data decoding: known hosts with valid grids load, row 0 is the top row, malformed entries and unknown hosts are skipped.
// @layer business
// @depends TouchbarCore (MascotArt)
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1e)
// ---metadata---

import Foundation
import Testing
import TouchbarCore

struct MascotArtTests {
    @Test func decodesValidHostsOnly() {
        let json = """
        {"pi": {"width": 2, "height": 2, "palette": {"a": "#F09082"}, "rows": ["a.", ".a"]},
         "codex": {"width": 3, "height": 1, "palette": {"a": "#FFFFFF"}, "rows": ["aa"]},
         "cursor": {"width": 1, "height": 1, "palette": {}, "rows": ["b"]},
         "vim": {"width": 1, "height": 1, "palette": {"a": "#000000"}, "rows": ["a"]}}
        """
        let arts = MascotArt.decodeAll(Data(json.utf8))
        #expect(Set(arts.keys) == [.pi])
        #expect(arts[.pi]?.cells == [["a", nil], [nil, "a"]])
        #expect(MascotArt.decodeAll(Data("nope".utf8)).isEmpty)
    }
}
