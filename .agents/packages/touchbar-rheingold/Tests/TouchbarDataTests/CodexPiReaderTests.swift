// ---metadata---
// @file Tests/TouchbarDataTests/CodexPiReaderTests.swift
// @description Codex, Pi and Cursor readers over hand-written fixtures: Codex rollout found by session id under the day folders, model from turn_context, input tokens and window from the last token_count with info, a single 30-day limit window (secondary null); Pi file found by cwd folder and id without "pi-", context = input + cacheRead + cacheWrite, window from models-store.json, no limits; Cursor context, model and start from a temp state.vscdb, the record's model as fallback.
// @layer data
// @depends TouchbarData (CodexReader, PiReader), Fixtures/codex, Fixtures/pi
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: Cursor state database (ADR 0008 amendment 10)
// ---metadata---

import Foundation
import SQLite3
import Testing
import TouchbarCore
@testable import TouchbarData

struct CodexPiReaderTests {
    private static let fixtures = URL(fileURLWithPath: #filePath)
        .deletingLastPathComponent().appendingPathComponent("Fixtures")

    /// A fake home with `.codex` / `.pi/agent` pointing at the fixtures.
    private func home() throws -> URL {
        let fm = FileManager.default
        let h = fm.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try fm.createDirectory(at: h.appendingPathComponent(".pi"), withIntermediateDirectories: true)
        try fm.createSymbolicLink(at: h.appendingPathComponent(".codex"), withDestinationURL: Self.fixtures.appendingPathComponent("codex"))
        try fm.createSymbolicLink(at: h.appendingPathComponent(".pi/agent"), withDestinationURL: Self.fixtures.appendingPathComponent("pi"))
        return h
    }

    private func record(_ host: HostId, _ session: String, cwd: String) -> SessionRecord {
        SessionRecord(host: host, session: session, cwd: cwd, phase: .working, phaseSince: 0, turnStartedAt: nil, updatedAt: 0)
    }

    @Test func codexRollout() throws {
        let h = try home()
        defer { try? FileManager.default.removeItem(at: h) }
        let d = try #require(CodexReader(home: h, now: { 7 }).details(for: record(.codex, "abc-123", cwd: "/work/Repo")))
        #expect(d.model == "gpt-6-luna")
        #expect(d.effort == "medium")
        #expect(d.contextUsed == 40000)
        #expect(d.contextWindow == 800_000)
        #expect(d.limits == [UsageWindow(minutes: 43200, usedPercent: 12, resetsAt: 1_700_100_000_000)])
        #expect(d.limits.first?.label == "30d")
        #expect(d.startedAt == 1_700_000_000_000)
    }

    @Test func codexUnknownSessionIsNil() throws {
        let h = try home()
        defer { try? FileManager.default.removeItem(at: h) }
        #expect(CodexReader(home: h, now: { 0 }).details(for: record(.codex, "nope", cwd: "/x")) == nil)
    }

    @Test func piSession() throws {
        let h = try home()
        defer { try? FileManager.default.removeItem(at: h) }
        let d = try #require(PiReader(home: h, now: { 7 }).details(for: record(.pi, "pi-sess-1", cwd: "/work/Repo")))
        #expect(d.model == "nvidia/nemotron-3:free")
        #expect(d.effort == "medium")
        #expect(d.contextUsed == 1000)
        #expect(d.contextWindow == 262_144)
        #expect(d.limits.isEmpty)
        #expect(d.startedAt == 1_700_000_000_000)
    }

    @Test func cursorModelFromTheRecordWithoutDatabase() {
        var r = record(.cursor, "c-1", cwd: "/work/Repo")
        let reader = CursorReader(dbPath: "/nonexistent/state.vscdb", now: { 3 })
        #expect(reader.details(for: r) == nil)
        r.model = "grok-5-code"
        let d = reader.details(for: r)
        #expect(d?.model == "grok-5-code")
        #expect(d?.contextUsed == nil)
        #expect(d?.limits.isEmpty == true)
    }

    @Test func cursorContextFromStateDatabase() throws {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: dir) }
        let path = dir.appendingPathComponent("state.vscdb").path
        var db: OpaquePointer?
        #expect(sqlite3_open(path, &db) == SQLITE_OK)
        let value = #"{"contextTokensUsed":40834,"contextTokenLimit":256000,"createdAt":1700000000000,"modelConfig":{"modelName":"grok-4.7"},"text":"private"}"#
        let sql = "CREATE TABLE cursorDiskKV (key TEXT UNIQUE ON CONFLICT REPLACE, value BLOB);"
            + "INSERT INTO cursorDiskKV VALUES ('composerData:c-1', '\(value)');"
        #expect(sqlite3_exec(db, sql, nil, nil, nil) == SQLITE_OK)
        sqlite3_close(db)
        let d = try #require(CursorReader(dbPath: path, now: { 3 }).details(for: record(.cursor, "c-1", cwd: "/w")))
        #expect(d.model == "grok-4.7")
        #expect(d.contextUsed == 40834)
        #expect(d.contextWindow == 256_000)
        #expect(d.contextPercent == 16)
        #expect(d.startedAt == 1_700_000_000_000)
        #expect(CursorReader(dbPath: path, now: { 3 }).details(for: record(.cursor, "other", cwd: "/w")) == nil)
    }

    @Test func piFolderName() {
        #expect(PiReader.folderName(cwd: "/Users/you/Repo") == "--Users-you-Repo--")
    }
}
