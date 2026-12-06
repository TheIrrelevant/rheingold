// ---metadata---
// @file Tests/TouchbarDataTests/ClaudeReaderTests.swift
// @description Claude reader over hand-written fixtures: last main-thread assistant turn (sidechain and synthetic lines skipped), context = input + cache read + cache creation, limits from the usage snapshot in ms, appended lines picked up incrementally, a partial last line waits; TailFile drops the cut first line of a tail.
// @layer data
// @depends TouchbarData (ClaudeReader, TailFile, ClaudeUsageSnapshot), Fixtures/claude
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: upstream window rule, branch, session start (slice L2a)
// ---metadata---

import Foundation
import Testing
import TouchbarCore
@testable import TouchbarData

struct ClaudeReaderTests {
    private static let fixtures = URL(fileURLWithPath: #filePath)
        .deletingLastPathComponent().appendingPathComponent("Fixtures/claude")

    private func tempCopy() throws -> URL {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let url = dir.appendingPathComponent("session.jsonl")
        try FileManager.default.copyItem(at: Self.fixtures.appendingPathComponent("session.jsonl"), to: url)
        return url
    }

    private func record(_ transcript: URL?) -> SessionRecord {
        SessionRecord(host: .claude, session: "s", cwd: "/tmp", phase: .working, phaseSince: 0,
                      turnStartedAt: nil, updatedAt: 0, transcript: transcript?.path)
    }

    private func reader() -> ClaudeReader {
        ClaudeReader(snapshotURL: Self.fixtures.appendingPathComponent("usage-snapshot.json"), now: { 42 })
    }

    @Test func readsTheLastMainThreadTurnAndLimits() throws {
        let url = try tempCopy()
        defer { try? FileManager.default.removeItem(at: url.deletingLastPathComponent()) }
        let d = try #require(reader().details(for: record(url)))
        #expect(d.model == "claude-opus-5-5")
        #expect(d.effort == "high")
        #expect(d.contextUsed == 1210)
        #expect(d.contextWindow == 200_000)
        #expect(d.branch == "main")
        #expect(d.startedAt == 1_700_000_000_000)
        #expect(d.limits == [
            UsageWindow(minutes: 300, usedPercent: 12, resetsAt: 1_700_003_600_000),
            UsageWindow(minutes: 10080, usedPercent: 40.5, resetsAt: 1_700_300_000_000),
        ])
        #expect(d.limitsAt == 1_700_000_000_000)
        #expect(d.readAt == 42)
    }

    @Test func picksUpAppendedLinesAndWaitsForAPartialOne() throws {
        let url = try tempCopy()
        defer { try? FileManager.default.removeItem(at: url.deletingLastPathComponent()) }
        let r = reader()
        _ = r.details(for: record(url))
        let next = #"{"type":"assistant","isSidechain":false,"message":{"model":"claude-sonnet-5-5","usage":{"input_tokens":1,"cache_read_input_tokens":2,"cache_creation_input_tokens":3}}}"#
        let h = try FileHandle(forWritingTo: url)
        try h.seekToEnd()
        try h.write(contentsOf: Data(next.utf8))
        #expect(r.details(for: record(url))?.model == "claude-opus-5-5")
        try h.write(contentsOf: Data("\n".utf8))
        try h.close()
        let d = r.details(for: record(url))
        #expect(d?.model == "claude-sonnet-5-5")
        #expect(d?.contextUsed == 6)
    }

    @Test func noTranscriptStillGivesLimits() {
        let d = reader().details(for: record(nil))
        #expect(d?.model == nil)
        #expect(d?.limits.count == 2)
    }

    @Test func nothingKnownIsNil() {
        let r = ClaudeReader(snapshotURL: URL(fileURLWithPath: "/nonexistent/usage.json"), now: { 0 })
        #expect(r.details(for: record(nil)) == nil)
    }

    @Test func tailDropsTheCutFirstLine() throws {
        let url = try tempCopy()
        defer { try? FileManager.default.removeItem(at: url.deletingLastPathComponent()) }
        let lines = TailFile().readTail(url.path, bytes: 100)
        #expect(lines.count == 1)
        #expect(String(decoding: lines[0], as: UTF8.self).contains("\"type\":\"user\""))
    }
}
