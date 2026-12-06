// ---metadata---
// @file Sources/TouchbarData/Readers/TailFile.swift
// @description Incremental tail reader for append-only JSONL logs: the first read takes only the end of the file, later reads only the new bytes; size / mtime gate skips unchanged files; a shrunk file starts over (ADR 0008 section 3). Not thread-safe: DetailsLoader's serial queue guards it.
// @layer data
// @depends Foundation, adr/0008-level-2-host-readers.md
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice L2a)
// ---metadata---

import Foundation

final class TailFile {
    private struct State {
        var offset: UInt64
        var size: UInt64
        var mtime: Date
        /// Bytes after the last newline: a line still being written.
        var partial: Data
    }

    static let firstTail = 256 * 1024
    private var states: [String: State] = [:]

    /// True until the first successful read of `path`.
    func isFirstRead(_ path: String) -> Bool { states[path] == nil }

    /// New complete lines since the last call; nil when the file is missing or unchanged.
    func read(_ path: String) -> [Data]? {
        guard let (size, mtime) = Self.stat(path) else { states[path] = nil; return nil }
        if let s = states[path], s.size == size, s.mtime == mtime { return nil }
        guard let s = states[path], size >= s.offset else { return readTail(path, bytes: Self.firstTail) }
        guard let chunk = Self.bytes(path, from: s.offset, count: Int(size - s.offset)) else { return nil }
        var data = s.partial
        data.append(chunk)
        let (lines, rest) = Self.split(data)
        states[path] = State(offset: size, size: size, mtime: mtime, partial: rest)
        return lines
    }

    /// Fresh read of the last `bytes` (the first, cut line dropped); the next `read` continues from the end.
    func readTail(_ path: String, bytes: Int) -> [Data] {
        guard let (size, mtime) = Self.stat(path) else { return [] }
        let start = size > UInt64(bytes) ? size - UInt64(bytes) : 0
        guard var data = Self.bytes(path, from: start, count: Int(size - start)) else { return [] }
        if start > 0, let nl = data.firstIndex(of: 0x0A) { data = data[(nl + 1)...] }
        let (lines, rest) = Self.split(Data(data))
        states[path] = State(offset: size, size: size, mtime: mtime, partial: rest)
        return lines
    }

    /// The file is smaller than `bytes`, so a larger tail cannot find more.
    func covers(_ path: String, bytes: Int) -> Bool {
        guard let (size, _) = Self.stat(path) else { return true }
        return size <= UInt64(bytes)
    }

    private static func stat(_ path: String) -> (UInt64, Date)? {
        guard let a = try? FileManager.default.attributesOfItem(atPath: path),
              let size = (a[.size] as? NSNumber)?.uint64Value else { return nil }
        return (size, (a[.modificationDate] as? Date) ?? .distantPast)
    }

    private static func bytes(_ path: String, from offset: UInt64, count: Int) -> Data? {
        guard let h = FileHandle(forReadingAtPath: path) else { return nil }
        defer { try? h.close() }
        do {
            try h.seek(toOffset: offset)
            return try h.read(upToCount: count) ?? Data()
        } catch { return nil }
    }

    private static func split(_ data: Data) -> ([Data], Data) {
        guard let last = data.lastIndex(of: 0x0A) else { return ([], data) }
        let lines = data[data.startIndex..<last].split(separator: 0x0A).map { Data($0) }
        return (lines, Data(data[(last + 1)...]))
    }
}
