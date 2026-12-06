// ---metadata---
// @file Tests/TouchbarDataTests/SessionDirectoryTests.swift
// @description Contract v1 folder reader: decodes the vendored rheingold fixtures, skips temp files and foreign data, and an absent folder gives no records.
// @layer data
// @depends TouchbarData (SessionDirectory), contract/v1/fixtures
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: cursor-model fixture (rheingold ADR 0015 amendment 1)
// ---metadata---

import Foundation
import Testing
import TouchbarCore
@testable import TouchbarData

struct SessionDirectoryTests {
    private static let fixtures = URL(fileURLWithPath: #filePath)
        .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
        .appendingPathComponent("contract/v1/fixtures")

    private func tempBase() throws -> URL {
        let base = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(
            at: base.appendingPathComponent(ContractV1.sessionsPath), withIntermediateDirectories: true
        )
        return base
    }

    @Test func decodesTheSharedFixtures() throws {
        let base = try tempBase()
        defer { try? FileManager.default.removeItem(at: base) }
        let sessions = base.appendingPathComponent(ContractV1.sessionsPath)
        for name in ["working.json", "waiting.json", "stopped-child.json", "cursor-model.json"] {
            try FileManager.default.copyItem(
                at: Self.fixtures.appendingPathComponent(name), to: sessions.appendingPathComponent(name)
            )
        }
        try "{}".write(to: sessions.appendingPathComponent("claude.x.json.123.tmp"), atomically: true, encoding: .utf8)
        try "not json".write(to: sessions.appendingPathComponent("junk.json"), atomically: true, encoding: .utf8)

        let records = SessionDirectory(base: base).load().sorted { $0.session < $1.session }
        #expect(records.map(\.session) == ["fixture-1", "fixture-2", "fixture-4", "pi-fixture-3"])
        #expect(records[0].phase == .working)
        #expect(records[0].origin == Origin(bundleId: "com.todesktop.cursor", pids: [42, 7]))
        #expect(records[1].host == .codex)
        #expect(records[1].phase == .waiting)
        #expect(records[2].host == .cursor)
        #expect(records[2].model == "grok-5-code")
        #expect(records[0].model == nil)
        #expect(records[3].child)
        #expect(records[3].phase == .stopped)
    }

    @Test func absentFolderGivesNothing() {
        let base = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        #expect(SessionDirectory(base: base).load().isEmpty)
    }
}
