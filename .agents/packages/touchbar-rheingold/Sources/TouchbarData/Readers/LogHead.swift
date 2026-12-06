// ---metadata---
// @file Sources/TouchbarData/Readers/LogHead.swift
// @description Shared reader helpers: session start from the first timestamped line of a JSONL log (head read, 64 KB), ISO 8601 to epoch ms, numbers from JSON, and the growing first-read tail (256 KB -> 1 MB -> 4 MB) used by every reader (ADR 0008).
// @layer data
// @depends Foundation, TailFile.swift
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice L2b)
// ---metadata---

import Foundation

enum LogHead {
    /// Epoch ms of the first line that has a top-level "timestamp".
    static func firstTimestamp(_ path: String) -> Int64? {
        guard let h = FileHandle(forReadingAtPath: path) else { return nil }
        defer { try? h.close() }
        let head = (try? h.read(upToCount: 64 * 1024)) ?? Data()
        for line in head.split(separator: 0x0A) {
            guard let o = (try? JSONSerialization.jsonObject(with: Data(line))) as? [String: Any],
                  let ts = o["timestamp"] as? String, let ms = epochMs(ts) else { continue }
            return ms
        }
        return nil
    }

    static func epochMs(_ iso: String) -> Int64? {
        guard let d = isoFrac.date(from: iso) ?? isoPlain.date(from: iso) else { return nil }
        return Int64(d.timeIntervalSince1970 * 1000)
    }

    static func int(_ v: Any?) -> Int? { (v as? NSNumber)?.intValue }
    static func double(_ v: Any?) -> Double? { (v as? NSNumber)?.doubleValue }

    static func json(_ line: Data) -> [String: Any]? {
        (try? JSONSerialization.jsonObject(with: line)) as? [String: Any]
    }

    /// New lines of `path`; on the first read, grows the tail until `done` is satisfied or the file is covered.
    /// `reset` is called before each larger tail so the reader starts from a clean state.
    static func lines(_ tail: TailFile, _ path: String, reset: () -> Void,
                      apply: ([Data]) -> Void, done: () -> Bool) {
        let first = tail.isFirstRead(path)
        if let lines = tail.read(path) { apply(lines) }
        guard first, !done() else { return }
        for bytes in [1 << 20, 4 << 20] {
            if tail.covers(path, bytes: TailFile.firstTail) { return }
            reset()
            apply(tail.readTail(path, bytes: bytes))
            if done() || tail.covers(path, bytes: bytes) { return }
        }
    }

    private static let isoFrac: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()
    private static let isoPlain = ISO8601DateFormatter()
}
