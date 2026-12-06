// ---metadata---
// @file Sources/TouchbarRheingold/Lifecycle.swift
// @description App lifetime without install (ADR 0007): `--quit` via a distributed notification, the pid file rheingold checks before starting the bundle; the idle quit uses Core IdleClock.
// @layer entry
// @depends Foundation, adr/0007-no-install-started-by-rheingold.md
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1b.3)
// ---metadata---

import Foundation

enum Lifecycle {
    static let quitNotification = Notification.Name("com.kraftreich.TouchbarRheingold.quit")

    static var pidFile: URL {
        let base = ProcessInfo.processInfo.environment["RHEINGOLD_TOUCHBAR_DIR"].map { URL(fileURLWithPath: $0) }
            ?? FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(".rheingold/touchbar")
        return base.appendingPathComponent("app.pid")
    }

    /// `TouchbarRheingold --quit`: asks the running copy to terminate itself.
    static func postQuit() {
        DistributedNotificationCenter.default().postNotificationName(
            quitNotification, object: nil, userInfo: nil, deliverImmediately: true
        )
    }

    static func observeQuit(_ onQuit: @escaping () -> Void) -> NSObjectProtocol {
        DistributedNotificationCenter.default().addObserver(
            forName: quitNotification, object: nil, queue: .main
        ) { _ in onQuit() }
    }

    static func writePid() {
        let url = pidFile
        try? FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try? "\(ProcessInfo.processInfo.processIdentifier)\n".write(to: url, atomically: true, encoding: .utf8)
    }

    /// Removes the pid file only when it still names this process (a newer copy may have replaced it).
    static func removePid() {
        let url = pidFile
        let own = "\(ProcessInfo.processInfo.processIdentifier)"
        guard let text = try? String(contentsOf: url, encoding: .utf8),
              text.trimmingCharacters(in: .whitespacesAndNewlines) == own else { return }
        try? FileManager.default.removeItem(at: url)
    }
}
