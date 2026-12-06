// ---metadata---
// @file Sources/TouchbarData/Readers/PiReader.swift
// @description Pi reader (L2b): finds ~/.pi/agent/sessions/--<cwd with "/" as "-">--/*_<id>.jsonl (id = session without "pi-"; fallback all folders), model, provider and thinking level from the last assistant message, context = input + cacheRead + cacheWrite of that request, window from ~/.pi/agent/models-store.json (cached by mtime); Pi has no plan limits. Ids and numbers only (ADR 0008).
// @layer data
// @depends Foundation, TouchbarCore (HostReader, HostDetails), TailFile.swift, LogHead.swift
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice L2b)
// ---metadata---

import Foundation
import TouchbarCore

public final class PiReader: HostReader {
    public let host = HostId.pi

    struct Turn: Equatable {
        var model: String
        var provider: String?
        var effort: String?
        var used: Int
    }

    private let agent: URL
    private let tail = TailFile()
    private let now: () -> Int64
    private var turns: [String: Turn] = [:]
    private var started: [String: Int64] = [:]
    private var windows: (mtime: Date, map: [String: Int])?

    public init(home: URL = FileManager.default.homeDirectoryForCurrentUser,
                now: @escaping () -> Int64 = { Int64(Date().timeIntervalSince1970 * 1000) }) {
        agent = home.appendingPathComponent(".pi/agent")
        self.now = now
    }

    public func details(for record: SessionRecord) -> HostDetails? {
        guard let path = locate(record) else { return nil }
        var t = turns[path]
        LogHead.lines(tail, path, reset: { t = nil }, apply: { if let n = Self.lastTurn(in: $0) { t = n } },
                      done: { t != nil })
        turns[path] = t
        if started[path] == nil { started[path] = LogHead.firstTimestamp(path) }
        let window = t.flatMap { contextWindow(provider: $0.provider, model: $0.model) }
        return HostDetails(model: t?.model, effort: t?.effort, contextUsed: t?.used, contextWindow: window,
                           readAt: now(), startedAt: started[path])
    }

    static func lastTurn(in lines: [Data]) -> Turn? {
        for line in lines.reversed() where line.range(of: Data("\"role\":\"assistant\"".utf8)) != nil {
            guard let o = LogHead.json(line), let m = o["message"] as? [String: Any],
                  let model = m["model"] as? String, let u = m["usage"] as? [String: Any] else { continue }
            let used = ["input", "cacheRead", "cacheWrite"].reduce(0) { $0 + (LogHead.int(u[$1]) ?? 0) }
            return Turn(model: model, provider: m["provider"] as? String, effort: m["thinkingLevel"] as? String, used: used)
        }
        return nil
    }

    /// "--Users-you-Repo--" for cwd "/Users/you/Repo".
    static func folderName(cwd: String) -> String {
        "--" + cwd.split(separator: "/").joined(separator: "-") + "--"
    }

    private func locate(_ r: SessionRecord) -> String? {
        let id = r.session.hasPrefix("pi-") ? String(r.session.dropFirst(3)) : r.session
        let sessions = agent.appendingPathComponent("sessions")
        let fm = FileManager.default
        let preferred = sessions.appendingPathComponent(Self.folderName(cwd: r.cwd))
        let folders = [preferred] + ((try? fm.contentsOfDirectory(at: sessions, includingPropertiesForKeys: nil)) ?? [])
        for folder in folders {
            let names = (try? fm.contentsOfDirectory(atPath: folder.path)) ?? []
            if let n = names.first(where: { $0.hasSuffix("_\(id).jsonl") }) { return folder.appendingPathComponent(n).path }
        }
        return nil
    }

    private func contextWindow(provider: String?, model: String) -> Int? {
        let url = agent.appendingPathComponent("models-store.json")
        let mtime = (try? FileManager.default.attributesOfItem(atPath: url.path)[.modificationDate]) as? Date
        if windows?.mtime != mtime, let mtime {
            windows = (mtime, Self.parseWindows((try? Data(contentsOf: url)) ?? Data()))
        }
        return windows?.map["\(provider ?? "")/\(model)"] ?? windows?.map["*/\(model)"]
    }

    /// "provider/id" -> contextWindow, plus "*/id" for a lookup without provider.
    static func parseWindows(_ data: Data) -> [String: Int] {
        guard let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return [:] }
        var out: [String: Int] = [:]
        for (provider, v) in root {
            guard let models = (v as? [String: Any])?["models"] as? [[String: Any]] else { continue }
            for m in models {
                guard let id = m["id"] as? String, let w = LogHead.int(m["contextWindow"]) else { continue }
                out["\(provider)/\(id)"] = w
                out["*/\(id)"] = out["*/\(id)"] ?? w
            }
        }
        return out
    }
}
