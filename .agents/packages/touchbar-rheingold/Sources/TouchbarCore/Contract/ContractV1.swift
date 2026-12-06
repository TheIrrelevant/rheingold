// ---metadata---
// @file Sources/TouchbarCore/Contract/ContractV1.swift
// @description Decodes one state contract v1 JSON record; tolerant of unknown fields and phases, rejects other versions and unknown hosts.
// @layer business
// @depends Contract/SessionRecord.swift, adr/0002-state-contract-v1.md
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: optional model field (rheingold ADR 0015 amendment 1)
// ---metadata---

import Foundation

public enum ContractV1 {
    public static let version = 1

    /// Folder of v1 records below a base (default base `~/.rheingold/touchbar`).
    public static let sessionsPath = "v1/sessions"

    public static func decode(_ data: Data) -> SessionRecord? {
        guard let dto = try? JSONDecoder().decode(RecordDTO.self, from: data),
              dto.v == version,
              let host = HostId(rawValue: dto.host)
        else { return nil }
        return SessionRecord(
            host: host,
            session: dto.session,
            cwd: dto.cwd,
            phase: Phase(rawValue: dto.phase) ?? .idle,
            phaseSince: dto.phaseSince,
            turnStartedAt: dto.turnStartedAt,
            updatedAt: dto.updatedAt,
            tool: dto.tool,
            child: dto.child ?? false,
            origin: dto.origin.map { Origin(bundleId: $0.bundleId, pids: $0.pids ?? []) },
            transcript: dto.transcript,
            model: dto.model
        )
    }
}

private struct RecordDTO: Decodable {
    struct OriginDTO: Decodable {
        let bundleId: String?
        let pids: [Int32]?
    }

    let v: Int
    let host: String
    let session: String
    let cwd: String
    let phase: String
    let phaseSince: Int64
    let turnStartedAt: Int64?
    let updatedAt: Int64
    let tool: String?
    let child: Bool?
    let origin: OriginDTO?
    let transcript: String?
    let model: String?
}
