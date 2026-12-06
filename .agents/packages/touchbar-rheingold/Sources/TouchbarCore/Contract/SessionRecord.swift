// ---metadata---
// @file Sources/TouchbarCore/Contract/SessionRecord.swift
// @description State contract v1 value types: host id, phase, origin and one session record (facts only, no derived mascot state).
// @layer business
// @depends ARCHITECTURE.md section 9, adr/0002-state-contract-v1.md
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: optional model (rheingold ADR 0015 amendment 1)
// ---metadata---

import Foundation

/// Agent hosts, in the fixed slot order of the bar.
public enum HostId: String, CaseIterable, Sendable {
    case claude, codex, cursor, pi

    public var displayName: String {
        switch self {
        case .claude: return "Claude Code"
        case .codex: return "Codex"
        case .cursor: return "Cursor"
        case .pi: return "Pi"
        }
    }
}

/// What the writer saw last. Unknown phases decode as `idle`.
public enum Phase: String, Sendable {
    case idle, working, waiting, stopped
}

/// The app that hosts a session, for tap-to-jump.
public struct Origin: Equatable, Sendable {
    public var bundleId: String?
    public var pids: [Int32]

    public init(bundleId: String?, pids: [Int32]) {
        self.bundleId = bundleId
        self.pids = pids
    }
}

/// One session as the rheingold writer (or the legacy source) recorded it. Times are epoch ms.
public struct SessionRecord: Equatable, Sendable {
    public var host: HostId
    public var session: String
    public var cwd: String
    public var phase: Phase
    public var phaseSince: Int64
    public var turnStartedAt: Int64?
    public var updatedAt: Int64
    public var tool: String?
    public var child: Bool
    public var origin: Origin?
    public var transcript: String?
    /// Model id from the host's hook payload (Cursor; rheingold ADR 0015 amendment 1).
    public var model: String?

    public init(
        host: HostId, session: String, cwd: String, phase: Phase, phaseSince: Int64,
        turnStartedAt: Int64?, updatedAt: Int64, tool: String? = nil, child: Bool = false,
        origin: Origin? = nil, transcript: String? = nil, model: String? = nil
    ) {
        self.host = host
        self.session = session
        self.cwd = cwd
        self.phase = phase
        self.phaseSince = phaseSince
        self.turnStartedAt = turnStartedAt
        self.updatedAt = updatedAt
        self.tool = tool
        self.child = child
        self.origin = origin
        self.transcript = transcript
        self.model = model
    }

    /// Last path component of `cwd`, for the bar label.
    public var folderName: String {
        let name = (cwd as NSString).lastPathComponent
        return name.isEmpty ? cwd : name
    }
}
