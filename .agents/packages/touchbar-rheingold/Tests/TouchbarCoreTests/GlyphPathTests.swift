// ---metadata---
// @file Tests/TouchbarCoreTests/GlyphPathTests.swift
// @description Glyph data decoding: every op code, bad shapes and empty outlines refused.
// @layer business
// @depends TouchbarCore (GlyphPath)
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1c)
// ---metadata---

import Foundation
import Testing
import TouchbarCore

struct GlyphPathTests {
    private func data(_ s: String) -> Data { Data(s.utf8) }

    @Test func decodesEveryOp() throws {
        let g = try #require(GlyphPath.decode(data("""
        {"source":"X R","unitsPerEm":1000,"bounds":[0,0,10,20],
         "ops":[[0,0,0],[1,10,0],[2,10,10,5,20],[3,1,2,3,4,0,0],[4]]}
        """)))
        #expect(g.ops.count == 5)
        #expect(g.ops[2] == .quad(GlyphPoint(x: 10, y: 10), GlyphPoint(x: 5, y: 20)))
        #expect(g.ops.last == .close)
        #expect(g.bounds.height == 20)
    }

    @Test func refusesBadData() {
        #expect(GlyphPath.decode(data(#"{"source":"","bounds":[0,0,10,20],"ops":[[1,2]]}"#)) == nil)
        #expect(GlyphPath.decode(data(#"{"source":"","bounds":[0,0,0,20],"ops":[[4]]}"#)) == nil)
        #expect(GlyphPath.decode(data(#"{"source":"","bounds":[0,0,10,20],"ops":[]}"#)) == nil)
    }
}
