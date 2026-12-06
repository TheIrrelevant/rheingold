// ---metadata---
// @file Sources/TouchbarRheingold/DetailsLoader.swift
// @description Level 2 loader: runs host readers on one serial utility queue and publishes HostDetails on main. Reads only on a long-press (force) or when a session's updatedAt changed, at most once per 5 s per session; never from the redraw timer. Readers come from HOST_READERS (Plugins.swift, ADR 0008).
// @layer entry
// @depends TouchbarCore (HostReader, HostDetails, SessionRecord), Plugins.swift (makeHostReaders), adr/0008-level-2-host-readers.md
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: readers from HOST_READERS (slice L2b)
// ---metadata---

import Foundation
import TouchbarCore

final class DetailsLoader {
    static let debounceMs: Int64 = 5_000

    private let queue = DispatchQueue(label: "com.kraftreich.TouchbarRheingold.details", qos: .utility)
    private let readers: [HostId: HostReader]
    /// Main-queue state, keyed by "host.session".
    private var cache: [String: HostDetails] = [:]
    private var seenUpdate: [String: Int64] = [:]
    private var lastRead: [String: Int64] = [:]
    private var inFlight: Set<String> = []
    var onUpdate: (() -> Void)?

    init(readers: [HostReader] = makeHostReaders()) {
        self.readers = Dictionary(readers.map { ($0.host, $0) }, uniquingKeysWith: { a, _ in a })
    }

    private func reader(for host: HostId) -> HostReader? { readers[host] }

    func hasReader(_ host: HostId) -> Bool { reader(for: host) != nil }

    func cached(_ r: SessionRecord) -> HostDetails? { cache[Self.key(r)] }

    /// `force` = long-press: read now. Otherwise only after a record change and outside the debounce window.
    func refresh(_ r: SessionRecord, force: Bool, now: Int64) {
        guard let reader = reader(for: r.host) else { return }
        let key = Self.key(r)
        guard !inFlight.contains(key) else { return }
        if !force {
            guard seenUpdate[key] != r.updatedAt else { return }
            if let last = lastRead[key], now - last < Self.debounceMs { return }
        }
        seenUpdate[key] = r.updatedAt
        lastRead[key] = now
        inFlight.insert(key)
        queue.async { [weak self] in
            let d = reader.details(for: r)
            DispatchQueue.main.async {
                guard let self else { return }
                self.inFlight.remove(key)
                if let d, self.cache[key] != d {
                    self.cache[key] = d
                    self.onUpdate?()
                }
            }
        }
    }

    private static func key(_ r: SessionRecord) -> String { "\(r.host.rawValue).\(r.session)" }
}
