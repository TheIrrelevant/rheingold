// ---metadata---
// @file Sources/TouchbarCore/Ports/HostReader.swift
// @description Level 2 port: a host reader turns one session record into its details (model, context, usage limits). Consumer-owned; readers live in Data Readers/ (ADR 0008).
// @layer business
// @depends Contract/SessionRecord.swift, Details/HostDetails.swift, adr/0008-level-2-host-readers.md
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice L2a)
// ---metadata---

import Foundation

public protocol HostReader: AnyObject {
    var host: HostId { get }
    /// May do file IO; called only off the main queue by the entry's DetailsLoader. nil = nothing known.
    func details(for record: SessionRecord) -> HostDetails?
}
