// ---metadata---
// @file Sources/TouchbarData/Readers/CursorReader.swift
// @description Cursor reader (L2b): context used / limit, model and conversation start from Cursor's state database (state.vscdb, table cursorDiskKV, key composerData:<session>), opened read-only with one json_extract query so no conversation text reaches the app (ADR 0008 amendment 10); the record's model (hook payload, rheingold ADR 0015 amendment 1) is the fallback. Cursor keeps no plan limits locally.
// @layer data
// @depends Foundation, SQLite3, TouchbarCore (HostReader, HostDetails, SessionRecord)
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: context from state.vscdb (ADR 0008 amendment 10)
// ---metadata---

import Foundation
import SQLite3
import TouchbarCore

public final class CursorReader: HostReader {
    public let host = HostId.cursor

    struct Row: Equatable {
        var used: Int?
        var limit: Int?
        var createdAt: Int64?
        var model: String?
    }

    private let dbPath: String
    private let now: () -> Int64

    public init(home: URL = FileManager.default.homeDirectoryForCurrentUser,
                now: @escaping () -> Int64 = { Int64(Date().timeIntervalSince1970 * 1000) }) {
        dbPath = home.appendingPathComponent("Library/Application Support/Cursor/User/globalStorage/state.vscdb").path
        self.now = now
    }

    init(dbPath: String, now: @escaping () -> Int64) {
        self.dbPath = dbPath
        self.now = now
    }

    public func details(for record: SessionRecord) -> HostDetails? {
        let row = Self.query(dbPath, session: record.session)
        let model = row?.model ?? record.model
        guard model != nil || row?.used != nil else { return nil }
        return HostDetails(model: model, contextUsed: row?.used, contextWindow: row?.limit,
                           readAt: now(), startedAt: row?.createdAt)
    }

    static let sql = """
        SELECT json_extract(value, '$.contextTokensUsed'), json_extract(value, '$.contextTokenLimit'),
               json_extract(value, '$.createdAt'), json_extract(value, '$.modelConfig.modelName')
        FROM cursorDiskKV WHERE key = ?1
        """

    /// One read-only query by primary key; nil when the file, table or row is missing.
    static func query(_ path: String, session: String) -> Row? {
        guard FileManager.default.fileExists(atPath: path), !session.isEmpty else { return nil }
        var db: OpaquePointer?
        guard sqlite3_open_v2(path, &db, SQLITE_OPEN_READONLY, nil) == SQLITE_OK else { sqlite3_close(db); return nil }
        defer { sqlite3_close(db) }
        sqlite3_busy_timeout(db, 200)
        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK else { return nil }
        defer { sqlite3_finalize(stmt) }
        let transient = unsafeBitCast(-1, to: sqlite3_destructor_type.self)
        sqlite3_bind_text(stmt, 1, "composerData:\(session)", -1, transient)
        guard sqlite3_step(stmt) == SQLITE_ROW else { return nil }
        func int(_ i: Int32) -> Int64? {
            sqlite3_column_type(stmt, i) == SQLITE_NULL ? nil : sqlite3_column_int64(stmt, i)
        }
        let model = sqlite3_column_text(stmt, 3).map { String(cString: $0) }
        return Row(used: int(0).map(Int.init), limit: int(1).map(Int.init), createdAt: int(2), model: model)
    }
}
