// ---metadata---
// @file Sources/TouchbarCore/Ports/SessionSource.swift
// @description Consumer-owned port: where session records come from (contract v1 directory from 1d, legacy claudebar files until then, fakes in tests).
// @layer business
// @depends Contract/SessionRecord.swift, ARCHITECTURE.md section 8
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1b.1)
// ---metadata---

import Foundation

public protocol SessionSource: AnyObject {
    /// All records currently on disk (stale ones included; the Aggregator drops them).
    func load() -> [SessionRecord]
    /// Calls `onChange` on the main queue whenever the records may have changed.
    func watch(onChange: @escaping () -> Void)
}
