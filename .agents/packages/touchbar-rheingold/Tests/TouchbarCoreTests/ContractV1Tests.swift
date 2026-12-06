// ---metadata---
// @file Tests/TouchbarCoreTests/ContractV1Tests.swift
// @description Contract v1 decoding: full record, unknown fields and phases, wrong version, unknown host.
// @layer business
// @depends TouchbarCore (ContractV1)
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1b.1)
// ---metadata---

import Foundation
import Testing
@testable import TouchbarCore

struct ContractV1Tests {
    private func json(_ s: String) -> Data { Data(s.utf8) }

    @Test func decodesAFullRecord() throws {
        let r = try #require(ContractV1.decode(json("""
        {"v":1,"host":"codex","session":"abc","cwd":"/x/ExampleApp","phase":"waiting",
         "phaseSince":10,"turnStartedAt":5,"updatedAt":12,"tool":"Bash","child":true,
         "origin":{"bundleId":"com.example","pids":[42,7]},"transcript":"/t.jsonl","future":1}
        """)))
        #expect(r.host == .codex)
        #expect(r.phase == .waiting)
        #expect(r.turnStartedAt == 5)
        #expect(r.child)
        #expect(r.origin == Origin(bundleId: "com.example", pids: [42, 7]))
        #expect(r.folderName == "ExampleApp")
    }

    @Test func unknownPhaseIsIdleAndOptionalsDefault() throws {
        let r = try #require(ContractV1.decode(json("""
        {"v":1,"host":"pi","session":"s","cwd":"/","phase":"thinking","phaseSince":1,"turnStartedAt":null,"updatedAt":1}
        """)))
        #expect(r.phase == .idle)
        #expect(r.child == false)
        #expect(r.origin == nil)
    }

    @Test func rejectsOtherVersionsAndHosts() {
        #expect(ContractV1.decode(json(#"{"v":2,"host":"pi","session":"s","cwd":"/","phase":"idle","phaseSince":1,"updatedAt":1}"#)) == nil)
        #expect(ContractV1.decode(json(#"{"v":1,"host":"vim","session":"s","cwd":"/","phase":"idle","phaseSince":1,"updatedAt":1}"#)) == nil)
        #expect(ContractV1.decode(json("not json")) == nil)
    }
}
