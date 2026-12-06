// ---metadata---
// @file Sources/TouchbarData/Readers/CodexReader.swift
// @description Codex reader (L2b): finds the rollout (record transcript, else rollout-*-<session>.jsonl under ~/.codex/sessions/YYYY/MM/DD, newest day folders first, bounded, hit and miss cached); model and effort from the last turn_context, context (input tokens of the last request) and window from the last token_count, limit windows from its rate_limits (primary / secondary, each nullable). Ids and numbers only (ADR 0008).
// @layer data
// @depends Foundation, TouchbarCore (HostReader, HostDetails, UsageWindow), TailFile.swift, LogHead.swift
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice L2b)
// ---metadata---

import Foundation
import TouchbarCore

public final class CodexReader: HostReader {
    public let host = HostId.codex

    struct State: Equatable {
        var model: String?
        var effort: String?
        var used: Int?
        var window: Int?
        var limits: [UsageWindow] = []
        var limitsAt: Int64?
    }

    private let root: URL
    private let tail = TailFile()
    private let now: () -> Int64
    private var states: [String: State] = [:]
    private var located: [String: (path: String?, at: Int64)] = [:]
    private var started: [String: Int64] = [:]

    public init(home: URL = FileManager.default.homeDirectoryForCurrentUser,
                now: @escaping () -> Int64 = { Int64(Date().timeIntervalSince1970 * 1000) }) {
        root = home.appendingPathComponent(".codex/sessions")
        self.now = now
    }

    public func details(for record: SessionRecord) -> HostDetails? {
        guard let path = locate(record) else { return nil }
        var s = states[path] ?? State()
        LogHead.lines(tail, path, reset: { s = State() }, apply: { Self.apply($0, to: &s) },
                      done: { s.model != nil && s.used != nil })
        states[path] = s
        if started[path] == nil { started[path] = LogHead.firstTimestamp(path) }
        return HostDetails(model: s.model, effort: s.effort, contextUsed: s.used, contextWindow: s.window,
                           limits: s.limits, limitsAt: s.limitsAt, readAt: now(), startedAt: started[path])
    }

    static func apply(_ lines: [Data], to s: inout State) {
        for line in lines {
            let isTurn = line.range(of: Data("\"turn_context\"".utf8)) != nil
            guard isTurn || line.range(of: Data("\"token_count\"".utf8)) != nil,
                  let o = LogHead.json(line), let p = o["payload"] as? [String: Any] else { continue }
            if o["type"] as? String == "turn_context" {
                if let m = p["model"] as? String { s.model = m }
                s.effort = p["effort"] as? String ?? s.effort
                continue
            }
            guard p["type"] as? String == "token_count" else { continue }
            if let info = p["info"] as? [String: Any] {
                if let last = info["last_token_usage"] as? [String: Any], let input = LogHead.int(last["input_tokens"]) {
                    s.used = input
                }
                s.window = LogHead.int(info["model_context_window"]) ?? s.window
            }
            if let rl = p["rate_limits"] as? [String: Any] {
                s.limits = ["primary", "secondary"].compactMap { key in
                    guard let w = rl[key] as? [String: Any], let pct = LogHead.double(w["used_percent"]),
                          let minutes = LogHead.int(w["window_minutes"]) else { return nil }
                    return UsageWindow(minutes: minutes, usedPercent: pct,
                                       resetsAt: (w["resets_at"] as? NSNumber).map { $0.int64Value * 1000 })
                }
                s.limitsAt = (o["timestamp"] as? String).flatMap(LogHead.epochMs)
            }
        }
    }

    /// The record's transcript when it exists; else a bounded search by file name. A miss is retried after 60 s.
    private func locate(_ r: SessionRecord) -> String? {
        if let t = r.transcript, FileManager.default.fileExists(atPath: t) { return t }
        if let c = located[r.session], c.path != nil || now() - c.at < 60_000 { return c.path }
        let path = Self.search(root: root, suffix: "-\(r.session).jsonl", maxDays: 90)
        located[r.session] = (path, now())
        return path
    }

    static func search(root: URL, suffix: String, maxDays: Int) -> String? {
        let fm = FileManager.default
        func sorted(_ u: URL) -> [URL] {
            ((try? fm.contentsOfDirectory(at: u, includingPropertiesForKeys: nil)) ?? [])
                .filter { Int($0.lastPathComponent) != nil }.sorted { $0.lastPathComponent > $1.lastPathComponent }
        }
        var days = 0
        for year in sorted(root) { for month in sorted(year) { for day in sorted(month) {
            days += 1
            if days > maxDays { return nil }
            let names = (try? fm.contentsOfDirectory(atPath: day.path)) ?? []
            if let n = names.first(where: { $0.hasPrefix("rollout-") && $0.hasSuffix(suffix) }) {
                return day.appendingPathComponent(n).path
            }
        } } }
        return nil
    }
}
