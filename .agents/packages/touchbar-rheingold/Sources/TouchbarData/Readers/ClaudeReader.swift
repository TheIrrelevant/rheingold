// ---metadata---
// @file Sources/TouchbarData/Readers/ClaudeReader.swift
// @description Claude Code reader (L2a): model, effort and context tokens from the last main-thread assistant line of the session transcript (tail read, growing 256 KB -> 1 MB -> 4 MB on the first read), git branch, session start from the first line, limits from usage-snapshot.json; window size by the upstream touchbar-claude rule (1M when the model says [1m] or usage passed 200k, else 200k; the user 2026-12-06: same as upstream). Keeps ids and numbers only, never message text.
// @layer data
// @depends Foundation, TouchbarCore (HostReader, HostDetails), TailFile.swift, LogHead.swift, ClaudeUsageSnapshot.swift, adr/0008-level-2-host-readers.md
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: shared LogHead growth and head timestamp (slice L2b)
// ---metadata---

import Foundation
import TouchbarCore

public final class ClaudeReader: HostReader {
    public let host = HostId.claude

    struct Turn: Equatable {
        var model: String
        var effort: String?
        var contextUsed: Int
        var branch: String?
    }

    private let tail = TailFile()
    private let snapshotURL: URL
    private var lastTurn: [String: Turn] = [:]
    private var started: [String: Int64] = [:]
    private let now: () -> Int64

    public init(home: URL = FileManager.default.homeDirectoryForCurrentUser,
                now: @escaping () -> Int64 = { Int64(Date().timeIntervalSince1970 * 1000) }) {
        snapshotURL = ClaudeUsageSnapshot.defaultURL(home: home)
        self.now = now
    }

    init(snapshotURL: URL, now: @escaping () -> Int64) {
        self.snapshotURL = snapshotURL
        self.now = now
    }

    public func details(for record: SessionRecord) -> HostDetails? {
        let turn = record.transcript.flatMap(update(path:))
        let usage = ClaudeUsageSnapshot.read(snapshotURL)
        guard turn != nil || usage != nil else { return nil }
        let start = record.transcript.flatMap(startedAt(path:))
        return HostDetails(model: turn?.model, effort: turn?.effort, contextUsed: turn?.contextUsed,
                           contextWindow: turn.map(Self.window), limits: usage?.limits ?? [], limitsAt: usage?.at,
                           readAt: now(), branch: turn?.branch, startedAt: start)
    }

    /// Upstream touchbar-claude rule: 1M models are marked "[1m]" or have passed 200k; otherwise 200k.
    static func window(_ t: Turn) -> Int {
        t.model.contains("[1m]") || t.contextUsed > 200_000 ? 1_000_000 : 200_000
    }

    /// Timestamp of the first line that has one, read once from the head of the file.
    private func startedAt(path: String) -> Int64? {
        if let s = started[path] { return s }
        let s = LogHead.firstTimestamp(path)
        started[path] = s
        return s
    }

    private func update(path: String) -> Turn? {
        var t = lastTurn[path]
        LogHead.lines(tail, path, reset: { t = nil }, apply: { if let n = Self.lastTurn(in: $0) { t = n } },
                      done: { t != nil })
        lastTurn[path] = t
        return t
    }

    private static let marker = Data("\"type\":\"assistant\"".utf8)

    /// The last line that is a main-thread assistant message with a real model and usage.
    static func lastTurn(in lines: [Data]) -> Turn? {
        for line in lines.reversed() where line.range(of: marker) != nil {
            if let t = turn(line) { return t }
        }
        return nil
    }

    static func turn(_ line: Data) -> Turn? {
        guard let o = (try? JSONSerialization.jsonObject(with: line)) as? [String: Any],
              o["type"] as? String == "assistant", (o["isSidechain"] as? Bool) != true,
              let msg = o["message"] as? [String: Any], let model = msg["model"] as? String,
              !model.hasPrefix("<"), let usage = msg["usage"] as? [String: Any] else { return nil }
        let keys = ["input_tokens", "cache_read_input_tokens", "cache_creation_input_tokens"]
        let used = keys.reduce(0) { $0 + ((usage[$1] as? NSNumber)?.intValue ?? 0) }
        let branch = (o["gitBranch"] as? String).flatMap { $0.isEmpty || $0 == "HEAD" ? nil : $0 }
        return Turn(model: model, effort: o["effort"] as? String, contextUsed: used, branch: branch)
    }
}
